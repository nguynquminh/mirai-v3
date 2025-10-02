const axios = require("axios");
const fs = require("fs");
const path = require("path");

module.exports.config = {
    name: "pinterest",
    version: "1.0.1",
    hasPermssion: 0,
    credits: "qm",
    description: "Tìm và tải ảnh từ Pinterest",
    commandCategory: "Image",
    usages: "pinterest",
    cooldowns: 5
};

module.exports.run = async function({ api, event }) {
    return api.sendMessage(
        "📌 Nhập từ khóa cần tìm trên Pinterest:",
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

    switch (step) {
        case 1: {
            data.title = event.body.trim();
            api.sendMessage(
                "📌 Bạn muốn lấy bao nhiêu ảnh?",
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
            const count = parseInt(event.body.trim());
            if (isNaN(count) || count <= 0) {
                return api.sendMessage("❌ Số lượng phải là số nguyên dương.", event.threadID, event.messageID);
            }
            data.count = count;

            try {
                const url = `https://ccprojectsapis.zetsu.xyz/api/pin?title=${encodeURIComponent(data.title)}&count=${data.count}`;
                const res = await axios.get(url);
                console.log(res.data);

                if (!res.data || !res.data.data || res.data.data.length === 0) {
                    return api.sendMessage("⚠️ Không tìm thấy ảnh nào.", event.threadID, event.messageID);
                }

                const images = res.data.data;
                const imgPaths = [];

                for (let i = 0; i < images.length; i++) {
                    const imgRes = await axios.get(images[i], { responseType: "arraybuffer" });
                    const imgPath = path.join(__dirname, `/cache/pin_${Date.now()}_${i}.jpg`);
                    fs.writeFileSync(imgPath, Buffer.from(imgRes.data, "binary"));
                    imgPaths.push(fs.createReadStream(imgPath));
                }

                api.sendMessage(
                    {
                        body: `✅ Tìm thấy ${images.length} ảnh với từ khóa: ${data.title}`,
                        attachment: imgPaths
                    },
                    event.threadID,
                    () => {
                        imgPaths.forEach(file => fs.unlinkSync(file.path));
                    },
                    event.messageID
                );

            } catch (err) {
                api.sendMessage("⚠️ Có lỗi xảy ra: " + err.message, event.threadID, event.messageID);
            }
            break;
        }
    }
};
