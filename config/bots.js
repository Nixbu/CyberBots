require('dotenv').config();
const { GatewayIntentBits } = require('discord.js');

module.exports = {
    bots: [
        {
            name: "Rolly",
            token: process.env.DISCORD_BOT_TOKEN,
            defaultPersona: "hacking",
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
            defaultPersona: "news",
            responseChance: 0.4,
            intents: [
                GatewayIntentBits.Guilds,
                GatewayIntentBits.GuildMessages,
                GatewayIntentBits.MessageContent
            ]
        }
    ]
};