const axios = require("axios");
const fs = require("fs");
const path = require("path");

module.exports.config = {
    name: "faceswap",
    version: "1.0.0",
    hasPermssion: 0,
    credits: "qm",
    description: "Hoán đổi khuôn mặt giữa 2 ảnh",
    commandCategory: "Image",
    usages: "reply với 2 ảnh theo hướng dẫn",
    cooldowns: 15
};

// Store pending faceswap requests
const pendingSwaps = new Map();

module.exports.run = async function({
    api,
    event,
    args
}) {
    const {
        threadID,
        messageID,
        senderID
    } = event;

    // Send instruction message for first image
    const instructionMsg = await api.sendMessage(
        "🔄 FACE SWAP - Bước 1/2\n\n" +
        "📸 Reply tin nhắn này với ảnh đầu tiên (ảnh gốc)\n" +
        "💡 Ảnh này sẽ là khuôn mặt được giữ lại\n\n" +
        "⚠️ Lưu ý:\n" +
        "• Chỉ gửi 1 ảnh\n" +
        "• Ảnh phải có khuôn mặt rõ ràng\n" +
        "• Không gửi video hoặc file khác\n\n" +
        "⏰ Hết hạn sau 2 phút",
        threadID
    );

    // Store the pending request
    pendingSwaps.set(senderID, {
        step: 1,
        threadID: threadID,
        messageID: instructionMsg.messageID,
        timestamp: Date.now(),
        baseImage: null,
        swapImage: null
    });

    // Auto cleanup after 2 minutes
    setTimeout(() => {
        if (pendingSwaps.has(senderID)) {
            const data = pendingSwaps.get(senderID);
            pendingSwaps.delete(senderID);
            api.sendMessage(
                "⏰ Hết thời gian chờ face swap!\n💡 Sử dụng .faceswap để thử lại",
                threadID
            );
        }
    }, 120000); // 2 minutes
};

module.exports.handleReply = async function({
    api,
    event,
    handleReply
}) {
    const {
        threadID,
        messageID,
        senderID,
        attachments
    } = event;

    // Check if user has pending faceswap
    if (!pendingSwaps.has(senderID)) {
        return;
    }

    const swapData = pendingSwaps.get(senderID);

    // Validate attachment
    if (!attachments || attachments.length === 0) {
        return api.sendMessage(
            "❌ Vui lòng gửi kèm ảnh!\n💡 Reply với ảnh, không chỉ text",
            threadID,
            messageID
        );
    }

    if (attachments.length > 1) {
        return api.sendMessage(
            "❌ Chỉ gửi 1 ảnh thôi!\n💡 Vui lòng gửi lại với 1 ảnh duy nhất",
            threadID,
            messageID
        );
    }

    const attachment = attachments[0];
    if (attachment.type !== "photo") {
        return api.sendMessage(
            "❌ Chỉ chấp nhận ảnh!\n💡 Không gửi video, sticker hoặc file khác",
            threadID,
            messageID
        );
    }

    if (swapData.step === 1) {
        // Store first image and ask for second
        swapData.baseImage = attachment.url;
        swapData.step = 2;
        pendingSwaps.set(senderID, swapData);

        const step2Msg = await api.sendMessage(
            "✅ Đã nhận ảnh đầu tiên!\n\n" +
            "🔄 FACE SWAP - Bước 2/2\n\n" +
            "📸 Reply tin nhắn này với ảnh thứ hai (ảnh sẽ hoán đổi khuôn mặt)\n" +
            "💡 Khuôn mặt từ ảnh này sẽ được đưa lên ảnh đầu tiên\n\n" +
            "⚠️ Lưu ý:\n" +
            "• Chỉ gửi 1 ảnh\n" +
            "• Ảnh phải có khuôn mặt rõ ràng\n" +
            "• Ảnh càng rõ nét, kết quả càng tốt\n\n" +
            "⏰ Hết hạn sau 2 phút",
            threadID
        );

        swapData.messageID = step2Msg.messageID;

    } else if (swapData.step === 2) {
        // Store second image and process faceswap
        swapData.swapImage = attachment.url;
        
        // Remove from pending
        pendingSwaps.delete(senderID);

        // Send processing message
        const processingMsg = await api.sendMessage(
            "🎭 Đang xử lý face swap...\n" +
            "⏳ Quá trình này có thể mất 30-60 giây\n" +
            "🤖 AI đang phân tích và hoán đổi khuôn mặt...",
            threadID
        );

        try {
            await processFaceSwap(api, threadID, senderID, swapData.baseImage, swapData.swapImage, processingMsg.messageID);
        } catch (error) {
            console.error("❌ Lỗi face swap:", error);
            api.unsendMessage(processingMsg.messageID);
            api.sendMessage(
                "❌ Lỗi khi xử lý face swap!\n💡 Vui lòng thử lại với ảnh khác",
                threadID,
                messageID
            );
        }
    }
};

async function processFaceSwap(api, threadID, senderID, baseUrl, swapUrl, processingMsgID) {
    const API_URL = "https://urangkapolka.vercel.app/api/faceswap";
    
    try {
        // Call faceswap API
        const response = await axios.get(`${API_URL}?baseUrl=${encodeURIComponent(baseUrl)}&swapUrl=${encodeURIComponent(swapUrl)}`, {
            responseType: 'arraybuffer',
            timeout: 60000, // 60 seconds timeout
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
            }
        });

        // Check if response is actually an image
        const contentType = response.headers['content-type'];
        if (!contentType || !contentType.startsWith('image/')) {
            throw new Error('Response is not an image');
        }

        // Create temporary file path
        const tempDir = path.join(__dirname, 'temp');
        if (!fs.existsSync(tempDir)) {
            fs.mkdirSync(tempDir, { recursive: true });
        }

        const fileName = `faceswap_${Date.now()}_${senderID}.jpg`;
        const filePath = path.join(tempDir, fileName);

        // Save image to temporary file
        fs.writeFileSync(filePath, response.data);

        // Get file size
        const stats = fs.statSync(filePath);
        const fileSizeInMB = stats.size / (1024 * 1024);

        // Check file size
        if (fileSizeInMB > 25) {
            fs.unlinkSync(filePath);
            api.unsendMessage(processingMsgID);
            return api.sendMessage(
                "❌ Kết quả quá lớn để gửi!\n💡 Thử với ảnh có độ phân giải thấp hơn",
                threadID
            );
        }

        // Send result
        api.sendMessage(
            {
                body: `✅ Face swap thành công!\n` +
                      `🎭 Đã hoán đổi khuôn mặt\n` +
                      `📏 Kích thước: ${fileSizeInMB.toFixed(2)} MB\n` +
                      `⭐ Chất lượng: AI Enhanced\n\n` +
                      `💡 Mẹo: Sử dụng ảnh rõ nét và góc thẳng để có kết quả tốt nhất!`,
                attachment: fs.createReadStream(filePath)
            },
            threadID,
            (error, info) => {
                // Cleanup
                if (fs.existsSync(filePath)) {
                    fs.unlinkSync(filePath);
                }
                api.unsendMessage(processingMsgID);

                if (error) {
                    console.error("❌ Lỗi gửi kết quả:", error);
                    api.sendMessage("❌ Lỗi khi gửi kết quả!", threadID);
                }
            }
        );

    } catch (error) {
        console.error("❌ Lỗi xử lý face swap:", error);
        
        api.unsendMessage(processingMsgID);
        
        let errorMessage = "⚠️ Không thể xử lý face swap!";

        if (error.response) {
            if (error.response.status === 400) {
                errorMessage = "❌ Ảnh không hợp lệ hoặc không phát hiện được khuôn mặt!";
            } else if (error.response.status === 413) {
                errorMessage = "❌ Ảnh quá lớn! Vui lòng sử dụng ảnh nhỏ hơn.";
            } else if (error.response.status === 429) {
                errorMessage = "⚠️ Quá nhiều yêu cầu! Vui lòng thử lại sau.";
            } else if (error.response.status >= 500) {
                errorMessage = "⚠️ Lỗi server AI! Vui lòng thử lại sau.";
            }
        } else if (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT") {
            errorMessage = "⏰ Hết thời gian xử lý! Ảnh có thể quá phức tạp.";
        } else if (error.message === "Response is not an image") {
            errorMessage = "❌ Server trả về dữ liệu không hợp lệ!";
        }

        errorMessage += "\n\n💡 Lời khuyên:";
        errorMessage += "\n• Sử dụng ảnh có khuôn mặt rõ ràng";
        errorMessage += "\n• Tránh ảnh mờ hoặc góc nghiêng";
        errorMessage += "\n• Khuôn mặt không bị che khuất";
        errorMessage += "\n• Thử với ảnh khác nếu lỗi tiếp tục";

        api.sendMessage(errorMessage, threadID);
    }
}