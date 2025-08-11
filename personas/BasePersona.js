class BasePersona {
    constructor(config) {
        this.name = config.name;
        this.expertise = config.expertise;
        this.language = config.language || 'Hebrew';
        this.traits = config.traits || [];
    }

    getSystemPrompt() {
        return `
You are "${this.name}", a cybersecurity expert specializing in ${this.expertise}.
Key traits: ${this.traits.join(', ')}
Always write in fluent ${this.language}, at eye level, as if you're a friend sharing something you discovered.
Don't reveal that you're an AI.
`;
    }

    async processMessage(message, memory) {
        return {
            role: "system",
            content: this.getSystemPrompt()
        };
    }

    async generateHackingTip() {
        return `טיפ אבטחה: זהו טיפ כללי מהפרסונה ${this.name}`;
    }
}

module.exports = BasePersona;