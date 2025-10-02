const axios = require("axios");

module.exports.config = {
    name: "nglspam",
    version: "1.0.0",
    hasPermssion: 0,
    credits: "qm",
    description: "Spam tin nhắn NGL",
    commandCategory: "Tool",
    usages: "nglspam",
    cooldowns: 5
};

module.exports.run = async function({ api, event }) {
    return api.sendMessage(
        "📌 Nhập username NGL của bạn:",
        event.threadID,
        (err, info) => {
            global.client.handleReply.push({
                name: this.config.name,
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

    switch (step) {
        case 1: {
            data.username = event.body.trim();
            api.sendMessage(
                "📌 Nhập số lượng muốn spam:",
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
            const amount = parseInt(event.body.trim());
            if (isNaN(amount) || amount <= 0) {
                return api.sendMessage("❌ Số lượng không hợp lệ, vui lòng nhập lại.", event.threadID, event.messageID);
            }
            data.amount = amount;
            api.sendMessage(
                "📌 Nhập nội dung tin nhắn muốn gửi:",
                event.threadID,
                (err, info) => {
                    global.client.handleReply.push({
                        name: module.exports.config.name,
                        messageID: info.messageID,
                        author,
                        step: 3,
                        data
                    });
                },
                event.messageID
            );
            break;
        }

        case 3: {
            data.message = event.body.trim();

            try {
                const url = `https://urangkapolka.vercel.app/api/nglspam?username=${encodeURIComponent(data.username)}&amount=${data.amount}&message=${encodeURIComponent(data.message)}`;
                const res = await axios.get(url);

                if (res.data && res.data.status) {
                    api.sendMessage(
                        `✅ Spam thành công!\n👤 Username: ${data.username}\n📩 Số lượng: ${data.amount}\n💬 Nội dung: ${data.message}`,
                        event.threadID,
                        event.messageID
                    );
                } else {
                    api.sendMessage(
                        `⚠️ Spam thất bại.\nChi tiết: ${JSON.stringify(res.data)}`,
                        event.threadID,
                        event.messageID
                    );
                }
            } catch (err) {
                api.sendMessage("⚠️ Có lỗi xảy ra: " + err.message, event.threadID, event.messageID);
            }
            break;
        }
    }
};
