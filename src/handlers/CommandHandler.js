// src/handlers/CommandHandler.js - Enhanced with category commands
const ContentService = require('../services/ContentService');

class CommandHandler {
    constructor(bot) {
        this.bot = bot;
        this.config = bot.config;
        this.aiService = bot.aiService;
        this.newsService = bot.newsService;
        this.conversationMemory = bot.conversationMemory;
        this.MEMORY_LIMIT = bot.MEMORY_LIMIT;

        // Command definitions with new category commands
        this.commands = new Map([
            ['help', this.handleHelp.bind(this)],
            ['debug', this.handleDebug.bind(this)],
            ['memory', this.handleMemory.bind(this)],
            ['models', this.handleModels.bind(this)],
            ['setmodel', this.handleSetModel.bind(this)],

            // News commands
            ['news', this.handleNews.bind(this)],
            ['cloudsec', this.handleCloudSecurity.bind(this)],
            ['aisec', this.handleAISecurity.bind(this)],
            ['malware', this.handleMalware.bind(this)],
            ['vulns', this.handleVulnerabilities.bind(this)],
            ['incidents', this.handleIncidentResponse.bind(this)],
            ['compliance', this.handleCompliance.bind(this)],

            // Utility commands
            ['categories', this.handleCategories.bind(this)],
            ['feedstatus', this.handleFeedStatus.bind(this)],
            ['testfeed', this.handleTestFeed.bind(this)],
            ['feedstats', this.handleFeedStats.bind(this)],

            // Legacy commands
            ['personas', this.handlePersonas.bind(this)],
            ['setpersona', this.handleSetPersona.bind(this)],
            ['hacktip', this.handleHackTip.bind(this)]
        ]);
    }

    async handleCommand(message) {
        const args = message.content.substring(1).toLowerCase().split(' ');
        const commandName = args[0];
        const command = this.commands.get(commandName);

        if (!command) {
            await this.handleUnknownCommand(message, commandName);
            return;
        }

        try {
            await command(message, args.slice(1));
        } catch (error) {
            console.error(`Error executing command ${commandName}:`, error);
            await message.reply('התרחשה שגיאה בביצוע הפקודה. נסה שוב.');
        }
    }

    async handleHelp(message) {
        const basicCommands = [
            '`!help` - הצגת רשימת הפקודות',
            '`!debug` - הפעלת/כיבוי מצב דיבאג',
            '`!memory` - הצגת היסטוריית השיחה',
            '`!models` - הצגת מודלים זמינים',
            '`!setmodel <model>` - בחירת מודל AI'
        ];

        const newsCommands = this.config.isNewsBot ? [
            '`!news` - חדשות סייבר כלליות',
            '`!cloudsec` - חדשות אבטחת ענן ☁️',
            '`!aisec` - חדשות אבטחת AI 🤖',
            '`!malware` - חדשות מלוור וניתוח איומים 🦠',
            '`!vulns` - פרצות אבטחה ו-CVE 🔓',
            '`!incidents` - תגובה לאירועים ופורנזיקה 🔍',
            '`!compliance` - תקינה ורגולציה 📋'
        ] : [];

        const utilityCommands = this.config.isNewsBot ? [
            '`!categories` - הצגת כל הקטגוריות הזמינות',
            '`!feedstatus` - מצב ה-RSS feeds',
            '`!feedstats` - סטטיסטיקות מפורטות'
        ] : [];

        const helpSections = [
            '**📋 פקודות בסיסיות:**',
            ...basicCommands
        ];

        if (newsCommands.length > 0) {
            helpSections.push('\n**📰 פקודות חדשות:**', ...newsCommands);
        }

        if (utilityCommands.length > 0) {
            helpSections.push('\n**🛠️ כלי עזר:**', ...utilityCommands);
        }

        await message.reply(helpSections.join('\n'));
    }

    // Category-specific news handlers
    async handleNews(message, args) {
        await this.handleCategoryNews(message, ['cybersecurity'], 'חדשות סייבר כלליות');
    }

    async handleCloudSecurity(message, args) {
        await this.handleCategoryNews(message, ['cloudsecurity'], 'חדשות אבטחת ענן');
    }

    async handleAISecurity(message, args) {
        await this.handleCategoryNews(message, ['aisecurity'], 'חדשות אבטחת AI');
    }

    async handleMalware(message, args) {
        await this.handleCategoryNews(message, ['malware'], 'חדשות מלוור וחקר איומים');
    }

    async handleVulnerabilities(message, args) {
        await this.handleCategoryNews(message, ['vulnerabilities'], 'פרצות אבטחה ו-CVE');
    }

    async handleIncidentResponse(message, args) {
        await this.handleCategoryNews(message, ['incidentresponse'], 'תגובה לאירועים ופורנזיקה');
    }

    async handleCompliance(message, args) {
        await this.handleCategoryNews(message, ['compliance'], 'תקינה ורגולציה');
    }

    async handleCategoryNews(message, categories, categoryName) {
        if (!this.config.isNewsBot) {
            await message.reply('פקודות חדשות זמינות רק דרך בוט החדשות Luna');
            return;
        }

        try {
            await message.reply(`מחפש ${categoryName}... 🔍`);

            // Create a temporary NewsService for this category
            const { NewsService } = require('../services/NewsService');
            const categoryNewsService = new (require('../services/NewsService'))(categories);

            const news = await categoryNewsService.fetchNews();

            if (news.length === 0) {
                await message.reply(`לא נמצאו חדשות עדכניות בקטגוריה ${categoryName}`);
                return;
            }

            // Format news for display
            const newsText = news.slice(0, 5).map((item, index) =>
                `**${index + 1}. ${item.title}**\n📅 ${this.formatDate(item.date)}\n🔗 ${item.link}\n🏷️ ${item.source}\n`
            ).join('\n');

            const response = `📰 **${categoryName}**\n\n${newsText}`;

            // Add to conversation memory
            this.addToMemory(message.author.id, {
                role: "system",
                content: `Recent ${categoryName}:\n${news.slice(0, 5).map(item =>
                    `Title: ${item.title}\nDate: ${item.date}\nSource: ${item.source}\nLink: ${item.link}\n`
                ).join('\n')}`
            });

            await message.reply(response);

        } catch (error) {
            console.error(`Error fetching ${categoryName}:`, error);
            await message.reply(`התרחשה שגיאה בהבאת ${categoryName}. נסה שוב מאוחר יותר.`);
        }
    }

    async handleCategories(message) {
        if (!this.config.isNewsBot) {
            await message.reply('פקודה זו זמינה רק דרך בוט החדשות');
            return;
        }

        const categories = [
            '**📰 קטגוריות חדשות זמינות:**',
            '🔒 `!news` - סייבר כללי',
            '☁️ `!cloudsec` - אבטחת ענן',
            '🤖 `!aisec` - אבטחת AI',
            '🦠 `!malware` - מלוור וחקר איומים',
            '🔓 `!vulns` - פרצות אבטחה',
            '🔍 `!incidents` - תגובה לאירועים',
            '📋 `!compliance` - תקינה ורגולציה'
        ].join('\n');

        await message.reply(categories);
    }

    async handleFeedStatus(message) {
        if (!this.config.isNewsBot) {
            await message.reply('פקודה זו זמינה רק דרך בוט החדשות');
            return;
        }

        try {
            await message.reply('בודק מצב ה-RSS feeds... 🔍');
            const healthCheck = await this.newsService.healthCheck();

            let statusMessage = `**📊 מצב RSS Feeds:**\n🔄 **סטטוס כללי:** ${healthCheck.status}\n\n`;

            const workingFeeds = [];
            const failedFeeds = [];

            Object.entries(healthCheck.feeds).forEach(([name, status]) => {
                if (status.status === 'ok') {
                    workingFeeds.push(`✅ ${name} (${status.itemCount} פריטים)`);
                } else {
                    failedFeeds.push(`❌ ${name}: ${status.error}`);
                }
            });

            if (workingFeeds.length > 0) {
                statusMessage += `**עובדים תקין:**\n${workingFeeds.join('\n')}\n\n`;
            }

            if (failedFeeds.length > 0) {
                statusMessage += `**בעייתיים:**\n${failedFeeds.join('\n')}`;
            }

            await message.reply(statusMessage);

        } catch (error) {
            await message.reply('שגיאה בבדיקת מצב ה-feeds');
        }
    }

    async handleTestFeed(message, args) {
        if (args.length < 1) {
            await message.reply('שימוש: `!testfeed <url> [name]`');
            return;
        }

        const url = args[0];
        const name = args.slice(1).join(' ') || 'Test Feed';

        await message.reply('🧪 בודק RSS feed...');

        try {
            const result = await this.newsService.testRSSFeed(url, name);

            if (result.success) {
                const response = `✅ **RSS Feed תקין!**
📰 **כותרת:** ${result.title}
📊 **מספר פריטים:** ${result.itemCount}
⏱️ **זמן תגובה:** ${result.responseTime}
📅 **פריט אחרון:** ${result.lastItemDate ? this.formatDate(new Date(result.lastItemDate)) : 'לא זמין'}
🌐 **שפה:** ${result.language}

**פריטים לדוגמה:**
${result.sampleItems.map(item => `• ${item.title}`).join('\n')}`;

                await message.reply(response);
            } else {
                await message.reply(`❌ בדיקת RSS נכשלה: ${result.error}`);
            }
        } catch (error) {
            await message.reply('❌ שגיאה בבדיקת ה-RSS');
        }
    }

    async handleFeedStats(message) {
        if (!this.config.isNewsBot) {
            await message.reply('פקודה זו זמינה רק דרך בוט החדשות');
            return;
        }

        const stats = this.newsService.getStats();
        const cacheAgeMinutes = stats.cacheAge ? Math.floor(stats.cacheAge / 60000) : 0;

        const response = `📊 **סטטיסטיקות RSS:**
🔄 **בקשות כולל:** ${stats.totalRequests}
✅ **מוצלחות:** ${stats.successfulRequests}  
❌ **כשלות:** ${stats.failedRequests}
🗑️ **כפילויות מסוננות:** ${stats.duplicatesFiltered}
💾 **פריטים בזיכרון:** ${stats.cacheSize}
📡 **מספר feeds:** ${stats.feedsConfigured}
⏰ **גיל cache:** ${cacheAgeMinutes} דקות`;

        await message.reply(response);
    }

    // Existing command handlers (unchanged)
    async handleDebug(message) {
        const userId = message.author.id;
        const currentDebugState = this.conversationMemory.get(`${userId}_debug`) || false;
        this.conversationMemory.set(`${userId}_debug`, !currentDebugState);
        await message.reply(`מצב debug ${!currentDebugState ? 'מופעל ✅' : 'מבוטל ❌'}`);
    }

    async handleMemory(message) {
        const userId = message.author.id;
        const userMemory = this.conversationMemory.get(userId) || [];
        const memoryString = userMemory.map((m, i) =>
            `${i + 1}. ${m.role}: ${m.content.substring(0, 50)}...`
        ).join('\n');
        await message.reply(`זיכרון השיחה שלנו:\n${memoryString || 'אין היסטוריית שיחה.'}`);
    }

    async handleModels(message) {
        const models = this.aiService.getAvailableModels();
        await message.reply(`מודלים זמינים:\n${models.join('\n')}`);
    }

    async handleSetModel(message, args) {
        const requestedModel = args[0];
        const userId = message.author.id;

        if (!requestedModel) {
            await message.reply('אנא ציין את שם המודל. השתמש ב-!models כדי לראות אפשרויות.');
            return;
        }

        if (this.aiService.getAvailableModels().includes(requestedModel)) {
            this.conversationMemory.set(userId, []);
            this.conversationMemory.set(`${userId}_model`, requestedModel);
            await message.reply(`עברתי למודל ${requestedModel}! היסטוריית השיחה נמחקה.`);
        } else {
            await message.reply('מודל לא נמצא. השתמש ב-!models כדי לראות את האפשרויות הזמינות.');
        }
    }

    // Legacy handlers
    async handlePersonas(message) {
        if (!this.bot.personaManager) {
            await message.reply('מערכת הפרסונות לא זמינה כרגע.');
            return;
        }
        const personas = this.bot.personaManager.listPersonas();
        await message.reply(`הפרסונות הזמינות:\n${personas.join('\n')}`);
    }

    async handleSetPersona(message, args) {
        const requestedPersona = args[0];
        const userId = message.author.id;

        if (!requestedPersona) {
            await message.reply('אנא ציין את שם הפרסונה. השתמש ב-!personas כדי לראות אפשרויות.');
            return;
        }

        if (!this.bot.personaManager) {
            await message.reply('מערכת הפרסונות לא זמינה כרגע.');
            return;
        }

        const persona = this.bot.personaManager.getPersona(requestedPersona);
        if (persona) {
            this.conversationMemory.set(`${userId}_persona`, requestedPersona);
            await message.reply(`עברתי למצב ${persona.name}!`);
        } else {
            await message.reply('לא מצאתי את הפרסונה הזו. השתמש ב-!personas כדי לראות את האפשרויות.');
        }
    }

    async handleHackTip(message) {
        if (!this.bot.personaManager) {
            await message.reply('מערכת הטיפים לא זמינה כרגע.');
            return;
        }
        const currentPersona = this.bot.personaManager.getPersona('hacking');
        const tip = await currentPersona.generateHackingTip();
        await message.reply(tip);
    }

    async handleUnknownCommand(message, commandName) {
        const suggestion = this.findSimilarCommand(commandName);
        let response = `לא מכיר את הפקודה \`!${commandName}\`.`;

        if (suggestion) {
            response += ` האם התכוונת ל-\`!${suggestion}\`?`;
        }

        response += ' השתמש ב-\`!help\` לרשימת פקודות זמינות.';
        await message.reply(response);
    }

    // Helper methods
    findSimilarCommand(commandName) {
        const commands = Array.from(this.commands.keys());
        const similar = commands.find(cmd =>
            cmd.includes(commandName) ||
            commandName.includes(cmd) ||
            this.levenshteinDistance(cmd, commandName) <= 2
        );
        return similar;
    }

    levenshteinDistance(str1, str2) {
        const matrix = [];
        for (let i = 0; i <= str2.length; i++) {
            matrix[i] = [i];
        }
        for (let j = 0; j <= str1.length; j++) {
            matrix[0][j] = j;
        }
        for (let i = 1; i <= str2.length; i++) {
            for (let j = 1; j <= str1.length; j++) {
                if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
                    matrix[i][j] = matrix[i - 1][j - 1];
                } else {
                    matrix[i][j] = Math.min(
                        matrix[i - 1][j - 1] + 1,
                        matrix[i][j - 1] + 1,
                        matrix[i - 1][j] + 1
                    );
                }
            }
        }
        return matrix[str2.length][str1.length];
    }

    formatDate(date) {
        const now = new Date();
        const diffMs = now - date;
        const diffHours = Math.floor(diffMs / (1000 * 60 * 60));

        if (diffHours < 1) {
            const diffMinutes = Math.floor(diffMs / (1000 * 60));
            return `לפני ${diffMinutes} דקות`;
        } else if (diffHours < 24) {
            return `לפני ${diffHours} שעות`;
        } else {
            const diffDays = Math.floor(diffHours / 24);
            return `לפני ${diffDays} ימים`;
        }
    }

    addToMemory(userId, messageObj) {
        let userMemory = this.conversationMemory.get(userId) || [];
        userMemory.push(messageObj);

        if (userMemory.length > this.MEMORY_LIMIT) {
            userMemory = userMemory.slice(-this.MEMORY_LIMIT);
        }

        this.conversationMemory.set(userId, userMemory);
    }
}

module.exports = CommandHandler;