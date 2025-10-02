const axios = require("axios");
const fs = require("fs");
const path = require("path");

module.exports.config = {
    name: "billboard",
    version: "1.0.0",
    hasPermssion: 0,
    credits: "qm",
    description: "Tạo billboard text với hiệu ứng đẹp",
    commandCategory: "Image",
    usages: "<text>",
    cooldowns: 5
};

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
    const API_URL = "https://urangkapolka.vercel.app/api/billboard";

    // Check if text is provided
    if (!args[0]) {
        return api.sendMessage(
            "📋 Vui lòng cung cấp text cho billboard!\n" +
            "📝 Cách dùng: .billboard <text>\n" +
            "💡 Ví dụ: .billboard Hello World\n" +
            "💡 Ví dụ: .billboard \"Chúc mừng năm mới\"",
            threadID,
            messageID
        );
    }

    // Join all args to make the text (support spaces)
    const text = args.join(" ");

    // Check text length (reasonable limit)
    if (text.length > 100) {
        return api.sendMessage(
            "❌ Text quá dài! Tối đa 100 ký tự.\n" +
            `📏 Text hiện tại: ${text.length} ký tự\n` +
            "💡 Vui lòng rút gọn text của bạn",
            threadID,
            messageID
        );
    }

    // Check for empty text after join
    if (text.trim() === "") {
        return api.sendMessage(
            "❌ Text không thể để trống!\n" +
            "💡 Vui lòng nhập text có nội dung",
            threadID,
            messageID
        );
    }

    // Send loading message
    const loadingMsg = await api.sendMessage(
        `🎨 Đang tạo billboard cho: "${text}"\n⏳ Vui lòng đợi...`,
        threadID
    );

    try {
        // Call billboard API
        const response = await axios.get(`${API_URL}?text=${encodeURIComponent(text)}`, {
            responseType: 'arraybuffer',
            timeout: 20000, // 20 seconds timeout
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

        const fileName = `billboard_${Date.now()}_${senderID}.png`;
        const filePath = path.join(tempDir, fileName);

        // Save image to temporary file
        fs.writeFileSync(filePath, response.data);

        // Get file size for validation
        const stats = fs.statSync(filePath);
        const fileSizeInMB = stats.size / (1024 * 1024);

        // Check file size (Facebook Messenger has limits)
        if (fileSizeInMB > 25) {
            fs.unlinkSync(filePath); // Delete large file
            api.unsendMessage(loadingMsg.messageID);
            return api.sendMessage(
                "❌ Billboard quá lớn để gửi!\n" +
                "💡 Thử với text ngắn hơn hoặc liên hệ admin",
                threadID,
                messageID
            );
        }

        // Send billboard image
        api.sendMessage(
            {
                body: `✅ Billboard tạo thành công!\n` +
                      `📝 Text: "${text}"\n` +
                      `📏 Kích thước: ${(fileSizeInMB).toFixed(2)} MB\n` +
                      `🎨 Style: Billboard neon`,
                attachment: fs.createReadStream(filePath)
            },
            threadID,
            (error, info) => {
                // Delete temporary file after sending
                if (fs.existsSync(filePath)) {
                    fs.unlinkSync(filePath);
                }

                // Remove loading message
                if (loadingMsg && loadingMsg.messageID) {
                    api.unsendMessage(loadingMsg.messageID);
                }

                if (error) {
                    console.error("❌ Lỗi khi gửi billboard:", error);
                    api.sendMessage(
                        "❌ Lỗi khi gửi billboard!\n💡 Vui lòng thử lại sau",
                        threadID,
                        messageID
                    );
                }
            }
        );

    } catch (error) {
        console.error("❌ Lỗi khi tạo billboard:", error);
        
        // Remove loading message
        if (loadingMsg && loadingMsg.messageID) {
            api.unsendMessage(loadingMsg.messageID);
        }

        let errorMessage = "⚠️ Không thể tạo billboard!";

        if (error.response) {
            if (error.response.status === 400) {
                errorMessage = "❌ Text không hợp lệ hoặc chứa ký tự đặc biệt!";
            } else if (error.response.status === 413) {
                errorMessage = "❌ Text quá dài! Vui lòng rút gọn.";
            } else if (error.response.status === 429) {
                errorMessage = "⚠️ Quá nhiều yêu cầu! Vui lòng thử lại sau vài phút.";
            } else if (error.response.status >= 500) {
                errorMessage = "⚠️ Lỗi server API! Vui lòng thử lại sau.";
            }
        } else if (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT") {
            errorMessage = "⏰ Hết thời gian chờ! Vui lòng thử lại.";
        } else if (error.code === "ENOTFOUND") {
            errorMessage = "❌ Không thể kết nối đến server API!";
        } else if (error.message === "Response is not an image") {
            errorMessage = "❌ Server trả về dữ liệu không phải hình ảnh!";
        }

        // Add helpful tips
        errorMessage += "\n\n💡 Lời khuyên:";
        errorMessage += "\n• Sử dụng text tiếng Anh cho kết quả tốt nhất";
        errorMessage += "\n• Tránh ký tự đặc biệt phức tạp";
        errorMessage += "\n• Text ngắn gọn sẽ đẹp hơn";
        errorMessage += "\n• Thử lại sau vài giây";

        api.sendMessage(errorMessage, threadID, messageID);
    }
};

// Helper function to sanitize text (remove potentially problematic characters)
function sanitizeText(text) {
    // Remove or replace problematic characters
    return text
        .replace(/[<>]/g, '') // Remove HTML brackets
        .replace(/[{}[\]]/g, '') // Remove brackets
        .replace(/[|\\]/g, '') // Remove pipes and backslashes
        .trim();
}