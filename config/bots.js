require('dotenv').config();
const { GatewayIntentBits } = require('discord.js');

module.exports = {
    bots: [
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
            intents: [
                GatewayIntentBits.Guilds,
                GatewayIntentBits.GuildMessages,
                GatewayIntentBits.MessageContent
            ]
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
            intents: [
                GatewayIntentBits.Guilds,
                GatewayIntentBits.GuildMessages,
                GatewayIntentBits.MessageContent
            ]
        }
    ]
};