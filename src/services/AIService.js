const { GoogleGenerativeAI } = require('@google/generative-ai');
const axios = require('axios');

class AIService {
    constructor() {
        this.models = new Map([
            ['groq', {
                name: 'Groq LLaMA 🤖',
                handler: this.callGroq.bind(this)
            }],
            ['gemini', {
                name: 'Google Gemini ✨',
                handler: this.callGemini.bind(this)
            }]
        ]);

        this.genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
        this.geminiModel = this.genAI.getGenerativeModel({ model: "gemini-pro" });
    }

    async callGroq(messages) {
        const resp = await axios.post(process.env.GROQ_API_URL, {
            model: process.env.GROQ_MODEL,
            messages: messages
        }, {
            headers: {
                'Authorization': `Bearer ${process.env.GROQ_API_KEY}`,
                'Content-Type': 'application/json'
            },
            timeout: 20000
        });

        return resp.data?.choices?.[0]?.message?.content;
    }

    async callGemini(messages) {
        try {
            const userMessage = messages[messages.length - 1].content;
            const systemPrompt = messages[0].content;
            const context = messages
                .slice(1, -1)
                .map(m => `${m.role}: ${m.content}`)
                .join('\n');

            const fullPrompt = `${systemPrompt}\n\nContext:\n${context}\n\nUser: ${userMessage}`;

            const result = await this.geminiModel.generateContent(fullPrompt);
            const response = await result.response;
            return response.text();
        } catch (error) {
            console.error('Gemini API Error:', error);
            throw error;
        }
    }

    getModelName(modelType) {
        return this.models.get(modelType)?.name || 'Unknown Model';
    }

    getAvailableModels() {
        return Array.from(this.models.keys());
    }

    async generateResponse(modelType, messages) {
        const model = this.models.get(modelType);
        if (!model) {
            throw new Error('Model not found');
        }
        return await model.handler(messages);
    }
}

module.exports = AIService;