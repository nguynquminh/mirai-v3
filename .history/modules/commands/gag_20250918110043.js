const axios = require("axios");

module.exports.config = {
    name: "gag",
    version: "1.0.0",
    hasPermssion: 0,
    credits: "qm",
    description: "Tra cứu stock Grow A Garden (all/gear/seeds/egg/honey/cosmetics/weather)",
    commandCategory: "Game",
    usages: "[all/gear/seeds/egg/honey/cosmetics/weather]",
    cooldowns: 5
};

module.exports.run = async function({
    api,
    event,
    args
}) {
    const {
        threadID,
        messageID
    } = event;
    const BASE_URL = "https://growagardenstock.vercel.app/api";

    // Determine which stock to show based on args
    const mode = args[0]?.toLowerCase() || "all";
    
    // Map modes to API endpoints
    const endpoints = {
        all: "/stock/all",
        gear: "/stock/gear",
        seeds: "/stock/seeds",
        egg: "/stock/egg",
        honey: "/stock/honey",
        cosmetics: "/stock/cosmetics",
        weather: "/weather"
    };

    // Validate mode
    if (!endpoints[mode]) {
        let message = `❓ Tùy chọn không hợp lệ: "${mode}"\n`;
        message += "✅ Sử dụng: .gag [all/gear/seeds/egg/honey/cosmetics/weather]\n\n";
        message += "📋 Các loại stock:\n";
        message += "• all - Tất cả stock\n";
        message += "• gear - Dụng cụ (Trowel, Watering Can...)\n";
        message += "• seeds - Hạt giống (Carrot, Corn...)\n";
        message += "• egg - Trứng (Common Eggs)\n";
        message += "• honey - Mật ong (Flower Seed Pack...)\n";
        message += "• cosmetics - Đồ trang trí\n";
        message += "• weather - Thông tin thời tiết";
        return api.sendMessage(message, threadID);
    }

    try {
        // Call API
        const response = await axios.get(`${BASE_URL}${endpoints[mode]}`);
        const data = response.data;

        // Check if data exists
        if (!data) {
            return api.sendMessage("❌ Lỗi: Không thể lấy dữ liệu Grow A Garden!", threadID);
        }

        // Format message based on mode
        let message = "";

        if (mode === "weather") {
            message = formatWeather(data);
        } else if (mode === "all") {
            message = formatAllStock(data);
        } else {
            message = formatSingleStock(data, mode);
        }

        // Send message
        api.sendMessage(message, threadID, (error, info) => {
            if (error) {
                console.error("❌ Lỗi khi gửi tin nhắn:", error);
            }
        });

    } catch (error) {
        console.error("❌ Lỗi khi lấy stock Grow A Garden:", error);
        let errorMessage = "⚠️ Đã xảy ra lỗi khi lấy dữ liệu Grow A Garden!";

        if (error.response) {
            if (error.response.status === 404) {
                errorMessage = "❌ Không tìm thấy dữ liệu stock!";
            } else if (error.response.status === 429) {
                errorMessage = "⚠️ Quá nhiều yêu cầu! Vui lòng thử lại sau.";
            } else if (error.response.status >= 500) {
                errorMessage = "⚠️ Lỗi server API! Vui lòng thử lại sau.";
            }
        } else if (error.code === "ECONNABORTED") {
            errorMessage = "⚠️ Hết thời gian kết nối! Vui lòng thử lại.";
        } else if (error.code === "ENOTFOUND") {
            errorMessage = "❌ Không thể kết nối đến server API!";
        }

        api.sendMessage(errorMessage, threadID);
    }
};

// Helper function to format item info
function formatItem(item, index) {
    let line = `│   ${index + 1}. ${item.name || item.title || 'Unknown Item'}\n`;
    
    if (item.price !== undefined) {
        line += `│      💰 ${formatNumber(item.price)} coins\n`;
    }
    
    if (item.stock !== undefined) {
        line += `│      📦 Stock: ${item.stock}\n`;
    }
    
    if (item.rarity) {
        line += `│      ⭐ ${item.rarity}\n`;
    }
    
    if (item.description) {
        line += `│      📝 ${item.description}\n`;
    }

    return line;
}

// Helper function to format numbers with thousand separators
function formatNumber(num) {
    if (typeof num === 'number') {
        return num.toLocaleString();
    }
    return num;
}

// Format weather information
function formatWeather(data) {
    let message = "╭━━━「 🌤️ GROW A GARDEN WEATHER 」━━━╮\n";
    message += "│\n";
    
    // Weather type and icon
    const weatherIcon = data.icon || "🌤️";
    const weatherType = data.currentWeather || data.weatherType || "Unknown";
    message += `│ ${weatherIcon} Thời tiết: ${weatherType}\n`;
    
    // Rarity
    if (data.rarity) {
        message += `│ ⭐ Rarity: ${data.rarity}\n`;
    }
    
    message += "│\n";
    
    // Description/Effect
    if (data.description || data.effectDescription) {
        const desc = data.description || data.effectDescription;
        message += "├─────「 📝 EFFECT 」─────┤\n";
        // Split long description into multiple lines if needed
        const descLines = desc.match(/.{1,35}(\s|$)/g) || [desc];
        descLines.forEach(line => {
            message += `│ ${line.trim()}\n`;
        });
        message += "│\n";
    }
    
    // End time
    if (data.endTime) {
        const endDate = new Date(data.endTime);
        const now = new Date();
        const timeLeft = endDate - now;
        
        if (timeLeft > 0) {
            const minutes = Math.floor(timeLeft / 60000);
            const seconds = Math.floor((timeLeft % 60000) / 1000);
            message += `│ ⏰ Kết thúc sau: ${minutes}m ${seconds}s\n`;
        } else {
            message += `│ ⏰ Đã kết thúc\n`;
        }
    }
    
    // Visual cue
    if (data.visualCue) {
        message += `│ 👁️ Visual: ${data.visualCue}\n`;
    }
    
    // Crop bonuses
    if (data.cropBonuses) {
        message += "├─────「 🌱 CROP BONUSES 」─────┤\n";
        message += `│ ${data.cropBonuses}\n`;
        message += "│\n";
    }
    
    // Mutations (if any)
    if (data.mutations && data.mutations.length > 0) {
        message += "├─────「 🧬 MUTATIONS 」─────┤\n";
        data.mutations.forEach((mutation, index) => {
            message += `│ • ${mutation.name || mutation}\n`;
        });
        message += "│\n";
    }
    
    // Last updated
    if (data.last_updated) {
        const updateTime = new Date(data.last_updated).toLocaleString('vi-VN', {
            timeZone: 'Asia/Ho_Chi_Minh',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit'
        });
        message += `│ 🔄 Cập nhật: ${updateTime}\n`;
    }
    
    message += "╰─────「 QMINH 」─────╯";
    return message;
}

// Format all stock information
function formatAllStock(data) {
    let message = "╭━━━「 🌱 GROW A GARDEN - ALL STOCK 」━━━╮\n";
    message += "│\n";
    
    const stockTypes = {
        gear: { emoji: "🛠️", name: "GEAR", updateTime: "5 phút" },
        seeds: { emoji: "🌱", name: "SEEDS", updateTime: "5 phút" },
        egg: { emoji: "🥚", name: "EGGS", updateTime: "30 phút" },
        honey: { emoji: "🍯", name: "HONEY", updateTime: "1 giờ" },
        cosmetics: { emoji: "💄", name: "COSMETICS", updateTime: "4 giờ" }
    };
    
    Object.keys(stockTypes).forEach(type => {
        if (data[type] && data[type].items) {
            const typeInfo = stockTypes[type];
            message += `├─────「 ${typeInfo.emoji} ${typeInfo.name} 」─────┤\n`;
            
            if (data[type].countdown) {
                message += `│ ⏰ Refresh sau: ${data[type].countdown}\n`;
            } else {
                message += `│ 🔄 Cập nhật mỗi: ${typeInfo.updateTime}\n`;
            }
            
            message += `│ 📦 Items (${data[type].items.length}):\n`;
            
            if (data[type].items.length === 0) {
                message += "│   (Không có item nào)\n";
            } else {
                // Show first 3 items for each category
                data[type].items.slice(0, 3).forEach((item, index) => {
                    message += formatItem(item, index);
                });
                
                if (data[type].items.length > 3) {
                    message += `│   ... và ${data[type].items.length - 3} item khác\n`;
                }
            }
            message += "│\n";
        }
    });
    
    message += "╰─────「 QMINH 」─────╯\n";
    message += "💡 Sử dụng .gag [loại] để xem chi tiết từng loại";
    return message;
}

// Format single stock type
function formatSingleStock(data, type) {
    const stockTypes = {
        gear: { emoji: "🛠️", name: "GEAR STOCK", desc: "Dụng cụ" },
        seeds: { emoji: "🌱", name: "SEEDS STOCK", desc: "Hạt giống" },
        egg: { emoji: "🥚", name: "EGG STOCK", desc: "Trứng" },
        honey: { emoji: "🍯", name: "HONEY STOCK", desc: "Mật ong" },
        cosmetics: { emoji: "💄", name: "COSMETICS STOCK", desc: "Đồ trang trí" }
    };
    
    const typeInfo = stockTypes[type] || { emoji: "📦", name: "STOCK", desc: "Items" };
    
    let message = `╭━━━「 ${typeInfo.emoji} ${typeInfo.name} 」━━━╮\n`;
    message += "│\n";
    
    if (data.countdown) {
        message += `│ ⏰ Refresh sau: ${data.countdown}\n`;
    }
    
    if (data.lastUpdated) {
        message += `│ 🔄 Cập nhật lần cuối: ${data.lastUpdated}\n`;
    }
    
    message += `│ 📦 ${typeInfo.desc}:\n`;
    
    const items = data.items || data;
    
    if (!items || items.length === 0) {
        message += "│   (Không có item nào)\n";
    } else {
        items.forEach((item, index) => {
            message += formatItem(item, index);
        });
        
        message += `│\n│ 📊 Tổng cộng: ${items.length} items\n`;
    }
    
    message += "╰─────「 QMINH 」─────╯";
    return message;
}