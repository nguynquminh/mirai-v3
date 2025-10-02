const axios = require("axios");

module.exports.config = {
    name: "epl",
    version: "1.0.1",
    hasPermssion: 0,
    credits: "qm",
    description: "Thông tin Premier League (BXH, kết quả, lịch thi đấu, vua phá lưới)",
    commandCategory: "Football",
    usages: "epl",
    cooldowns: 5
};

module.exports.run = async function({
    api,
    event
}) {
    const menu = `🏆 Premier League Info\n\n1. 📅 Lịch thi đấu sắp tới\n2. 📊 Bảng xếp hạng\n3. ⚽️ Vua phá lưới\n4. 🏟️ Kết quả gần đây\n\n👉 Reply số để chọn`;

    return api.sendMessage(menu, event.threadID, (err, info) => {
        global.client.handleReply.push({
            name: this.config.name,
            messageID: info.messageID,
            author: event.senderID,
            type: "menu"
        });
    });
};

module.exports.handleReply = async function({
    api,
    event,
    handleReply
}) {
    if (event.senderID != handleReply.author) return;

    const choice = event.body.trim();
    try {
        if (handleReply.type === "menu") {
            if (choice === "1") {
                // Upcoming matches
                const res = await axios.get("https://apis-keith.vercel.app/epl/upcomingmatches");
                const matches = res.data.result.upcomingMatches; // ✅ key đúng là upcomingMatches

                if (!matches || matches.length === 0)
                    return api.sendMessage("❌ Không có dữ liệu lịch thi đấu!", event.threadID, event.messageID);

                let msg = "📅 Lịch thi đấu sắp tới (Premier League):\n━━━━━━━━━━━━━━\n";
                matches.forEach(m => {
                    msg += `📆 Matchday ${m.matchday}\n`;
                    msg += `🏟️ ${m.homeTeam} 🆚 ${m.awayTeam}\n`;
                    msg += `⏰ ${m.date}\n`;
                    msg += `━━━━━━━━━━━━━━\n`;
                });

                return api.sendMessage(msg, event.threadID, event.messageID);
            } else if (choice === "2") {
                // Standings
                const res = await axios.get("https://apis-keith.vercel.app/epl/standings");
                const table = res.data.result.standings;

                if (!table || table.length === 0)
                    return api.sendMessage("❌ Không có dữ liệu BXH!", event.threadID, event.messageID);

                let msg = "📊 Bảng xếp hạng Premier League:\n━━━━━━━━━━━━━━\n";
                table.forEach(t => {
                    msg += `#${t.position} ${t.team}\n`;
                    msg += `🎮 ${t.played} trận | ✅ ${t.wins} T | 🤝 ${t.draws} H | ❌ ${t.losses} B\n`;
                    msg += `⚽ ${t.goalsFor} | 🛡️ ${t.goalsAgainst} | ➕ GD: ${t.goaldifference}\n`;
                    msg += `━━━━━━━━━━━━━━\n`;
                });

                return api.sendMessage(msg, event.threadID, event.messageID);

            } else if (choice === "3") {
                // Top scorers
                const res = await axios.get("https://apis-keith.vercel.app/epl/scorers");
                const scorers = res.data.result.topScorers; // ✅ đúng key

                if (!scorers || scorers.length === 0)
                    return api.sendMessage("❌ Không có dữ liệu vua phá lưới!", event.threadID, event.messageID);

                let msg = "⚽ Top ghi bàn Premier League:\n━━━━━━━━━━━━━━\n";
                scorers.forEach(s => {
                    msg += `#${s.rank} ${s.player} (${s.team})\n`;
                    msg += `🥅 Goals: ${s.goals}\n`;
                    msg += `🅰️ Assists: ${s.assists}\n`;
                    msg += `⚡ Penalties: ${s.penalties}\n`;
                    msg += `━━━━━━━━━━━━━━\n`;
                });

                return api.sendMessage(msg, event.threadID, event.messageID);
            } else if (choice === "4") {
                // Recent matches
                const res = await axios.get("https://apis-keith.vercel.app/epl/matches");
                const matches = res.data.result.matches;

                if (!matches || matches.length === 0)
                    return api.sendMessage("❌ Không có dữ liệu kết quả!", event.threadID, event.messageID);

                let msg = "🏟️ Kết quả Premier League:\n━━━━━━━━━━━━━━\n";
                matches.forEach(m => {
                    msg += `📅 Matchday ${m.matchday}\n`;
                    msg += `🏟️ ${m.homeTeam} vs ${m.awayTeam}\n`;
                    msg += `📊 Tỉ số: ${m.score}\n`;
                    msg += `✅ Winner: ${m.winner}\n`;
                    msg += `━━━━━━━━━━━━━━\n`;
                });

                return api.sendMessage(msg, event.threadID, event.messageID);

            } else {
                return api.sendMessage("❌ Lựa chọn không hợp lệ!", event.threadID, event.messageID);
            }
        }
    } catch (err) {
        return api.sendMessage("⚠️ Lỗi: " + err.message, event.threadID, event.messageID);
    }
};
