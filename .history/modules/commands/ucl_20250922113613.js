const axios = require("axios");

module.exports.config = {
    name: "ucl",
    version: "1.0.0",
    hasPermssion: 0,
    credits: "qm",
    description: "Xem kết quả các trận đấu UEFA Champions League",
    commandCategory: "Football",
    usages: "",
    cooldowns: 5
};

module.exports.run = async function({ api, event }) {
    try {
        const res = await axios.get("https://apis-keith.vercel.app/ucl/matches");
        const data = res.data;

        if (!data.status || !data.result) {
            return api.sendMessage("⚠️ Không lấy được dữ liệu UCL!", event.threadID, event.messageID);
        }

        const matches = data.result.matches;
        let msg = `🏆 ${data.result.competition}\n━━━━━━━━━━━━━━\n`;

        matches.forEach((m, i) => {
            msg += `📅 Matchday ${m.matchday}\n`;
            msg += `🏟️ ${m.homeTeam} vs ${m.awayTeam}\n`;
            msg += `📊 Tỉ số: ${m.score}\n`;
            msg += `✅ Winner: ${m.winner}\n`;
            msg += `━━━━━━━━━━━━━━\n`;
        });

        api.sendMessage(msg, event.threadID, event.messageID);

    } catch (err) {
        api.sendMessage("⚠️ Lỗi: " + err.message, event.threadID, event.messageID);
    }
};
