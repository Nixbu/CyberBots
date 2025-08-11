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

        // Initialize Gemini with correct model version
        this.genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
        this.geminiModel = this.genAI.getGenerativeModel({
            model: "gemini-2.0-flash", // Updated model name
            generationConfig: {
                temperature: 0.7,
                maxOutputTokens: 2048,
            },
        });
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
            // Extract the last user message
            const userMessage = messages[messages.length - 1].content;

            // Combine system prompt and context into a single message
            const systemPrompt = messages[0].content;
            const context = messages
                .slice(1, -1)
                .map(m => `${m.role}: ${m.content}`)
                .join('\n');

            // Format the prompt for Gemini
            const formattedPrompt = [
                systemPrompt,
                context ? `Previous conversation:\n${context}` : '',
                `User: ${userMessage}`
            ].filter(Boolean).join('\n\n');

            // Generate content
            const result = await this.geminiModel.generateContent(formattedPrompt);
            const response = await result.response;
            return response.text();

        } catch (error) {
            console.error('Gemini API Error:', error);
            if (error.message.includes('API key')) {
                throw new Error('Invalid Gemini API key');
            }
            throw error;
        }
    }

    getAvailableModels() {
        return Array.from(this.models.keys());
    }

    getModelName(modelType) {
        return this.models.get(modelType)?.name || 'Unknown Model';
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