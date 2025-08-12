// index.js
require('dotenv').config();
const { Client } = require('discord.js');
const AIService = require('./src/services/AIService');
const NewsService = require('./src/services/NewsService');
const ContentService = require('./src/services/ContentService');
const { bots } = require('./src/config/bots');

class DiscordBot {
    constructor(config) {
        this.config = config;
        this.client = new Client({ intents: config.intents });
        this.aiService = new AIService();
        this.conversationMemory = new Map();
        this.MEMORY_LIMIT = 10;

        if (config.isNewsBot) {
            this.newsService = new NewsService();
        }

        this.client.on('ready', this.handleReady.bind(this));
        this.client.on('messageCreate', this.handleMessage.bind(this));
    }

    async handleReady() {
        console.log(`${this.config.name} logged in as ${this.client.user.tag}`);

        if (this.config.isNewsBot) {
            const guild = this.client.guilds.cache.first();
            if (guild) {
                const channel = guild.channels.cache.find(ch => ch.type === 0);
                if (channel) {
                    console.log(`Found news channel: ${channel.name}`);
                    this.newsService.scheduleNewsFetch(channel);
                }
            }
        }
    }

    async handleMessage(message) {
        if (message.author.id === this.client.user.id) return;

        const mentionedBots = message.mentions.users.filter(user =>
            bots.some(bot => bot.name.toLowerCase() === user.username.toLowerCase())
        );

        const isDirectedToMe = mentionedBots.has(this.client.user.id) ||
            (message.reference?.messageId &&
                await message.channel.messages.fetch(message.reference.messageId)
                    .then(msg => msg.author.id === this.client.user.id)
                    .catch(() => false));

        // Only respond if mentioned or quoted
        if (message.author.bot && !isDirectedToMe) return;
        if (!message.author.bot && mentionedBots.size && !isDirectedToMe) return;

        // Check if message contains URL
        const urlPattern = /(https?:\/\/[^\s]+)/g;
        const urls = message.content.match(urlPattern);

        if (urls) {
            // Remove the site restriction - analyze any URL
            await this.handleNewsArticleRequest(message, urls[0]);
            return;
        }

        // Continue with regular message handling
        if (message.content.startsWith('!')) {
            await this.handleCommand(message);
            return;
        }

        await this.handleChat(message);
    }

    async handleChat(message) {
        let userMemory = this.conversationMemory.get(message.author.id) || [];

        try {
            // Check if request requires detailed response
            const needsDetailedResponse = this.config.personality.promptStyle.detailedTriggers
                .some(trigger => message.content.toLowerCase().includes(trigger));

            const responseLength = needsDetailedResponse ?
                "detailed" : this.config.personality.promptStyle.defaultLength;

            // Add length preference to system prompt
            const systemPrompt = this.getSystemPrompt(responseLength);

            const messages = [
                { role: "system", content: systemPrompt },
                ...userMemory,
                { role: "user", content: message.content }
            ];

            const userModel = this.conversationMemory.get(`${message.author.id}_model`) || 'groq';
            const modelName = this.aiService.getModelName(userModel);
            const choice = await this.aiService.generateResponse(userModel, messages);
            if (!choice) {
                throw new Error('No response from AI service');
            }

            // Update conversation memory
            userMemory.push({ role: "user", content: message.content });
            userMemory.push({ role: "assistant", content: choice });

            if (userMemory.length > this.MEMORY_LIMIT) {
                userMemory = userMemory.slice(-this.MEMORY_LIMIT);
            }

            this.conversationMemory.set(message.author.id, userMemory);

            // Handle long responses
            const isDebugMode = this.conversationMemory.get(`${message.author.id}_debug`) || false;
            const responsePrefix = isDebugMode ? `[${modelName}]\n` : '';

            if (choice.includes("*(המשך בהודעה הבאה...)*")) {
                // Send first part
                await message.reply(responsePrefix + choice);

                // Get and send remaining parts
                const fullResponse = await this.aiService.generateResponse(userModel, messages, true);
                const chunks = this.aiService.splitResponse(fullResponse);

                // Send remaining chunks
                for (let i = 1; i < chunks.length; i++) {
                    await message.reply(responsePrefix + chunks[i]);
                }
            } else {
                // Send single response
                await message.reply(responsePrefix + choice);
            }

        } catch (error) {
            console.error('Error in chat handling:', error);
            await message.reply('התרחשה שגיאה בעיבוד ההודעה. נסה שוב.');
        }
    }

    async handleCommand(message) {
        if (message.content.toLowerCase() === '!help') {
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
            return;
        }

        // News commands - only available for news bot
        if ((message.content.toLowerCase() === '!news' ||
            message.content.toLowerCase() === '!vuln') &&
            !this.config.isNewsBot) {
            await message.reply('פקודה זו זמינה רק דרך בוט החדשות CyberBot2');
            return;
        }

        // Debug mode command
        if (message.content.toLowerCase() === '!debug') {
            const currentDebugState = this.conversationMemory.get(`${message.author.id}_debug`) || false;
            this.conversationMemory.set(`${message.author.id}_debug`, !currentDebugState);
            await message.reply(`מצב debug ${!currentDebugState ? 'מופעל ✅' : 'מבוטל ❌'}`);
            return;
        }

        // Add news commands
        if (message.content.toLowerCase() === '!news') {
            try {
                await message.reply('מחפש חדשות סייבר...');
                const news = await this.newsService.fetchNews();
                const newsText = news.map(item =>
                    `📰 **${item.title}**\n🔗 ${item.link}\n`
                ).slice(0, 5).join('\n');

                // Add news to conversation memory
                let userMemory = this.conversationMemory.get(message.author.id) || [];
                userMemory.push({
                    role: "system",
                    content: `Recent Cyber News:\n${news.slice(0, 5).map(item =>
                        `Title: ${item.title}\nLink: ${item.link}\n`
                    ).join('\n')}`
                });

                // Keep memory within limit
                if (userMemory.length > this.MEMORY_LIMIT) {
                    userMemory = userMemory.slice(-this.MEMORY_LIMIT);
                }
                this.conversationMemory.set(message.author.id, userMemory);

                await message.reply(newsText || 'אין חדשות זמינות כרגע.');
            } catch (error) {
                console.error('Error fetching news:', error);
                await message.reply('התרחשה שגיאה בהבאת החדשות. נסה שוב מאוחר יותר.');
            }
            return;
        }

        if (message.content.toLowerCase() === '!hacktip') {
            const currentPersona = this.personaManager.getPersona('hacking');
            const tip = await currentPersona.generateHackingTip();
            await message.reply(tip);
            return;
        }

        if (message.content.toLowerCase() === '!vuln') {
            try {
                await message.reply('מחפש פרצות אבטחה...');
                const vulnNews = this.newsService.getVulnerabilityNews();
                const vulnText = vulnNews.map(item =>
                    `⚠️ **${item.title}**\n💡 ${item.description?.substring(0, 100)}...\n🔗 ${item.link}\n`
                ).slice(0, 3).join('\n');

                // Add vulnerabilities to conversation memory
                let userMemory = this.conversationMemory.get(message.author.id) || [];
                userMemory.push({
                    role: "system",
                    content: `Recent Vulnerabilities:\n${vulnNews.slice(0, 3).map(item =>
                        `Title: ${item.title}\nDescription: ${item.description?.substring(0, 100)}\nLink: ${item.link}\n`
                    ).join('\n')}`
                });

                // Keep memory within limit
                if (userMemory.length > this.MEMORY_LIMIT) {
                    userMemory = userMemory.slice(-this.MEMORY_LIMIT);
                }
                this.conversationMemory.set(message.author.id, userMemory);

                await message.reply(vulnText || 'אין פרצות אבטחה חדשות כרגע.');
            } catch (error) {
                console.error('Error fetching vulnerabilities:', error);
                await message.reply('התרחשה שגיאה בהבאת פרצות האבטחה. נסה שוב מאוחר יותר.');
            }
            return;
        }

        // Handle persona commands
        if (message.content.toLowerCase() === '!personas') {
            const personas = this.personaManager.listPersonas();
            await message.reply(`הפרסונות הזמינות:\n${personas.join('\n')}`);
            return;
        }

        if (message.content.toLowerCase().startsWith('!setpersona ')) {
            const requestedPersona = message.content.split(' ')[1];
            const persona = this.personaManager.getPersona(requestedPersona);
            if (persona) {
                this.conversationMemory.set(`${message.author.id}_persona`, requestedPersona);
                await message.reply(`עברתי למצב ${persona.name}!`);
            } else {
                await message.reply('לא מצאתי את הפרסונה הזו. השתמש ב-!personas כדי לראות את האפשרויות.');
            }
            return;
        }

        // Handle memory command
        if (message.content.toLowerCase() === '!memory') {
            const userMemory = this.conversationMemory.get(message.author.id) || [];
            const memoryString = userMemory.map((m, i) =>
                `${i + 1}. ${m.role}: ${m.content.substring(0, 50)}...`
            ).join('\n');
            await message.reply(`זיכרון השיחה שלנו:\n${memoryString || 'אין היסטוריית שיחה.'}`);
            return;
        }

        // Add model selection commands
        if (message.content.toLowerCase() === '!models') {
            const models = this.aiService.getAvailableModels();
            await message.reply(`מודלים זמינים:\n${models.join('\n')}`);
            return;
        }

        if (message.content.toLowerCase().startsWith('!setmodel ')) {
            const requestedModel = message.content.split(' ')[1];
            if (this.aiService.getAvailableModels().includes(requestedModel)) {
                // Clear conversation history
                this.conversationMemory.set(message.author.id, []);
                // Set new model
                this.conversationMemory.set(`${message.author.id}_model`, requestedModel);
                await message.reply(`עברתי למודל ${requestedModel}! היסטוריית השיחה נמחקה.`);
            } else {
                await message.reply('מודל לא נמצא. השתמש ב-!models כדי לראות את האפשרויות הזמינות.');
            }
            return;
        }

        // Get user's conversation history and selected persona
        let userMemory = this.conversationMemory.get(message.author.id) || [];
        const userPersonaType = this.conversationMemory.get(`${message.author.id}_persona`) || 'hacking';
        const currentPersona = this.personaManager.getPersona(userPersonaType);

        try {
            // Prepare messages array with memory
            const messages = [
                { role: "system", content: currentPersona.getSystemPrompt() },
                ...userMemory,
                { role: "user", content: message.content }
            ];

            // Get user's selected model or default to groq
            const userModel = this.conversationMemory.get(`${message.author.id}_model`) || 'groq';
            const modelName = this.aiService.getModelName(userModel);

            // Use AIService instead of direct axios call
            const choice = await this.aiService.generateResponse(userModel, messages);
            if (!choice) {
                throw new Error('No response from AI service');
            }

            // Update conversation memory
            userMemory.push({ role: "user", content: message.content });
            userMemory.push({ role: "assistant", content: choice });

            if (userMemory.length > this.MEMORY_LIMIT) {
                userMemory = userMemory.slice(-this.MEMORY_LIMIT);
            }

            this.conversationMemory.set(message.author.id, userMemory);

            // Add model name to response only in debug mode
            const isDebugMode = this.conversationMemory.get(`${message.author.id}_debug`) || false;
            const response = isDebugMode ? `[${modelName}]\n${choice}` : choice;
            await message.reply(response);

        } catch (err) {
            console.error('AI Service error:', err);
            await message.reply('התרחשה שגיאה בשיחה עם הבוט. נסה שוב.');
        }
    }

    getSystemPrompt(responseLength = 'concise') {
        const { personality } = this.config;
        return `
You are "${personality.name}", a ${this.config.gender === 'female' ? 'female' : 'male'} cybersecurity expert specializing in ${personality.expertise}.
Key traits: ${personality.traits.join(', ')}

Response Style:
- Length: ${responseLength}
- Technical Level: ${personality.promptStyle.technicalLevel}
- Include Code Examples: ${personality.promptStyle.codeExamples ? 'Yes' : 'No'}
- Format: ${personality.promptStyle.format}

Response Length Guidelines:
- For concise responses: Keep it under 200 words, focus on key points
- For detailed responses: Provide comprehensive explanations with examples

Always write in fluent Hebrew, maintaining a professional yet engaging tone.
Remember: You are ${personality.name}, focus on ${personality.expertise}.
Use appropriate gender forms in Hebrew based on being ${this.config.gender === 'female' ? 'female' : 'male'}.
`;
    }

    // Add new method for handling article requests
    async handleNewsArticleRequest(message, url) {
        try {
            await message.reply('מנתח את הכתבה... 🔍');
            console.log(`Starting article analysis for URL: ${url}`);

            const contentService = new ContentService();
            const article = await contentService.fetchArticleContent(url);

            if (!article.content || article.content.length < 100) {
                console.log(`Article content too short: ${article.content?.length || 0} chars`);
                throw new Error('Article content too short or empty');
            }

            console.log(`Successfully fetched article: "${article.title}" (${article.content.length} chars)`);

            const messages = [
                {
                    role: "system",
                    content: `As ${this.config.name}, analyze this cyber security article and provide insights in Hebrew:
Title: ${article.title}
Content: ${article.content}
Source: ${article.source}
URL: ${article.url}

Provide the following in your analysis:
1. Main points and key findings
2. Potential impact on cyber security
3. Recommendations if applicable
4. Your professional opinion

Keep it concise unless asked for more details.`
                },
                {
                    role: "user",
                    content: "תוכל/י לנתח את הכתבה הזו ולתת לי את הנקודות העיקריות?"
                }
            ];

            const response = await this.aiService.generateResponse(
                this.conversationMemory.get(`${message.author.id}_model`) || 'groq',
                messages
            );

            await message.reply(response);

        } catch (error) {
            console.error('Error analyzing article:', error);
            let errorMessage = 'סליחה, לא הצלחתי לנתח את הכתבה. ';

            if (error.message.includes('too short')) {
                errorMessage = 'לא הצלחתי למצוא את תוכן הכתבה באופן תקין. אנא נסה שוב או העתק את התוכן ישירות.';
            } else if (error.message.includes('ECONNREFUSED') || error.message.includes('403')) {
                errorMessage = 'האתר חוסם גישה כרגע. אנא העתק את תוכן הכתבה ישירות.';
            } else {
                errorMessage += 'אנא נסה שוב מאוחר יותר או העתק את תוכן הכתבה ישירות.';
            }

            await message.reply(errorMessage);
        }
    }

    async start() {
        try {
            await this.client.login(this.config.token);
            return this;
        } catch (error) {
            console.error(`Failed to start bot ${this.config.name}:`, error);
            throw error;
        }
    }
}

module.exports = DiscordBot;

// If this is the main file being run
if (require.main === module) {
    async function startBots() {
        try {
            const botInstances = bots.map(config => new DiscordBot(config));
            await Promise.all(botInstances.map((bot) => bot.start())); // Fixed syntax with proper parentheses
            console.log('All bots started successfully!');
        } catch (error) {
            console.error('Error starting bots:', error);
        }
    }

    startBots();
}
