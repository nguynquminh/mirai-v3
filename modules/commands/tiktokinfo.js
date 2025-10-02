const axios = require("axios");
const fs = require("fs");
const path = require("path");

module.exports.config = {
    name: "tiktokinfo",
    version: "1.0.0",
    hasPermssion: 0,
    credits: "qm",
    description: "Xem thông tin tài khoản TikTok",
    commandCategory: "Info",
    usages: "[username]",
    cooldowns: 5
};

module.exports.run = async function({ api, event, args }) {
    try {
        if (args.length === 0) {
            return api.sendMessage("❌ Vui lòng nhập username TikTok.\n\nVí dụ: tiktokinfo keizzah4189", event.threadID, event.messageID);
        }

        const username = args[0];
        const url = `https://apis-keith.vercel.app/stalker/tiktok?user=${encodeURIComponent(username)}`;
        const res = await axios.get(url);
        console.log(res.data);

        if (!res.data || !res.data.status) {
            return api.sendMessage("⚠️ Không tìm thấy tài khoản TikTok nào!", event.threadID, event.messageID);
        }

        const info = res.data.result;
        const profile = info.profile;
        const stats = info.stats;

        // tải avatar
        const imgRes = await axios.get(profile.avatars.large, { responseType: "arraybuffer" });
        const imgPath = path.join(__dirname, `/cache/tiktok_${profile.username}.jpg`);
        fs.writeFileSync(imgPath, Buffer.from(imgRes.data, "binary"));

        const caption = 
`🎵 TikTok Profile
━━━━━━━━━━━━━━
👤 Username: ${profile.username}
✨ Nickname: ${profile.nickname}
📝 Bio: ${profile.bio || "Không có"}
👥 Followers: ${stats.followers}
👤 Following: ${stats.following}
❤️ Likes: ${stats.likes}
🎥 Videos: ${stats.videos}
🤝 Friends: ${stats.friends}
📅 Ngày tạo: ${new Date(profile.createdAt).toLocaleDateString("vi-VN")}
✔️ Verified: ${profile.verified ? "Có" : "Không"}
🔒 Private: ${profile.private ? "Có" : "Không"}`;

        api.sendMessage(
            {
                body: caption,
                attachment: fs.createReadStream(imgPath)
            },
            event.threadID,
            () => fs.unlinkSync(imgPath),
            event.messageID
        );

    } catch (err) {
        api.sendMessage("⚠️ Có lỗi xảy ra: " + err.message, event.threadID, event.messageID);
    }
};
