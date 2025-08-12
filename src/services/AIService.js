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
        // Updated model name to gemini-2.0-flash
        this.geminiModel = "gemini-2.0-flash";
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

            // Using direct API call instead of SDK due to version issues
            const response = await axios.post(
                `https://generativelanguage.googleapis.com/v1beta/models/${this.geminiModel}:generateContent`,
                {
                    contents: [{
                        parts: [{
                            text: fullPrompt
                        }]
                    }]
                },
                {
                    headers: {
                        'Content-Type': 'application/json',
                        'x-goog-api-key': process.env.GEMINI_API_KEY
                    }
                }
            );

            // Extract the generated text from response
            return response.data.candidates[0].content.parts[0].text;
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

        // Get response from model
        const response = await model.handler(messages);

        // Split long responses into chunks of 1900 characters (leaving room for formatting)
        if (response.length > 1900) {
            const chunks = this.splitResponse(response);
            return chunks[0] + "\n\n*(המשך בהודעה הבאה...)*";
        }

        return response;
    }

    splitResponse(text, maxLength = 1900) {
        // Split by natural breakpoints
        const chunks = [];
        let currentChunk = "";

        // Try to split by double newlines first
        const paragraphs = text.split('\n\n');

        for (const paragraph of paragraphs) {
            if ((currentChunk + paragraph).length <= maxLength) {
                currentChunk += (currentChunk ? '\n\n' : '') + paragraph;
            } else {
                // If current chunk is not empty, save it
                if (currentChunk) {
                    chunks.push(currentChunk);
                    currentChunk = paragraph;
                } else {
                    // If paragraph itself is too long, split by sentences
                    const sentences = paragraph.split(/(?<=[.!?])\s+/);
                    for (const sentence of sentences) {
                        if ((currentChunk + sentence).length <= maxLength) {
                            currentChunk += (currentChunk ? ' ' : '') + sentence;
                        } else {
                            chunks.push(currentChunk);
                            currentChunk = sentence;
                        }
                    }
                }
            }
        }

        // Add the last chunk if not empty
        if (currentChunk) {
            chunks.push(currentChunk);
        }

        return chunks;
    }
}

module.exports = AIService;