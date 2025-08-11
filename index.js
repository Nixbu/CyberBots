// index.js
require('dotenv').config();
const { Client, GatewayIntentBits } = require('discord.js');
const axios = require('axios');
const PersonaManager = require('./personas/PersonaManager');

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

// Initialize PersonaManager and Memory
const personaManager = new PersonaManager();
const conversationMemory = new Map();
const MEMORY_LIMIT = 10;

client.on('ready', () => {
    console.log(`Logged in as ${client.user.tag}`);
});

client.on('messageCreate', async (message) => {
    if (message.author.bot) return;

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
