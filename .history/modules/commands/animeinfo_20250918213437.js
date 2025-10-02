const axios = require("axios");

module.exports.config = {
    name: "animeinfo",
    version: "1.3.0",
    hasPermssion: 0,
    credits: "qm",
    description: "Tìm kiếm thông tin anime hoặc nhân vật từ Kitsu.io với tính năng dịch tiếng Việt",
    commandCategory: "Thông tin",
    usages: "[anime|character] tên",
    cooldowns: 5
};

// Hàm dịch văn bản sang tiếng Việt
async function translateToVietnamese(text) {
    if (!text) return text;
    
    try {
        // Loại bỏ các ký tự HTML và làm sạch text
        const cleanText = text.replace(/<[^>]*>/g, '').trim();
        if (!cleanText) return text;
        
        const translateUrl = `https://urangkapolka.vercel.app/api/translate?sl=en&tl=vi&q=${encodeURIComponent(cleanText)}`;
        const response = await axios.get(translateUrl);
        
        if (response.data && response.data.translatedText) {
            return response.data.translatedText;
        }
        return text; // Trả về text gốc nếu không dịch được
    } catch (error) {
        console.error("Lỗi khi dịch văn bản:", error);
        return text; // Trả về text gốc nếu có lỗi
    }
}

module.exports.run = async function({
    api,
    event,
    args
}) {
    if (args.length < 2) {
        return api.sendMessage("📢 Vui lòng nhập đúng định dạng: animeinfo [anime|character] tên", event.threadID);
    }

    const type = args[0].toLowerCase();
    const query = encodeURIComponent(args.slice(1).join(" "));
    let apiUrl = "";

    switch (type) {
        case "anime":
            apiUrl = `https://kitsu.io/api/edge/anime?filter[text]=${query}`;
            break;
        case "character":
            apiUrl = `https://kitsu.io/api/edge/characters?filter[name]=${query}`;
            break;
        default:
            return api.sendMessage("❌ Loại tìm kiếm không hợp lệ! Chỉ hỗ trợ 'anime' hoặc 'character'.", event.threadID);
    }

    try {
        // Gửi thông báo đang tìm kiếm
        api.sendMessage("🔍 Đang tìm kiếm và dịch thông tin...", event.threadID);

        const response = await axios.get(apiUrl);
        const results = response.data.data;

        if (!results.length) {
            return api.sendMessage("❌ Không tìm thấy kết quả nào!", event.threadID);
        }

        const info = results[0].attributes;
        let imageUrl = info.posterImage?.original || info.image?.original;
        let message = "";

        switch (type) {
            case "anime":
                // Dịch mô tả anime sang tiếng Việt
                const translatedAnimeDesc = await translateToVietnamese(info.description);
                const animeTitle = info.titles?.en || info.titles?.en_us || info.titles?.ja_jp || "Không có tên";
                const originalTitle = info.titles?.ja_jp || info.titles?.en_jp || "Không có tên gốc";
                
                message = `🎬 **Anime**: ${animeTitle}\n` +
                         `📝 **Tên gốc**: ${originalTitle}\n` +
                         `⭐ **Điểm đánh giá**: ${info.averageRating ? info.averageRating + "/100" : "Chưa có"}\n` +
                         `📺 **Số tập**: ${info.episodeCount || "Chưa xác định"}\n` +
                         `🎭 **Thể loại**: ${info.subtype || "Không xác định"}\n` +
                         `📖 **Mô tả**: ${translatedAnimeDesc || "Không có mô tả"}`;
                break;
                
            case "character":
                // Dịch mô tả nhân vật sang tiếng Việt
                const translatedCharDesc = await translateToVietnamese(info.description);
                const charName = info.names?.en || info.names?.en_us || info.canonicalName || "Không có tên";
                const originalCharName = info.names?.ja_jp || info.names?.ja || "Không có tên gốc";
                
                message = `🧑 **Nhân vật**: ${charName}\n` +
                         `📝 **Tên gốc**: ${originalCharName}\n` +
                         `📖 **Mô tả**: ${translatedCharDesc || "Không có mô tả"}`;
                break;
        }

        if (imageUrl) {
            const imageStream = (await axios({
                url: imageUrl,
                responseType: "stream"
            })).data;
            return api.sendMessage({
                body: message,
                attachment: imageStream
            }, event.threadID);
        } else {
            return api.sendMessage(message, event.threadID);
        }
    } catch (error) {
        console.error("❌ Lỗi khi gọi API:", error);
        return api.sendMessage("⚠️ Đã xảy ra lỗi khi lấy dữ liệu, vui lòng thử lại sau!", event.threadID);
    }
};