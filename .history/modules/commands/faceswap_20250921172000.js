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
    usages: "faceswap",
    cooldowns: 5
};

module.exports.run = async function({ api, event }) {
    return api.sendMessage(
        "📌 Vui lòng gửi **ảnh nền (base)** hoặc link ảnh:",
        event.threadID,
        (err, info) => {
            global.client.handleReply.push({
                name: module.exports.config.name,
                messageID: info.messageID,
                author: event.senderID,
                step: 1,
                data: {}
            });
        },
        event.messageID
    );
};

module.exports.handleReply = async function({ api, event, handleReply }) {
    const { author, step, data } = handleReply;
    if (event.senderID !== author) return;

    // Lấy link ảnh từ attachment hoặc từ text
    const getImageUrl = (event) => {
        if (event.attachments && event.attachments[0] && event.attachments[0].type === "photo") {
            return event.attachments[0].url;
        }
        return event.body.trim();
    };

    switch (step) {
        case 1: {
            data.baseUrl = getImageUrl(event);
            api.sendMessage(
                "📌 Tiếp theo, gửi **ảnh cần ghép mặt (swap)** hoặc link ảnh:",
                event.threadID,
                (err, info) => {
                    global.client.handleReply.push({
                        name: module.exports.config.name,
                        messageID: info.messageID,
                        author,
                        step: 2,
                        data
                    });
                },
                event.messageID
            );
            break;
        }

        case 2: {
            data.swapUrl = getImageUrl(event);

            try {
                const apiUrl = `https://urangkapolka.vercel.app/api/faceswap?baseUrl=${encodeURIComponent(data.baseUrl)}&swapUrl=${encodeURIComponent(data.swapUrl)}`;
                const res = await axios.get(apiUrl, { responseType: "arraybuffer" });

                const imgPath = path.join(__dirname, `/cache/faceswap_${Date.now()}.jpg`);
                fs.writeFileSync(imgPath, Buffer.from(res.data, "binary"));

                api.sendMessage(
                    {
                        body: "✅ Hoán đổi khuôn mặt thành công!",
                        attachment: fs.createReadStream(imgPath)
                    },
                    event.threadID,
                    () => fs.unlinkSync(imgPath),
                    event.messageID
                );
            } catch (err) {
                api.sendMessage("⚠️ Có lỗi xảy ra: " + err.message, event.threadID, event.messageID);
            }
            break;
        }
    }
};
