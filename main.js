require('dotenv').config();
const { Worker } = require('worker_threads');
const path = require('path');
const { GatewayIntentBits } = require('discord.js');
const DiscordBot = require('./index.js');

const intents = [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
];

const bots = [
    {
        name: "Rolly",
        token: process.env.DISCORD_BOT_TOKEN,
        personality: {
            name: "Rolly",
            expertise: "ethical hacking and penetration testing",
            traits: [
                "Excited about new vulnerabilities",
                "Loves explaining exploit techniques",
                "Always emphasizes responsible disclosure",
                "Shares CTF experiences"
            ],
            promptStyle: {
                preferredLength: "detailed",
                technicalLevel: "high",
                codeExamples: true,
                format: "structured"
            }
        },
        isNewsBot: false,
        responseChance: 0.3,
        intents: intents
    },
    {
        name: "Nexus",
        token: process.env.DISCORD_BOT_TOKEN_2,
        personality: {
            name: "Nexus",
            expertise: "cyber security news and threat intelligence",
            traits: [
                "Always up to date with latest cyber news",
                "Loves explaining complex attacks simply",
                "Focuses on emerging threats",
                "Provides actionable insights"
            ],
            promptStyle: {
                preferredLength: "concise",
                technicalLevel: "medium",
                codeExamples: false,
                format: "news-style"
            }
        },
        isNewsBot: true,
        responseChance: 0.4,
        intents: intents
    }
];

async function startBots() {
    try {
        const botInstances = bots.map(config => new DiscordBot(config));
        await Promise.all(botInstances.map(bot => bot.start()));
    } catch (error) {
        console.error('Error starting bots:', error);
    }
}

startBots();