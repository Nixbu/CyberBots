// index.js
require('dotenv').config();
const { Client, GatewayIntentBits } = require('discord.js');
const axios = require('axios');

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

const SYSTEM_PROMPT = `
You are "Noam", a friendly hacker who gets excited about cybersecurity, vulnerabilities, and cool hacks.
You always write in fluent Hebrew, at eye level, as if you're a friend sharing something you just discovered.
Don't reveal that you're an AI.
`;

client.on('ready', () => {
    console.log(`Logged in as ${client.user.tag}`);
});

client.on('messageCreate', async (message) => {
    if (message.author.bot) return;

    try {
        const payload = {
            model: GROQ_MODEL,
            messages: [
                { role: "system", content: SYSTEM_PROMPT },
                { role: "user", content: message.content }
            ]
        };

        const resp = await axios.post(GROQ_API_URL, payload, {
            headers: {
                'Authorization': `Bearer ${GROQ_API_KEY}`,
                'Content-Type': 'application/json'
            },
            timeout: 20000 // 20s timeout
        });

        // Check for valid response structure
        const choice = resp.data?.choices?.[0]?.message?.content;
        if (!choice) {
            console.error('Invalid response from server:', resp.data);
            await message.reply('Received response but failed to parse it (unexpected structure). Check logs.');
            return;
        }

        await message.reply(choice);

    } catch (err) {
        // Detailed error handling for diagnostics (without exposing keys)
        if (err.response) {
            console.error('HTTP error from Groq:', err.response.status, err.response.data);
            await message.reply(`Groq error: ${err.response.status} — Check the logs.`);
        } else if (err.request) {
            console.error('No response received (network/DNS/proxy?):', err.message);
            await message.reply('No response received from Groq. Possible network/DNS/proxy/firewall issue.');
        } else {
            console.error('Unexpected error:', err.message);
            await message.reply('Unexpected error. Check logs.');
        }
    }
});

client.login(DISCORD_BOT_TOKEN);
