const { Client, GatewayIntentBits } = require('discord.js');

class BaseBot {
    constructor(config) {
        this.token = config.token;
        this.name = config.name;
        this.defaultPersona = config.defaultPersona;
        this.responseChance = config.responseChance || 0.3; // 30% chance to respond to other bots

        this.client = new Client({
            intents: [
                GatewayIntentBits.Guilds,
                GatewayIntentBits.GuildMessages,
                GatewayIntentBits.MessageContent
            ]
        });

        this.conversationMemory = new Map();
        this.MEMORY_LIMIT = 10;

        this.setupEventHandlers();
    }

    setupEventHandlers() {
        this.client.on('ready', () => {
            console.log(`${this.name} is ready! Logged in as ${this.client.user.tag}`);
        });

        this.client.on('messageCreate', this.handleMessage.bind(this));
    }

    async handleMessage(message) {
        if (message.author.id === this.client.user.id) return;

        // If message is from another bot, use random chance to decide whether to respond
        if (message.author.bot) {
            if (Math.random() > this.responseChance) {
                return;
            }
        }

        // Handle existing commands and chat...
        // ... (existing message handling code)
    }

    async start() {
        await this.client.login(this.token);
    }
}

module.exports = BaseBot;