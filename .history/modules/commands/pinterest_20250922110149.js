const axios = require("axios");
const fs = require("fs");
const path = require("path");

module.exports.config = {
    name: "pinterest",
    version: "1.0.0",
    hasPermssion: 0,
    credits: "Kujou Arya",
    description: "Tìm và tải ảnh từ Pinterest",
    commandCategory: "Image",
    usages: "[từ khóa] [số lượng]",
    cooldowns: 5
};

module.exports.run = async function({ api, event, args }) {
    try {
        if (args.length < 2) {
            return api.sendMessage(
                "❌ Sai cú pháp!\nDùng: pinterest <từ khóa> <số lượng>",
                event.threadID,
                event.messageID
            );
        }

        const title = args.slice(0, -1).join(" ");
        const count = parseInt(args[args.length - 1]);

        if (isNaN(count) || count <= 0) {
            return api.sendMessage("❌ Số lượng phải là số nguyên dương.", event.threadID, event.messageID);
        }

        const url = `https://ccprojectsapis.zetsu.xyz/api/pin?title=${encodeURIComponent(title)}&count=${count}`;
        const res = await axios.get(url);

        if (!res.data || !res.data.result || res.data.result.length === 0) {
            return api.sendMessage("⚠️ Không tìm thấy ảnh nào.", event.threadID, event.messageID);
        }

        const images = res.data.result;
        const imgPaths = [];

        for (let i = 0; i < images.length; i++) {
            const imgRes = await axios.get(images[i], { responseType: "arraybuffer" });
            const imgPath = path.join(__dirname, `/cache/pin_${Date.now()}_${i}.jpg`);
            fs.writeFileSync(imgPath, Buffer.from(imgRes.data, "binary"));
            imgPaths.push(fs.createReadStream(imgPath));
        }

        api.sendMessage(
            {
                body: `✅ Tìm thấy ${images.length} ảnh với từ khóa: ${title}`,
                attachment: imgPaths
            },
            event.threadID,
            () => {
                // Xóa cache sau khi gửi
                imgPaths.forEach(file => fs.unlinkSync(file.path));
            },
            event.messageID
        );

    } catch (err) {
        api.sendMessage("⚠️ Có lỗi xảy ra: " + err.message, event.threadID, event.messageID);
    }
};
