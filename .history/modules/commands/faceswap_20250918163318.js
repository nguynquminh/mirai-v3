const axios = require("axios");
const fs = require("fs");
const path = require("path");

module.exports.config = {
    name: "faceswap",
    version: "1.0.1",
    hasPermssion: 0,
    credits: "qm + mod by ChatGPT",
    description: "Hoán đổi khuôn mặt giữa 2 ảnh",
    commandCategory: "Image",
    usages: "Không cần tham số",
    cooldowns: 10
};

module.exports.run = async function({ api, event }) {
    const { threadID, messageID, senderID } = event;

    const firstMsg = await api.sendMessage(
        "🔄 FACE SWAP - Bước 1/2\n\n" +
        "📸 Vui lòng reply tin nhắn này với ảnh đầu tiên (ảnh gốc)\n" +
        "💡 Bạn có thể:\n" +
        "• Gửi ảnh trực tiếp\n" +
        "• Gửi link ảnh (URL)\n\n" +
        "⏰ Timeout: 5 phút",
        threadID,
        messageID
    );

    // Đăng ký handleReply
    global.client.handleReply.push({
        name: this.config.name,
        messageID: firstMsg.messageID,
        author: senderID,
        step: 1,
        baseUrl: null,
        swapUrl: null,
        startTime: Date.now()
    });
};

module.exports.handleReply = async function({ api, event, handleReply }) {
    const { threadID, messageID, senderID, attachments, body } = event;

    // Chỉ xử lý đúng author
    if (handleReply.author !== senderID) return;

    let imageUrl = null;

    // Nếu gửi kèm file
    if (attachments && attachments.length > 0) {
        const attachment = attachments[0];
        if (attachment.type === "photo") {
            imageUrl = attachment.url;
        } else {
            return api.sendMessage("❌ Vui lòng gửi ảnh, không phải file khác!", threadID, messageID);
        }
    } else if (body && isValidImageUrl(body.trim())) {
        imageUrl = body.trim();
    } else {
        return api.sendMessage("❌ Vui lòng gửi ảnh hoặc link ảnh hợp lệ!", threadID, messageID);
    }

    // Validate ảnh
    try {
        await validateImageUrl(imageUrl);
    } catch {
        return api.sendMessage("❌ Không thể truy cập ảnh!\n💡 Vui lòng thử lại với ảnh khác.", threadID, messageID);
    }

    // --- Bước 1 ---
    if (handleReply.step === 1) {
        const secondMsg = await api.sendMessage(
            "✅ Đã nhận ảnh đầu tiên!\n\n" +
            "🔄 FACE SWAP - Bước 2/2\n\n" +
            "📸 Vui lòng reply tin nhắn này với ảnh thứ hai (ảnh để swap mặt)\n" +
            "💡 Bạn có thể:\n" +
            "• Gửi ảnh trực tiếp\n" +
            "• Gửi link ảnh (URL)\n\n" +
            "⏰ Timeout: 3 phút",
            threadID
        );

        // Cập nhật handleReply mới
        global.client.handleReply.push({
            name: this.config.name,
            messageID: secondMsg.messageID,
            author: senderID,
            step: 2,
            baseUrl: imageUrl,
            startTime: handleReply.startTime
        });

        return;
    }

    // --- Bước 2 ---
    if (handleReply.step === 2) {
        const session = {
            baseUrl: handleReply.baseUrl,
            swapUrl: imageUrl,
            senderID,
            startTime: handleReply.startTime
        };
        return await processFaceSwap(api, session, threadID, messageID);
    }
};

// ================== HÀM XỬ LÝ ==================

async function processFaceSwap(api, session, threadID, messageID) {
    const API_URL = "https://urangkapolka.vercel.app/api/faceswap";

    const processingMsg = await api.sendMessage(
        "🔄 Đang xử lý face swap...\n" +
        "⏳ Quá trình này có thể mất 10-30 giây\n" +
        "🎭 Đang hoán đổi khuôn mặt...",
        threadID
    );

    try {
        const response = await axios.get(
            `${API_URL}?baseUrl=${encodeURIComponent(session.baseUrl)}&swapUrl=${encodeURIComponent(session.swapUrl)}`,
            {
                responseType: "arraybuffer",
                timeout: 60000,
                headers: { "User-Agent": "Mozilla/5.0" }
            }
        );

        const contentType = response.headers["content-type"];
        if (!contentType || !contentType.startsWith("image/")) {
            throw new Error("Response is not an image");
        }

        const tempDir = path.join(__dirname, "temp");
        if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });

        const filePath = path.join(tempDir, `faceswap_${Date.now()}_${session.senderID}.png`);
        fs.writeFileSync(filePath, response.data);

        const stats = fs.statSync(filePath);
        const fileSizeInMB = stats.size / (1024 * 1024);

        if (fileSizeInMB > 25) {
            fs.unlinkSync(filePath);
            api.unsendMessage(processingMsg.messageID);
            return api.sendMessage("❌ Kết quả quá lớn để gửi! Hãy thử với ảnh nhỏ hơn.", threadID, messageID);
        }

        api.sendMessage(
            {
                body: `🎭 Face swap hoàn thành!\n📏 Kích thước: ${fileSizeInMB.toFixed(2)} MB\n` +
                      `⏱️ Thời gian xử lý: ${Math.round((Date.now() - session.startTime) / 1000)}s`,
                attachment: fs.createReadStream(filePath)
            },
            threadID,
            (err) => {
                if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
                if (processingMsg && processingMsg.messageID) api.unsendMessage(processingMsg.messageID);
                if (err) console.error("❌ Lỗi gửi kết quả:", err);
            }
        );
    } catch (error) {
        console.error("❌ Lỗi face swap:", error);
        if (processingMsg && processingMsg.messageID) api.unsendMessage(processingMsg.messageID);

        let errorMessage = "⚠️ Face swap thất bại!";
        if (error.response) {
            if (error.response.status === 400) errorMessage = "❌ Ảnh không hợp lệ hoặc không có khuôn mặt!";
            else if (error.response.status === 413) errorMessage = "❌ Ảnh quá lớn!";
            else if (error.response.status === 429) errorMessage = "⚠️ Quá nhiều yêu cầu, thử lại sau 5 phút!";
            else if (error.response.status >= 500) errorMessage = "⚠️ Lỗi server, thử lại sau!";
        } else if (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT") {
            errorMessage = "⏰ Timeout! Ảnh quá lớn hoặc phức tạp.";
        }

        api.sendMessage(
            errorMessage + "\n\n💡 Lời khuyên: dùng ảnh rõ mặt, nhỏ hơn 5MB.",
            threadID,
            messageID
        );
    }
}

// ================== HÀM HỖ TRỢ ==================

function isValidImageUrl(url) {
    try {
        const u = new URL(url);
        return /\.(jpg|jpeg|png|gif|webp)$/i.test(u.pathname) ||
               u.hostname.includes("fbcdn") ||
               u.hostname.includes("imgur") ||
               u.hostname.includes("drive.google");
    } catch {
        return false;
    }
}

async function validateImageUrl(url) {
    try {
        const res = await axios.head(url, { timeout: 5000 });
        if (!res.headers["content-type"]?.startsWith("image/")) throw new Error("Not an image");
        return true;
    } catch {
        throw new Error("Cannot access image");
    }
}
