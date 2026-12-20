const env = require('../config/env');
const logger = require('../config/logger');
const AppError = require('../utils/AppError');
const { normalizeTurkishChars } = require('../utils/validationUtils');

/**
 * Cloud AI provider client.
 *
 * Uses an OpenAI-compatible /chat/completions endpoint so the provider can be
 * swapped (OpenAI, Groq, Together, OpenRouter, Azure, etc.) through env vars:
 *   AI_API_KEY, AI_BASE_URL, AI_MODEL, AI_CHEAP_MODEL
 *
 * Everything here is optional: when AI_API_KEY is missing, isEnabled() is
 * false and callers fall back to deterministic logic.
 */

const usageByUser = new Map(); // `${userId}:${YYYY-MM}` -> { calls }

const isEnabled = () => Boolean(env.AI.API_KEY) && env.AI.ENABLED !== false;

const monthKey = (date = new Date()) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;

function getUsage(userId) {
    const key = `${userId}:${monthKey()}`;
    const entry = usageByUser.get(key) || { calls: 0 };
    return {
        month: monthKey(),
        calls: entry.calls,
        limit: env.AI.MONTHLY_CALL_LIMIT,
        remaining: Math.max(0, env.AI.MONTHLY_CALL_LIMIT - entry.calls),
    };
}

function consumeBudget(userId) {
    if (!userId) return;
    const usage = getUsage(userId);
    if (usage.calls >= env.AI.MONTHLY_CALL_LIMIT) {
        throw new AppError('Monthly AI usage limit reached. Try again next month.', 429);
    }
    const key = `${userId}:${monthKey()}`;
    usageByUser.set(key, { calls: usage.calls + 1 });
}

/**
 * Strip data that should never leave the server before sending text to a
 * third-party AI provider.
 */
function redactSensitive(text) {
    if (typeof text !== 'string') return text;
    return text
        .replace(/\b[\w.+-]+@[\w-]+\.[\w.]+\b/g, '[email]')
        .replace(/\b[A-Z]{2}\d{2}[A-Z0-9]{10,30}\b/g, '[account]')
        .replace(/\b\d{8,}\b/g, '[number]');
}

/**
 * Parse JSON from a model response, tolerating code fences and surrounding prose.
 */
function parseJsonFromText(text) {
    if (typeof text !== 'string') return null;
    let cleaned = text.trim();
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
    try {
        return JSON.parse(cleaned);
    } catch {
        const firstBrace = cleaned.indexOf('{');
        const firstBracket = cleaned.indexOf('[');
        const start = [firstBrace, firstBracket].filter(i => i >= 0).sort((a, b) => a - b)[0];
        if (start === undefined) return null;
        const lastBrace = cleaned.lastIndexOf('}');
        const lastBracket = cleaned.lastIndexOf(']');
        const end = Math.max(lastBrace, lastBracket);
        if (end <= start) return null;
        try {
            return JSON.parse(cleaned.slice(start, end + 1));
        } catch {
            return null;
        }
    }
}

async function chat({ userId, system, user, model, maxTokens = 600, temperature = 0.2, json = false }) {
    if (!isEnabled()) {
        throw new AppError('AI features are not configured. Set AI_API_KEY on the server.', 503);
    }

    consumeBudget(userId);

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), env.AI.TIMEOUT_MS);

    try {
        const baseUrl = String(env.AI.BASE_URL || '').replace(/\/$/, '');
        const response = await fetch(`${baseUrl}/chat/completions`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${env.AI.API_KEY}`,
            },
            body: JSON.stringify({
                model: model || env.AI.CHEAP_MODEL,
                messages: [
                    { role: 'system', content: system },
                    { role: 'user', content: redactSensitive(user) },
                ],
                max_tokens: maxTokens,
                temperature,
                ...(json ? { response_format: { type: 'json_object' } } : {}),
            }),
            signal: controller.signal,
        });

        if (!response.ok) {
            const body = await response.text().catch(() => '');
            logger.warn(`AI provider request failed (${response.status}): ${body.slice(0, 200)}`);
            throw new AppError(`AI provider request failed (${response.status})`, 502);
        }

        const data = await response.json();
        return data?.choices?.[0]?.message?.content?.trim() || '';
    } catch (error) {
        if (error instanceof AppError) throw error;
        if (error.name === 'AbortError') {
            throw new AppError('AI request timed out.', 504);
        }
        throw new AppError('AI provider unreachable.', 502);
    } finally {
        clearTimeout(timeout);
    }
}

async function callJson(options) {
    const content = await chat({ ...options, json: true });
    const parsed = parseJsonFromText(content);
    if (parsed === null) {
        throw new AppError('AI returned an invalid response.', 502);
    }
    return parsed;
}

/**
 * Ask the model to map arbitrary CSV headers onto FinTrack's canonical fields.
 * Returns { date, amount, bank, category, description, ref_no } where each
 * value is an exact header string from the input or null.
 */
async function mapCsvColumns({ headers, sampleRows = [], userId }) {
    const canonical = ['date', 'amount', 'bank', 'category', 'description', 'ref_no'];
    const headerList = headers.map((h, i) => `${i}: ${JSON.stringify(h)}`).join('\n');
    const sampleText = sampleRows.slice(0, 5).map(row => JSON.stringify(row)).join('\n');

    const result = await callJson({
        userId,
        model: env.AI.CHEAP_MODEL,
        maxTokens: 300,
        system: 'You map CSV columns to canonical finance fields. Reply with JSON only.',
        user: [
            'Choose which CSV header best matches each canonical field.',
            `Canonical fields: ${canonical.join(', ')}.`,
            'Headers:',
            headerList,
            'Sample rows:',
            sampleText,
            'Return JSON: {"date": "<header or null>", "amount": "<header or null>", "bank": "<header or null>", "category": "<header or null>", "description": "<header or null>", "ref_no": "<header or null>"}. Values must be exact header strings from the list, or null.',
        ].join('\n'),
    });

    const mapping = {};
    for (const field of canonical) {
        const value = result?.[field];
        mapping[field] = typeof value === 'string' && headers.includes(value) ? value : null;
    }
    return mapping;
}

/**
 * Suggest a category for each transaction description.
 * Returns [{ index, category }] (index matches the input array position).
 */
async function suggestCategories({ transactions, categories, userId }) {
    if (!transactions.length) return [];
    const transactionsText = transactions
        .map((t, i) => `${i + 1}. ${JSON.stringify(t.description || '')} (${t.amount ?? ''})`)
        .join('\n');

    const result = await callJson({
        userId,
        model: env.AI.CHEAP_MODEL,
        maxTokens: 500,
        system: 'You categorize bank transactions. Reply with JSON only.',
        user: [
            `Available categories: ${categories.join(', ')}.`,
            'For each transaction choose the best category from the list, or null if unsure.',
            'Transactions:',
            transactionsText,
            'Return JSON: {"suggestions": [{"index": 1, "category": "<category or null>"}]}.',
        ].join('\n'),
    });

    const valid = new Set(categories.map(c => normalizeTurkishChars(c.toLowerCase())));
    const suggestions = Array.isArray(result?.suggestions) ? result.suggestions : [];
    return suggestions
        .filter(s => Number.isInteger(s?.index))
        .map(s => ({
            index: s.index,
            category: typeof s.category === 'string' && valid.has(normalizeTurkishChars(s.category.toLowerCase()))
                ? categories.find(c => normalizeTurkishChars(c.toLowerCase()) === normalizeTurkishChars(s.category.toLowerCase()))
                : null,
        }));
}

async function answerQuestion({ question, context, userId }) {
    return chat({
        userId,
        model: env.AI.MODEL,
        maxTokens: 500,
        system: 'You are Finance Assistant, a concise personal-finance assistant. Answer using ONLY the provided data. If the data is insufficient, say what is missing. Never invent numbers. Keep answers under 150 words.',
        user: `Financial context (JSON):\n${JSON.stringify(context)}\n\nQuestion: ${question}`,
    });
}

async function draftBudgets({ spendingByCategory, currency, userId }) {
    const result = await callJson({
        userId,
        model: env.AI.MODEL,
        maxTokens: 500,
        system: 'You propose monthly budgets. Reply with JSON only.',
        user: [
            `Currency: ${currency}.`,
            'Based on the average monthly spending below, propose a reasonable monthly budget per category.',
            `Spending (JSON): ${JSON.stringify(spendingByCategory)}`,
            'Return JSON: {"budgets": [{"categoryName": "<exact category name>", "monthlyAmount": <number>}]}.',
        ].join('\n'),
    });

    if (!Array.isArray(result?.budgets)) return null;
    return result.budgets
        .filter(b => typeof b?.categoryName === 'string' && Number.isFinite(Number(b.monthlyAmount)) && Number(b.monthlyAmount) > 0)
        .map(b => ({ categoryName: b.categoryName, monthlyAmount: Math.round(Number(b.monthlyAmount)) }));
}

async function generateInsight({ summary, anomalies, missingEntries, userId }) {
    const text = await chat({
        userId,
        model: env.AI.MODEL,
        maxTokens: 220,
        system: 'You write one short, plain-language financial insight. Be specific and calm. 2-3 sentences. No bullet points.',
        user: [
            `Forecast summary: ${JSON.stringify(summary)}`,
            `Recent anomalies: ${JSON.stringify((anomalies || []).slice(0, 5).map(a => ({ date: a.date, amount: a.amount, category: a.categoryName, reason: a.reason })))}`,
            `Missing entries: ${JSON.stringify((missingEntries || []).slice(0, 3))}`,
        ].join('\n'),
    });
    return text || null;
}

async function parseExpenseText({ text, categories, today, userId }) {
    const result = await callJson({
        userId,
        model: env.AI.CHEAP_MODEL,
        maxTokens: 250,
        system: 'You extract a single expense from natural language. Reply with JSON only.',
        user: [
            `Today is ${today}. Currency: ${env.DEFAULT_CURRENCY}.`,
            `Available categories: ${categories.join(', ')}.`,
            `Text: ${JSON.stringify(text)}`,
            'Return JSON: {"amount": <number, positive for a spending expense>, "date": "YYYY-MM-DD", "description": "<short merchant/label>", "categoryName": "<exact category or null>"}.',
        ].join('\n'),
    });

    const amount = Number(result?.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
        throw new AppError('AI could not extract an amount.', 422);
    }
    const date = /^\d{4}-\d{2}-\d{2}$/.test(result?.date || '') ? result.date : today;
    const categoryName = typeof result?.categoryName === 'string' ? result.categoryName : null;

    return {
        amount: Math.round(amount * 100) / 100,
        date,
        description: typeof result?.description === 'string' ? result.description.slice(0, 200) : text.slice(0, 200),
        categoryName,
    };
}

module.exports = {
    isEnabled,
    chat,
    redactSensitive,
    parseJsonFromText,
    getUsage,
    mapCsvColumns,
    suggestCategories,
    answerQuestion,
    draftBudgets,
    generateInsight,
    parseExpenseText,
};
