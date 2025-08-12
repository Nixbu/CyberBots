// index.js
require('dotenv').config();
const { Client, GatewayIntentBits } = require('discord.js');
const axios = require('axios');
const PersonaManager = require('./personas/PersonaManager');
const NewsService = require('./services/NewsService');
const AIService = require('./services/AIService');

// Environment variables
const {
    DISCORD_BOT_TOKEN,
    GROQ_API_KEY,
    GROQ_API_URL,
    GROQ_MODEL
} = process.env;

// Initialize Discord client
const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent
    ]
});

// Initialize services
const personaManager = new PersonaManager();
const newsService = new NewsService();
const aiService = new AIService();
const conversationMemory = new Map();
const MEMORY_LIMIT = 10;

client.on('ready', async () => {
    console.log(`Logged in as ${client.user.tag}`);

    // Get the first text channel from the first guild
    const guild = client.guilds.cache.first();
    if (guild) {
        const channel = guild.channels.cache.find(ch => ch.type === 0); // 0 is GUILD_TEXT
        if (channel) {
            console.log(`Found news channel: ${channel.name}`);
            newsService.scheduleNewsFetch(channel);
        } else {
            console.error('No suitable text channel found for news');
        }
    } else {
        console.error('Bot is not in any guild');
    }
});

client.on('messageCreate', async (message) => {
    if (message.author.bot) return;

    // Add news commands
    if (message.content.toLowerCase() === '!news') {
        try {
            await message.reply('מחפש חדשות סייבר...');
            const news = await newsService.fetchNews();
            const newsText = news.map(item =>
                `📰 **${item.title}**\n🔗 ${item.link}\n`
            ).slice(0, 5).join('\n');

            // Add news to conversation memory
            let userMemory = conversationMemory.get(message.author.id) || [];
            userMemory.push({
                role: "system",
                content: `Recent Cyber News:\n${news.slice(0, 5).map(item =>
                    `Title: ${item.title}\nLink: ${item.link}\n`
                ).join('\n')}`
            });

            // Keep memory within limit
            if (userMemory.length > MEMORY_LIMIT) {
                userMemory = userMemory.slice(-MEMORY_LIMIT);
            }
            conversationMemory.set(message.author.id, userMemory);

            await message.reply(newsText || 'אין חדשות זמינות כרגע.');
        } catch (error) {
            console.error('Error fetching news:', error);
            await message.reply('התרחשה שגיאה בהבאת החדשות. נסה שוב מאוחר יותר.');
        }
        return;
    }

    if (message.content.toLowerCase() === '!hacktip') {
        const currentPersona = personaManager.getPersona('hacking');
        const tip = await currentPersona.generateHackingTip();
        await message.reply(tip);
        return;
    }

    if (message.content.toLowerCase() === '!vuln') {
        try {
            await message.reply('מחפש פרצות אבטחה...');
            const vulnNews = newsService.getVulnerabilityNews();
            const vulnText = vulnNews.map(item =>
                `⚠️ **${item.title}**\n💡 ${item.description?.substring(0, 100)}...\n🔗 ${item.link}\n`
            ).slice(0, 3).join('\n');

            // Add vulnerabilities to conversation memory
            let userMemory = conversationMemory.get(message.author.id) || [];
            userMemory.push({
                role: "system",
                content: `Recent Vulnerabilities:\n${vulnNews.slice(0, 3).map(item =>
                    `Title: ${item.title}\nDescription: ${item.description?.substring(0, 100)}\nLink: ${item.link}\n`
                ).join('\n')}`
            });

            // Keep memory within limit
            if (userMemory.length > MEMORY_LIMIT) {
                userMemory = userMemory.slice(-MEMORY_LIMIT);
            }
            conversationMemory.set(message.author.id, userMemory);

            await message.reply(vulnText || 'אין פרצות אבטחה חדשות כרגע.');
        } catch (error) {
            console.error('Error fetching vulnerabilities:', error);
            await message.reply('התרחשה שגיאה בהבאת פרצות האבטחה. נסה שוב מאוחר יותר.');
        }
        return;
    }

    // Handle persona commands
    if (message.content.toLowerCase() === '!personas') {
        const personas = personaManager.listPersonas();
        await message.reply(`הפרסונות הזמינות:\n${personas.join('\n')}`);
        return;
    }

    if (message.content.toLowerCase().startsWith('!setpersona ')) {
        const requestedPersona = message.content.split(' ')[1];
        const persona = personaManager.getPersona(requestedPersona);
        if (persona) {
            conversationMemory.set(`${message.author.id}_persona`, requestedPersona);
            await message.reply(`עברתי למצב ${persona.name}!`);
        } else {
            await message.reply('לא מצאתי את הפרסונה הזו. השתמש ב-!personas כדי לראות את האפשרויות.');
        }
        return;
    }

    // Handle memory command
    if (message.content.toLowerCase() === '!memory') {
        const userMemory = conversationMemory.get(message.author.id) || [];
        const memoryString = userMemory.map((m, i) =>
            `${i + 1}. ${m.role}: ${m.content.substring(0, 50)}...`
        ).join('\n');
        await message.reply(`זיכרון השיחה שלנו:\n${memoryString || 'אין היסטוריית שיחה.'}`);
        return;
    }

    // Add model selection commands
    if (message.content.toLowerCase() === '!models') {
        const models = aiService.getAvailableModels();
        await message.reply(`מודלים זמינים:\n${models.join('\n')}`);
        return;
    }

    if (message.content.toLowerCase().startsWith('!setmodel ')) {
        const requestedModel = message.content.split(' ')[1];
        if (aiService.getAvailableModels().includes(requestedModel)) {
            // Clear conversation history
            conversationMemory.set(message.author.id, []);
            // Set new model
            conversationMemory.set(`${message.author.id}_model`, requestedModel);
            await message.reply(`עברתי למודל ${requestedModel}! היסטוריית השיחה נמחקה.`);
        } else {
            await message.reply('מודל לא נמצא. השתמש ב-!models כדי לראות את האפשרויות הזמינות.');
        }
        return;
    }

    // Get user's conversation history and selected persona
    let userMemory = conversationMemory.get(message.author.id) || [];
    const userPersonaType = conversationMemory.get(`${message.author.id}_persona`) || 'hacking';
    const currentPersona = personaManager.getPersona(userPersonaType);

    try {
        // Prepare messages array with memory
        const messages = [
            { role: "system", content: currentPersona.getSystemPrompt() },
            ...userMemory,
            { role: "user", content: message.content }
        ];

        // Get user's selected model or default to groq
        const userModel = conversationMemory.get(`${message.author.id}_model`) || 'groq';
        const modelName = aiService.getModelName(userModel);

        // Use AIService instead of direct axios call
        const choice = await aiService.generateResponse(userModel, messages);
        if (!choice) {
            throw new Error('No response from AI service');
        }

        // Update conversation memory
        userMemory.push({ role: "user", content: message.content });
        userMemory.push({ role: "assistant", content: choice });

        if (userMemory.length > MEMORY_LIMIT) {
            userMemory = userMemory.slice(-MEMORY_LIMIT);
        }

        conversationMemory.set(message.author.id, userMemory);

        // Add model name to response only in debug mode
        const isDebugMode = conversationMemory.get(`${message.author.id}_debug`) || false;
        const response = isDebugMode ? `[${modelName}]\n${choice}` : choice;
        await message.reply(response);

    } catch (err) {
        console.error('AI Service error:', err);
        await message.reply('התרחשה שגיאה בשיחה עם הבוט. נסה שוב.');
    }
});

// Add debug mode tracking to memory
client.on('messageCreate', async (message) => {
    if (message.author.bot) return;

    // Add debug mode command
    if (message.content.toLowerCase() === '!debug') {
        const currentDebugState = conversationMemory.get(`${message.author.id}_debug`) || false;
        conversationMemory.set(`${message.author.id}_debug`, !currentDebugState);
        await message.reply(`מצב debug ${!currentDebugState ? 'מופעל ✅' : 'מבוטל ❌'}`);
        return;
    }
});

client.login(DISCORD_BOT_TOKEN);
