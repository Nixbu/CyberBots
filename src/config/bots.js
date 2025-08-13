const { GatewayIntentBits } = require('discord.js');

const DISCORD_INTENTS = [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMessageReactions,
    GatewayIntentBits.MessageContent
];

module.exports = {
    bots: [
        {
            name: "Rolly",
            gender: "male",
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
                    defaultLength: "concise",
                    detailedTriggers: ["explain in detail", "elaborate", "tell me more", "explain how", "deep dive"],
                    technicalLevel: "high",
                    codeExamples: true,
                    format: "structured"
                }
            },
            isNewsBot: false,
            responseChance: 0.3,
            intents: DISCORD_INTENTS
        },
        {
            name: "Luna",  // Changed from CyberBot2
            gender: "female",
            token: process.env.DISCORD_BOT_TOKEN_2,
            personality: {
                name: "Luna",  // Changed from CyberBot2
                expertise: "cyber security news and threat intelligence",
                traits: [
                    "Always up to date with latest cyber news",
                    "Loves explaining complex attacks simply",
                    "Focuses on emerging threats",
                    "Provides actionable insights",
                    "Has a keen eye for patterns in cyber attacks"
                ],
                promptStyle: {
                    defaultLength: "concise",
                    detailedTriggers: ["explain in detail", "elaborate", "tell me more", "explain how", "deep dive"],
                    technicalLevel: "medium",
                    codeExamples: false,
                    format: "news-style"
                }
            },
            isNewsBot: true,
            responseChance: 0.4,
            intents: ['Guilds', 'GuildMessages', 'MessageContent', 'GuildMembers']
        }
    ]
};