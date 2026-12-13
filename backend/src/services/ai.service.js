const { GoogleGenAI } = require('@google/genai');

/**
 * AI Service for MetricsPulse
 * Handles LLM interactions via Gemini API with structured JSON output,
 * with an automatic deterministic fallback when an API key is not configured.
 */

let aiClient = null;

function getAiClient() {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
        return null;
    }

    if (!aiClient) {
        aiClient = new GoogleGenAI({ apiKey });
    }

    return aiClient;
}

function extractResponseText(response) {
    if (!response) return '';
    const raw = typeof response.text === 'function' ? response.text() : response.text;
    return typeof raw === 'string' ? raw.trim() : '';
}

/**
 * Generates structured JSON output from Gemini
 */
async function generateStructuredJson(systemInstruction, promptText) {
    const client = getAiClient();
    if (!client) {
        return null;
    }

    try {
        const response = await client.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: promptText,
            config: {
                systemInstruction,
                responseMimeType: 'application/json',
                temperature: 0.2,
            }
        });

        const text = extractResponseText(response);
        if (!text) return null;

        const cleaned = text.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
        return JSON.parse(cleaned);
    } catch (err) {
        console.warn('Gemini API call failed, falling back to deterministic analyzer:', err.message);
        return null;
    }
}

/**
 * Generates natural language text from Gemini
 */
async function generateText(systemInstruction, promptText) {
    const client = getAiClient();
    if (!client) {
        return null;
    }

    try {
        const response = await client.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: promptText,
            config: {
                systemInstruction,
                temperature: 0.3,
            }
        });

        return extractResponseText(response) || null;
    } catch (err) {
        console.warn('Gemini API call failed, falling back to deterministic explanation:', err.message);
        return null;
    }
}

module.exports = {
    getAiClient,
    generateStructuredJson,
    generateText,
};
