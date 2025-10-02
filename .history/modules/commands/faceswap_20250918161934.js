const axios = require("axios");
const fs = require("fs");
const path = require("path");

module.exports.config = {
    name: "faceswap",
    version: "1.0.0",
    hasPermssion: 0,
    credits: "qm",
    description: "Hoán đổi khuôn mặt giữa 2 ảnh - Tương tác từng bước",
    commandCategory: "Image",
    usages: "Không cần tham số",
    cooldowns: 10
};

// Store user sessions
const userSessions = new Map();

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

    // Initialize new session
    const sessionId = `${threadID}_${senderID}`;
    
    // Send first instruction
    const firstMsg = await api.sendMessage(
        "🔄 FACE SWAP - Bước 1/2\n\n" +
        "📸 Vui lòng reply tin nhắn này với ảnh đầu tiên (ảnh gốc)\n" +
        "💡 Bạn có thể:\n" +
        "• Gửi ảnh trực tiếp\n" +
        "• Gửi link ảnh (URL)\n\n" +
        "⏰ Timeout: 5 phút",
        threadID
    );

    // Store session with the message ID for reply handling
    userSessions.set(sessionId, {
        step: 1,
        baseUrl: null,
        swapUrl: null,
        threadID: threadID,
        senderID: senderID,
        startTime: Date.now(),
        instructionMessageID: firstMsg.messageID // Lưu messageID của tin nhắn hướng dẫn
    });

    // Set timeout to clean up session
    setTimeout(() => {
        if (userSessions.has(sessionId)) {
            userSessions.delete(sessionId);
            api.sendMessage(
                "❌ Phiên làm việc đã hết hạn do không có phản hồi!\n" +
                "💡 Vui lòng gõ .faceswap để bắt đầu lại",
                threadID
            );
        }
    }, 5 * 60 * 1000); // 5 minutes timeout
};

module.exports.handleReply = async function({
    api,
    event,
    handleReply // Tham số này sẽ chứa thông tin về message được reply tới
}) {
    const {
        threadID,
        messageID,
        senderID,
        attachments,
        body
    } = event;
    
    const sessionId = `${threadID}_${senderID}`;
    const session = userSessions.get(sessionId);

    // Kiểm tra xem reply có phải là cho instruction message của session không
    if (!session || event.messageReply.messageID !== session.instructionMessageID) {
        return; // Không xử lý nếu không phải reply cho instruction message
    }

    if (!session) {
        return api.sendMessage(
            "❌ Phiên làm việc đã hết hạn!\n" +
            "💡 Vui lòng gõ .faceswap để bắt đầu lại",
            threadID,
            messageID
        );
    }

    try {
        if (session.step === 1) {
            // Handle first image
            let imageUrl = null;

            if (attachments && attachments.length > 0) {
                // Check if attachment is image
                const attachment = attachments[0];
                if (attachment.type === "photo") {
                    imageUrl = attachment.url;
                } else {
                    return api.sendMessage(
                        "❌ Vui lòng gửi ảnh, không phải file khác!\n" +
                        "💡 Reply lại với ảnh hoặc link ảnh",
                        threadID,
                        messageID
                    );
                }
            } else if (body && isValidImageUrl(body.trim())) {
                // Handle URL
                imageUrl = body.trim();
            } else {
                return api.sendMessage(
                    "❌ Vui lòng gửi ảnh hoặc link ảnh hợp lệ!\n" +
                    "💡 Ví dụ: https://example.com/image.jpg",
                    threadID,
                    messageID
                );
            }

            // Validate image URL
            try {
                await validateImageUrl(imageUrl);
            } catch (error) {
                return api.sendMessage(
                    "❌ Không thể truy cập ảnh!\n" +
                    "💡 Vui lòng kiểm tra lại link hoặc thử ảnh khác",
                    threadID,
                    messageID
                );
            }

            // Save first image and move to step 2
            session.baseUrl = imageUrl;
            session.step = 2;
            
            // Send second instruction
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
            
            // Update session with new instruction message ID
            session.instructionMessageID = secondMsg.messageID;
            userSessions.set(sessionId, session);

        } else if (session.step === 2) {
            // Handle second image
            let imageUrl = null;

            if (attachments && attachments.length > 0) {
                const attachment = attachments[0];
                if (attachment.type === "photo") {
                    imageUrl = attachment.url;
                } else {
                    return api.sendMessage(
                        "❌ Vui lòng gửi ảnh, không phải file khác!",
                        threadID,
                        messageID
                    );
                }
            } else if (body && isValidImageUrl(body.trim())) {
                imageUrl = body.trim();
            } else {
                return api.sendMessage(
                    "❌ Vui lòng gửi ảnh hoặc link ảnh hợp lệ!",
                    threadID,
                    messageID
                );
            }

            // Validate image URL
            try {
                await validateImageUrl(imageUrl);
            } catch (error) {
                return api.sendMessage(
                    "❌ Không thể truy cập ảnh thứ hai!",
                    threadID,
                    messageID
                );
            }

            session.swapUrl = imageUrl;
            
            // Process face swap
            await processFaceSwap(api, session, threadID, messageID);
            
            // Clean up session
            userSessions.delete(sessionId);
        }

    } catch (error) {
        console.error("❌ Lỗi xử lý reply:", error);
        userSessions.delete(sessionId);
        api.sendMessage(
            "❌ Đã xảy ra lỗi!\n💡 Vui lòng thử lại lệnh .faceswap",
            threadID,
            messageID
        );
    }
};

// Process face swap (giữ nguyên hàm này)
async function processFaceSwap(api, session, threadID, messageID) {
    const API_URL = "https://urangkapolka.vercel.app/api/faceswap";
    
    // Send processing message
    const processingMsg = await api.sendMessage(
        "🔄 Đang xử lý face swap...\n" +
        "⏳ Quá trình này có thể mất 10-30 giây\n" +
        "🎭 Đang hoán đổi khuôn mặt...",
        threadID
    );

    try {
        // Call face swap API
        const response = await axios.get(
            `${API_URL}?baseUrl=${encodeURIComponent(session.baseUrl)}&swapUrl=${encodeURIComponent(session.swapUrl)}`,
            {
                responseType: 'arraybuffer',
                timeout: 60000, // 60 seconds timeout
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
                }
            }
        );

        // Check if response is an image
        const contentType = response.headers['content-type'];
        if (!contentType || !contentType.startsWith('image/')) {
            throw new Error('Response is not an image');
        }

        // Create temporary file
        const tempDir = path.join(__dirname, 'temp');
        if (!fs.existsSync(tempDir)) {
            fs.mkdirSync(tempDir, { recursive: true });
        }

        const fileName = `faceswap_${Date.now()}_${session.senderID}.png`;
        const filePath = path.join(tempDir, fileName);

        // Save image
        fs.writeFileSync(filePath, response.data);

        // Get file size
        const stats = fs.statSync(filePath);
        const fileSizeInMB = stats.size / (1024 * 1024);

        // Check file size
        if (fileSizeInMB > 25) {
            fs.unlinkSync(filePath);
            api.unsendMessage(processingMsg.messageID);
            return api.sendMessage(
                "❌ Kết quả quá lớn để gửi!\n💡 Thử với ảnh nhỏ hơn",
                threadID,
                messageID
            );
        }

        // Send result
        api.sendMessage(
            {
                body: `🎭 Face swap hoàn thành!\n` +
                      `📏 Kích thước: ${fileSizeInMB.toFixed(2)} MB\n` +
                      `⏱️ Thời gian xử lý: ${Math.round((Date.now() - session.startTime) / 1000)}s\n` +
                      `✨ Kết quả đã được tối ưu hóa`,
                attachment: fs.createReadStream(filePath)
            },
            threadID,
            (error, info) => {
                // Clean up
                if (fs.existsSync(filePath)) {
                    fs.unlinkSync(filePath);
                }
                if (processingMsg && processingMsg.messageID) {
                    api.unsendMessage(processingMsg.messageID);
                }
                
                if (error) {
                    console.error("❌ Lỗi gửi kết quả:", error);
                }
            }
        );

    } catch (error) {
        console.error("❌ Lỗi face swap:", error);
        
        if (processingMsg && processingMsg.messageID) {
            api.unsendMessage(processingMsg.messageID);
        }

        let errorMessage = "⚠️ Face swap thất bại!";

        if (error.response) {
            if (error.response.status === 400) {
                errorMessage = "❌ Ảnh không hợp lệ hoặc không có khuôn mặt!";
            } else if (error.response.status === 413) {
                errorMessage = "❌ Ảnh quá lớn! Vui lòng sử dụng ảnh nhỏ hơn.";
            } else if (error.response.status === 429) {
                errorMessage = "⚠️ Quá nhiều yêu cầu! Thử lại sau 5 phút.";
            } else if (error.response.status >= 500) {
                errorMessage = "⚠️ Lỗi server! Vui lòng thử lại sau.";
            }
        } else if (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT") {
            errorMessage = "⏰ Timeout! Ảnh có thể quá lớn hoặc phức tạp.";
        }

        errorMessage += "\n\n💡 Lời khuyên:";
        errorMessage += "\n• Sử dụng ảnh có khuôn mặt rõ ràng";
        errorMessage += "\n• Ảnh không quá lớn (< 5MB)";
        errorMessage += "\n• Chất lượng ảnh tốt cho kết quả đẹp";
        errorMessage += "\n• Thử lại với ảnh khác";

        api.sendMessage(errorMessage, threadID, messageID);
    }
}

// Helper functions (giữ nguyên)
function isValidImageUrl(url) {
    try {
        const urlObj = new URL(url);
        return /\.(jpg|jpeg|png|gif|webp)$/i.test(urlObj.pathname) || 
               urlObj.hostname.includes('fbcdn') || 
               urlObj.hostname.includes('imgur') ||
               urlObj.hostname.includes('drive.google');
    } catch {
        return false;
    }
}

async function validateImageUrl(url) {
    try {
        const response = await axios.head(url, { timeout: 5000 });
        const contentType = response.headers['content-type'];
        if (!contentType || !contentType.startsWith('image/')) {
            throw new Error('Not an image');
        }
        return true;
    } catch (error) {
        throw new Error('Cannot access image');
    }
}