// index.js - Updated with category support
require('dotenv').config();
const { Client } = require('discord.js');
const AIService = require('./src/services/AIService');
const NewsService = require('./src/services/NewsService');
const ContentService = require('./src/services/ContentService');
const CommandHandler = require('./src/handlers/CommandHandler');
const { bots } = require('./src/config/bots');

class DiscordBot {
    constructor(config) {
        this.config = config;
        this.client = new Client({ intents: config.intents });
        this.aiService = new AIService();
        this.conversationMemory = new Map();
        this.MEMORY_LIMIT = 10;

        // Initialize news service if needed with specified categories
        if (config.isNewsBot) {
            const categories = config.newsCategories || ['cybersecurity'];
            this.newsService = new NewsService(categories);

            // Enable debug mode if environment variable is set
            if (process.env.NEWS_DEBUG === 'true') {
                this.newsService.enableDebugMode();
            }
        }

        // Initialize command handler
        this.commandHandler = new CommandHandler(this);

        // Set up event listeners
        this.client.on('ready', this.handleReady.bind(this));
        this.client.on('messageCreate', this.handleMessage.bind(this));
        this.client.on('error', this.handleError.bind(this));
    }

    async handleReady() {
        console.log(`${this.config.name} logged in as ${this.client.user.tag}`);

        if (this.config.isNewsBot && this.newsService) {
            await this.initializeNewsBot();
        }
    }

    async handleError(error) {
        console.error(`Discord client error for ${this.config.name}:`, error);
    }

    async initializeNewsBot() {
        const guild = this.client.guilds.cache.first();
        if (guild) {
            const channel = guild.channels.cache.find(ch => ch.type === 0);
            if (channel) {
                console.log(`Found news channel: ${channel.name}`);
                console.log(`News categories: ${this.config.newsCategories?.join(', ') || 'cybersecurity'}`);

                // Schedule news fetching
                this.newsService.scheduleNewsFetch(channel);

                // Run initial health check
                try {
                    const health = await this.newsService.healthCheck();
                    console.log('📊 News service health check:', {
                        status: health.status,
                        workingFeeds: Object.entries(health.feeds).filter(([_, status]) => status.status === 'ok').length,
                        totalFeeds: Object.keys(health.feeds).length,
                        cacheItems: health.cache.itemCount
                    });
                } catch (error) {
                    console.error('❌ News service health check failed:', error);
                }
            }
        }
    }

    async handleMessage(message) {
        // Ignore own messages
        if (message.author.id === this.client.user.id) return;

        // Check if message is directed to this bot
        const isDirectedToMe = await this.isMessageDirectedToMe(message);

        // Handle bot-to-bot interactions
        if (message.author.bot && !isDirectedToMe) return;

        // Handle mentions of other bots
        if (!message.author.bot && this.hasMentionsOfOtherBots(message) && !isDirectedToMe) return;

        // Handle URL analysis
        if (await this.handleURLInMessage(message)) return;

        // Handle commands
        if (message.content.startsWith('!')) {
            await this.commandHandler.handleCommand(message);
            return;
        }

        // Handle regular chat
        await this.handleChat(message);
    }

    async isMessageDirectedToMe(message) {
        const mentionedBots = message.mentions.users.filter(user =>
            bots.some(bot => bot.name.toLowerCase() === user.username.toLowerCase())
        );

        const isMentioned = mentionedBots.has(this.client.user.id);

        if (message.reference?.messageId) {
            try {
                const referencedMessage = await message.channel.messages.fetch(message.reference.messageId);
                return referencedMessage.author.id === this.client.user.id;
            } catch {
                return false;
            }
        }

        return isMentioned;
    }

    hasMentionsOfOtherBots(message) {
        return message.mentions.users.filter(user =>
            bots.some(bot => bot.name.toLowerCase() === user.username.toLowerCase())
        ).size > 0;
    }

    async handleURLInMessage(message) {
        const urlPattern = /(https?:\/\/[^\s]+)/g;
        const urls = message.content.match(urlPattern);

        if (urls) {
            await this.handleNewsArticleRequest(message, urls[0]);
            return true;
        }

        return false;
    }

    async handleChat(message) {
        const userId = message.author.id;
        let userMemory = this.conversationMemory.get(userId) || [];

        try {
            const responseConfig = this.determineResponseConfig(message);
            const systemPrompt = this.getSystemPrompt(responseConfig.length);

            const messages = [
                { role: "system", content: systemPrompt },
                ...userMemory,
                { role: "user", content: message.content }
            ];

            const userModel = this.conversationMemory.get(`${userId}_model`) || 'groq';
            const response = await this.aiService.generateResponse(userModel, messages);

            if (!response) {
                throw new Error('No response from AI service');
            }

            // Update memory
            this.updateConversationMemory(userId, message.content, response);

            // Send response
            await this.sendResponse(message, response, userModel);

        } catch (error) {
            console.error('Error in chat handling:', error);
            await message.reply('התרחשה שגיאה בעיבוד ההודעה. נסה שוב.');
        }
    }

    determineResponseConfig(message) {
        const needsDetailedResponse = this.config.personality.promptStyle.detailedTriggers
            .some(trigger => message.content.toLowerCase().includes(trigger));

        return {
            length: needsDetailedResponse ? "detailed" : this.config.personality.promptStyle.defaultLength
        };
    }

    updateConversationMemory(userId, userContent, aiResponse) {
        let userMemory = this.conversationMemory.get(userId) || [];

        userMemory.push(
            { role: "user", content: userContent },
            { role: "assistant", content: aiResponse }
        );

        if (userMemory.length > this.MEMORY_LIMIT) {
            userMemory = userMemory.slice(-this.MEMORY_LIMIT);
        }

        this.conversationMemory.set(userId, userMemory);
    }

    async sendResponse(message, response, userModel) {
        const userId = message.author.id;
        const isDebugMode = this.conversationMemory.get(`${userId}_debug`) || false;
        const modelName = this.aiService.getModelName(userModel);
        const responsePrefix = isDebugMode ? `[${modelName}]\n` : '';

        if (response.includes("*(המשך בהודעה הבאה...)*")) {
            await this.sendMultiPartResponse(message, response, responsePrefix, userModel);
        } else {
            await message.reply(responsePrefix + response);
        }
    }

    async sendMultiPartResponse(message, initialResponse, prefix, userModel) {
        // Send first part
        await message.reply(prefix + initialResponse);

        // Get and send remaining parts
        const fullResponse = await this.aiService.generateResponse(userModel, [], true);
        const chunks = this.aiService.splitResponse(fullResponse);

        // Send remaining chunks
        for (let i = 1; i < chunks.length; i++) {
            await message.reply(prefix + chunks[i]);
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

${this.config.isNewsBot ? `
You have access to the latest cybersecurity news across multiple categories:
- General cybersecurity news
- Cloud security updates  
- AI security developments
- Malware analysis and threat intelligence
- Vulnerability reports and CVEs
- Incident response and forensics
- Compliance and regulatory updates

Use this knowledge to provide current, relevant insights when discussing security topics.
` : ''}
`;
    }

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

            const analysisPrompt = this.createArticleAnalysisPrompt(article);
            const response = await this.aiService.generateResponse(
                this.conversationMemory.get(`${message.author.id}_model`) || 'groq',
                analysisPrompt
            );

            await message.reply(response);

        } catch (error) {
            console.error('Error analyzing article:', error);
            await this.handleArticleAnalysisError(message, error);
        }
    }

    createArticleAnalysisPrompt(article) {
        return [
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
    }

    async handleArticleAnalysisError(message, error) {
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

    async start() {
        try {
            await this.client.login(this.config.token);
            return this;
        } catch (error) {
            console.error(`Failed to start bot ${this.config.name}:`, error);
            throw error;
        }
    }

    // Graceful shutdown
    async shutdown() {
        console.log(`Shutting down ${this.config.name}...`);
        if (this.client) {
            await this.client.destroy();
        }
    }
}

module.exports = DiscordBot;

// Main execution
if (require.main === module) {
    async function startBots() {
        const botInstances = [];

        try {
            // Start bots sequentially to avoid rate limiting
            for (const config of bots) {
                console.log(`Starting ${config.name}...`);
                const bot = new DiscordBot(config);
                const instance = await bot.start();
                botInstances.push(instance);

                // Small delay between bot starts
                await new Promise(resolve => setTimeout(resolve, 2000));
            }

            console.log('✅ All bots started successfully!');

            // Handle graceful shutdown
            process.on('SIGINT', async () => {
                console.log('\n🛑 Shutting down bots...');
                await Promise.all(botInstances.map(bot => bot.shutdown()));
                process.exit(0);
            });

            process.on('SIGTERM', async () => {
                console.log('\n🛑 Shutting down bots...');
                await Promise.all(botInstances.map(bot => bot.shutdown()));
                process.exit(0);
            });

        } catch (error) {
            console.error('❌ Error starting bots:', error);
            // Attempt to shutdown any started bots
            await Promise.all(botInstances.map(bot => bot.shutdown()));
            process.exit(1);
        }
    }

    startBots();
}