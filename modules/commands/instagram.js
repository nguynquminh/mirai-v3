const axios = require("axios");
const fs = require("fs");
const path = require("path");

module.exports.config = {
    name: "instagram",
    version: "1.0.0",
    hasPermssion: 0,
    credits: "qm",
    description: "Lấy thông tin tài khoản Instagram",
    commandCategory: "Info",
    usages: "[username]",
    cooldowns: 5
};

module.exports.run = async function({ api, event, args }) {
    try {
        if (args.length === 0) {
            return api.sendMessage("❌ Vui lòng nhập username Instagram.\n\nVí dụ: instagram nguynquminhh", event.threadID, event.messageID);
        }

        const username = args[0];
        const url = `https://ccprojectsapis.zetsu.xyz/api/insta/stalk?ig=${encodeURIComponent(username)}`;

        const res = await axios.get(url);
        console.log(res.data);
        if (!res.data || res.data.length === 0) {
            return api.sendMessage("⚠️ Không tìm thấy tài khoản Instagram nào!", event.threadID, event.messageID);
        }

        const info = res.data[0];

        // Tải avatar
        const imgRes = await axios.get(info.profile_pic_url_hd, { responseType: "arraybuffer" });
        const imgPath = path.join(__dirname, `/cache/insta_${info.username}.jpg`);
        fs.writeFileSync(imgPath, Buffer.from(imgRes.data, "binary"));

        // Chuẩn bị bio links
        let bioLinks = "";
        if (info.bio_links && info.bio_links.length > 0) {
            bioLinks = info.bio_links
                .filter(l => l.url && l.url !== "")
                .map(l => `🔗 ${l.title}: ${l.url}`)
                .join("\n");
        }

        // Format nội dung đẹp
        const caption = 
`📸 Instagram Profile
━━━━━━━━━━━━━━
👤 Username: ${info.username}
✨ Full name: ${info.full_name || "Không có"}
👥 Followers: ${info.follower_count}
👤 Following: ${info.following_count}
🖼️ Bài viết: ${info.media_count}
📝 Bio: ${info.biography || "Không có"}
${bioLinks ? bioLinks : ""}`;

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
