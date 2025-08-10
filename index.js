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

// Memory store - key: userId, value: array of messages
const conversationMemory = new Map();
const MEMORY_LIMIT = 10; // Keep last 10 messages per user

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

    // Handle !memory command
    if (message.content.toLowerCase() === '!memory') {
        const userMemory = conversationMemory.get(message.author.id) || [];
        const memoryString = userMemory.map((m, i) =>
            `${i + 1}. ${m.role}: ${m.content.substring(0, 50)}...`
        ).join('\n');
        await message.reply(`זיכרון השיחה שלנו:\n${memoryString || 'אין היסטוריית שיחה.'}`);
        return;
    }

    // Get user's conversation history
    let userMemory = conversationMemory.get(message.author.id) || [];

    try {
        // Prepare messages array with memory
        const messages = [
            { role: "system", content: SYSTEM_PROMPT },
            ...userMemory,
            { role: "user", content: message.content }
        ];

        const payload = {
            model: GROQ_MODEL,
            messages: messages
        };

        const resp = await axios.post(GROQ_API_URL, payload, {
            headers: {
                'Authorization': `Bearer ${GROQ_API_KEY}`,
                'Content-Type': 'application/json'
            },
            timeout: 20000
        });

        // Check for valid response structure
        const choice = resp.data?.choices?.[0]?.message?.content;
        if (!choice) {
            console.error('Invalid response from server:', resp.data);
            await message.reply('Received response but failed to parse it (unexpected structure). Check logs.');
            return;
        }

        // Update conversation memory
        userMemory.push({ role: "user", content: message.content });
        userMemory.push({ role: "assistant", content: choice });

        // Keep only last MEMORY_LIMIT messages
        if (userMemory.length > MEMORY_LIMIT) {
            userMemory = userMemory.slice(-MEMORY_LIMIT);
        }

        // Save updated memory
        conversationMemory.set(message.author.id, userMemory);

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
