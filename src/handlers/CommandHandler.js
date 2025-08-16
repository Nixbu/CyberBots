// src/handlers/CommandHandler.js
const ContentService = require('../services/ContentService');

class CommandHandler {
    constructor(bot) {
        this.bot = bot;
        this.config = bot.config;
        this.aiService = bot.aiService;
        this.newsService = bot.newsService;
        this.conversationMemory = bot.conversationMemory;
        this.MEMORY_LIMIT = bot.MEMORY_LIMIT;

        // Command definitions
        this.commands = new Map([
            ['help', this.handleHelp.bind(this)],
            ['debug', this.handleDebug.bind(this)],
            ['memory', this.handleMemory.bind(this)],
            ['models', this.handleModels.bind(this)],
            ['setmodel', this.handleSetModel.bind(this)],
            ['news', this.handleNews.bind(this)],
            ['vuln', this.handleVulnerabilities.bind(this)],
            ['personas', this.handlePersonas.bind(this)],
            ['setpersona', this.handleSetPersona.bind(this)],
            ['hacktip', this.handleHackTip.bind(this)],
            ['testfeed', this.handleTestFeed.bind(this)],
            ['feedstats', this.handleFeedStats.bind(this)]
        ]);
    }
    async handleTestFeed(message) {
        const args = message.content.split(' ');
        if (args.length < 2) {
            await message.reply('שימוש: `!testfeed <url> [name]`');
            return;
        }

        const url = args[1];
        const name = args.slice(2).join(' ') || 'Test Feed';

        await message.reply('🧪 בודק RSS feed...');

        try {
            const result = await this.newsService.testRSSFeed(url, name);

            if (result.success) {
                const response = `✅ **RSS Feed תקין!**
📰 **כותרת:** ${result.title}
📊 **מספר פריטים:** ${result.itemCount}
⏱️ **זמן תגובה:** ${result.responseTime}
📅 **פריט אחרון:** ${result.lastItemDate}
🌐 **שפה:** ${result.language}

**פריטים לדוגמא:**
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
        const response = `📊 **סטטיסטיקות RSS:**
🔄 **בקשות כולל:** ${stats.totalRequests}
✅ **מוצלחות:** ${stats.successfulRequests}  
❌ **כשלות:** ${stats.failedRequests}
🗑️ **כפילויות מסוננות:** ${stats.duplicatesFiltered}
💾 **פריטים בזיכרון:** ${stats.cacheSize}
📡 **מספר feeds:** ${stats.feedsConfigured}`;

        await message.reply(response);
    }

    async handleCommand(message) {
        const commandName = message.content.substring(1).toLowerCase().split(' ')[0];
        const command = this.commands.get(commandName);

        if (!command) {
            await this.handleUnknownCommand(message, commandName);
            return;
        }

        try {
            await command(message);
        } catch (error) {
            console.error(`Error executing command ${commandName}:`, error);
            await message.reply('התרחשה שגיאה בביצוע הפקודה. נסה שוב.');
        }
    }

    async handleHelp(message) {
        const commonCommands = [
            '`!help` - הצגת רשימת הפקודות',
            '`!debug` - הפעלת/כיבוי מצב דיבאג',
            '`!memory` - הצגת היסטוריית השיחה',
            '`!models` - הצגת מודלים זמינים',
            '`!setmodel <model>` - בחירת מודל AI'
        ];

        const specificCommands = this.config.isNewsBot ? [
            '`!news` - קבלת חדשות סייבר עדכניות',
            '`!vuln` - קבלת עדכוני פרצות אבטחה'
        ] : [];

        const commands = [
            '**📋 פקודות:**',
            ...commonCommands,
            ...(specificCommands.length ? ['\n**🔔 פקודות מיוחדות:**', ...specificCommands] : [])
        ].join('\n');

        await message.reply(commands);
    }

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

    async handleSetModel(message) {
        const requestedModel = message.content.split(' ')[1];
        const userId = message.author.id;

        if (!requestedModel) {
            await message.reply('אנא ציין את שם המודל. השתמש ב-!models כדי לראות אפשרויות.');
            return;
        }

        if (this.aiService.getAvailableModels().includes(requestedModel)) {
            // Clear conversation history
            this.conversationMemory.set(userId, []);
            // Set new model
            this.conversationMemory.set(`${userId}_model`, requestedModel);
            await message.reply(`עברתי למודל ${requestedModel}! היסטוריית השיחה נמחקה.`);
        } else {
            await message.reply('מודל לא נמצא. השתמש ב-!models כדי לראות את האפשרויות הזמינות.');
        }
    }

    async handleNews(message) {
        if (!this.config.isNewsBot) {
            await message.reply('פקודה זו זמינה רק דרך בוט החדשות Luna');
            return;
        }

        try {
            await message.reply('מחפש חדשות סייבר...');
            const news = await this.newsService.fetchNews();
            const newsText = news.map(item =>
                `📰 **${item.title}**\n🔗 ${item.link}\n`
            ).slice(0, 5).join('\n');

            // Add news to conversation memory
            this.addToMemory(message.author.id, {
                role: "system",
                content: `Recent Cyber News:\n${news.slice(0, 5).map(item =>
                    `Title: ${item.title}\nLink: ${item.link}\n`
                ).join('\n')}`
            });

            await message.reply(newsText || 'אין חדשות זמינות כרגע.');
        } catch (error) {
            console.error('Error fetching news:', error);
            await message.reply('התרחשה שגיאה בהבאת החדשות. נסה שוב מאוחר יותר.');
        }
    }

    async handleVulnerabilities(message) {
        if (!this.config.isNewsBot) {
            await message.reply('פקודה זו זמינה רק דרך בוט החדשות Luna');
            return;
        }

        try {
            await message.reply('מחפש פרצות אבטחה...');
            const vulnNews = this.newsService.getVulnerabilityNews();
            const vulnText = vulnNews.map(item =>
                `⚠️ **${item.title}**\n💡 ${item.description?.substring(0, 100)}...\n🔗 ${item.link}\n`
            ).slice(0, 3).join('\n');

            // Add vulnerabilities to conversation memory
            this.addToMemory(message.author.id, {
                role: "system",
                content: `Recent Vulnerabilities:\n${vulnNews.slice(0, 3).map(item =>
                    `Title: ${item.title}\nDescription: ${item.description?.substring(0, 100)}\nLink: ${item.link}\n`
                ).join('\n')}`
            });

            await message.reply(vulnText || 'אין פרצות אבטחה חדשות כרגע.');
        } catch (error) {
            console.error('Error fetching vulnerabilities:', error);
            await message.reply('התרחשה שגיאה בהבאת פרצות האבטחה. נסה שוב מאוחר יותר.');
        }
    }

    async handlePersonas(message) {
        // This would need PersonaManager implementation
        if (!this.bot.personaManager) {
            await message.reply('מערכת הפרסונות לא זמינה כרגע.');
            return;
        }

        const personas = this.bot.personaManager.listPersonas();
        await message.reply(`הפרסונות הזמינות:\n${personas.join('\n')}`);
    }

    async handleSetPersona(message) {
        const requestedPersona = message.content.split(' ')[1];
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
        await message.reply(`לא מכיר את הפקודה \`!${commandName}\`. השתמש ב-\`!help\` לרשימת פקודות זמינות.`);
    }

    // Helper method to add to conversation memory
    addToMemory(userId, messageObj) {
        let userMemory = this.conversationMemory.get(userId) || [];
        userMemory.push(messageObj);

        if (userMemory.length > this.MEMORY_LIMIT) {
            userMemory = userMemory.slice(-this.MEMORY_LIMIT);
        }

        this.conversationMemory.set(userId, userMemory);
    }

    // Method to check if command is news-specific
    isNewsCommand(commandName) {
        return ['news', 'vuln'].includes(commandName);
    }

    // Method to validate command permissions
    hasPermissionForCommand(commandName, message) {
        if (this.isNewsCommand(commandName) && !this.config.isNewsBot) {
            return false;
        }
        return true;
    }
}

module.exports = CommandHandler;