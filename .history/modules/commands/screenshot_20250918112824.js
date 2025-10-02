const axios = require("axios");
const fs = require("fs");
const path = require("path");

module.exports.config = {
    name: "screenshot",
    version: "1.0.0",
    hasPermssion: 0,
    credits: "qm",
    description: "Chụp screenshot trang web",
    commandCategory: "Utility",
    usages: "<url>",
    cooldowns: 10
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
    const API_URL = "https://urangkapolka.vercel.app/api/screenshot";

    // Check if URL is provided
    if (!args[0]) {
        return api.sendMessage(
            "❌ Vui lòng cung cấp URL trang web!\n" +
            "📝 Cách dùng: .screenshot <url>\n" +
            "💡 Ví dụ: .screenshot https://google.com",
            threadID,
            messageID
        );
    }

    let url = args[0];
    
    // Add https:// if not present
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
        url = 'https://' + url;
    }

    // Validate URL format
    try {
        new URL(url);
    } catch (error) {
        return api.sendMessage(
            "❌ URL không hợp lệ!\n" +
            "💡 Vui lòng kiểm tra lại URL\n" +
            "📝 Ví dụ: .screenshot https://google.com",
            threadID,
            messageID
        );
    }

    // Send loading message
    const loadingMsg = await api.sendMessage(
        `📸 Đang chụp screenshot cho: ${url}\n⏳ Vui lòng đợi...`,
        threadID
    );

    try {
        // Call screenshot API
        const response = await axios.get(`${API_URL}?url=${encodeURIComponent(url)}`, {
            responseType: 'arraybuffer',
            timeout: 30000, // 30 seconds timeout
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

        const fileName = `screenshot_${Date.now()}_${senderID}.png`;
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
                "❌ Screenshot quá lớn để gửi!\n" +
                "💡 Thử với trang web khác hoặc liên hệ admin",
                threadID,
                messageID
            );
        }

        // Send screenshot
        api.sendMessage(
            {
                body: `✅ Screenshot thành công!\n🌐 URL: ${url}\n📏 Kích thước: ${(fileSizeInMB).toFixed(2)} MB`,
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
                    console.error("❌ Lỗi khi gửi screenshot:", error);
                    api.sendMessage(
                        "❌ Lỗi khi gửi screenshot!\n💡 Vui lòng thử lại sau",
                        threadID,
                        messageID
                    );
                }
            }
        );

    } catch (error) {
        console.error("❌ Lỗi khi chụp screenshot:", error);
        
        // Remove loading message
        if (loadingMsg && loadingMsg.messageID) {
            api.unsendMessage(loadingMsg.messageID);
        }

        let errorMessage = "⚠️ Không thể chụp screenshot trang web này!";

        if (error.response) {
            if (error.response.status === 400) {
                errorMessage = "❌ URL không hợp lệ hoặc không thể truy cập!";
            } else if (error.response.status === 403) {
                errorMessage = "❌ Trang web không cho phép chụp screenshot!";
            } else if (error.response.status === 404) {
                errorMessage = "❌ Trang web không tồn tại!";
            } else if (error.response.status === 429) {
                errorMessage = "⚠️ Quá nhiều yêu cầu! Vui lòng thử lại sau vài phút.";
            } else if (error.response.status >= 500) {
                errorMessage = "⚠️ Lỗi server API! Vui lòng thử lại sau.";
            }
        } else if (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT") {
            errorMessage = "⏰ Hết thời gian chờ! Trang web phản hồi quá chậm.";
        } else if (error.code === "ENOTFOUND") {
            errorMessage = "❌ Không thể kết nối đến server API!";
        } else if (error.message === "Response is not an image") {
            errorMessage = "❌ Server trả về dữ liệu không phải hình ảnh!";
        }

        // Add helpful tips
        errorMessage += "\n\n💡 Lời khuyên:";
        errorMessage += "\n• Kiểm tra URL có đúng không";
        errorMessage += "\n• Thử với trang web khác";
        errorMessage += "\n• Một số trang web chặn screenshot";

        api.sendMessage(errorMessage, threadID, messageID);
    }
};

// Helper function to validate URL
function isValidUrl(string) {
    try {
        new URL(string);
        return true;
    } catch (_) {
        return false;
    }
}