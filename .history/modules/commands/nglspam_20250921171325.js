const axios = require("axios");

module.exports.config = {
    name: "nglspam",
    version: "1.0.0",
    hasPermssion: 0,
    credits: "Kujou Arya",
    description: "Spam tin nhắn ẩn danh NGL",
    commandCategory: "Tool",
    usages: "[username] [amount] [message]",
    cooldowns: 5
};

module.exports.run = async function({ api, event, args }) {
    try {
        if (args.length < 3) {
            return api.sendMessage(
                "❌ Sai cú pháp!\nDùng: nglspam <username> <amount> <message>",
                event.threadID,
                event.messageID
            );
        }

        const username = args[0];
        const amount = parseInt(args[1]);
        const message = args.slice(2).join(" ");

        if (isNaN(amount) || amount <= 0) {
            return api.sendMessage("❌ Số lượng phải là một số nguyên dương.", event.threadID, event.messageID);
        }

        const url = `https://urangkapolka.vercel.app/api/nglspam?username=${encodeURIComponent(username)}&amount=${amount}&message=${encodeURIComponent(message)}`;

        const res = await axios.get(url);

        if (res.data && res.data.status) {
            api.sendMessage(
                `✅ Spam thành công!\n👤 Username: ${username}\n📩 Số lượng: ${amount}\n💬 Nội dung: ${message}`,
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
};
