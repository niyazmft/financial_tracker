const transactionService = require('./transactionService');
const categoryService = require('./categoryService');
const aiService = require('./aiService');
const AppError = require('../utils/AppError');
const logger = require('../config/logger');
const { normalizeTurkishChars } = require('../utils/validationUtils');

const todayString = () => new Date().toISOString().slice(0, 10);

/**
 * Parse a human-written amount. Handles "240", "240,50", "1.234,56", "1,234.56".
 */
function parseAmountFromText(text) {
    if (!text || typeof text !== 'string') return null;
    const match = text.match(/-?\d[\d.,]*/);
    if (!match) return null;

    let value = match[0];
    const hasComma = value.includes(',');
    const hasDot = value.includes('.');

    if (hasComma && hasDot) {
        // Rightmost separator is the decimal separator
        if (value.lastIndexOf(',') > value.lastIndexOf('.')) {
            value = value.replace(/\./g, '').replace(',', '.');
        } else {
            value = value.replace(/,/g, '');
        }
    } else if (hasComma) {
        const parts = value.split(',');
        if (parts.length > 2 || (parts[1] && parts[1].length !== 3)) {
            value = value.replace(',', '.');
        } else {
            value = value.replace(/,/g, '');
        }
    } else if (hasDot) {
        const parts = value.split('.');
        if (parts.length > 2) {
            value = value.replace(/\./g, '');
        }
    }

    const number = Number.parseFloat(value);
    return Number.isFinite(number) ? Math.abs(number) : null;
}

const KEYWORD_CATEGORIES = [
    { keywords: ['market', 'grocer', 'migros', 'carrefour', 'food', 'supermarket'], category: 'Groceries & Food' },
    { keywords: ['rent', 'mortgage', 'kirac'], category: 'Housing (Mortgage/Rent)' },
    { keywords: ['fuel', 'petrol', 'bus', 'taxi', 'metro', 'transport', 'benzin'], category: 'Transportation & Vehicle' },
    { keywords: ['electric', 'water', 'internet', 'bill', 'utility', 'fatura'], category: 'Bills & Utilities' },
    { keywords: ['restaurant', 'cafe', 'coffee', 'dinner', 'lunch', 'dining'], category: 'Entertainment & Dining' },
    { keywords: ['health', 'doctor', 'pharmacy', 'hospital'], category: 'Health' },
    { keywords: ['shop', 'clothing', 'amazon', 'clothes'], category: 'Shopping & Clothing' },
    { keywords: ['netflix', 'spotify', 'subscription', 'film', 'game', 'cinema'], category: 'Entertainment & Dining' },
];

function guessCategoryFromText(text, categoryNames) {
    const normalizedText = normalizeTurkishChars((text || '').toLowerCase());

    // Prefer matching a real category name that appears in the text
    for (const name of categoryNames || []) {
        if (normalizedText.includes(normalizeTurkishChars(name.toLowerCase()))) {
            return name;
        }
    }

    for (const entry of KEYWORD_CATEGORIES) {
        if (entry.keywords.some(keyword => normalizedText.includes(keyword))) {
            return entry.category;
        }
    }
    return null;
}

/**
 * Deterministic fallback parser used when AI is disabled or fails.
 */
function parseExpenseFallback(text, categoryNames = [], today = todayString()) {
    const source = (text || '').trim();
    const amount = parseAmountFromText(source);

    const lower = normalizeTurkishChars(source.toLowerCase());
    let date = today;
    if (lower.includes('yesterday') || lower.includes('dun')) {
        const d = new Date(today);
        d.setDate(d.getDate() - 1);
        date = d.toISOString().slice(0, 10);
    }

    const dateMatch = source.match(/\b(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})\b/);
    if (dateMatch) {
        let [, day, month, year] = dateMatch;
        if (year.length === 2) year = `20${year}`;
        date = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
    }

    const description = source
        .replace(/-?\d[\d.,]*/, '')
        .replace(/\b(yesterday|today|dun|bugun|bugün)\b/gi, '')
        .replace(/\s+/g, ' ')
        .trim();

    return {
        amount,
        date,
        description: description || source,
        categoryName: guessCategoryFromText(source, categoryNames),
    };
}

/**
 * Parse an expense from free text, using cloud AI when enabled and falling
 * back to the deterministic parser otherwise.
 */
async function parseExpenseText(userId, text) {
    if (!text || typeof text !== 'string' || !text.trim()) {
        throw new AppError('Text is required.', 400);
    }

    const categoriesData = await categoryService.fetchCategoriesFromDB(userId);
    const categoryNames = (categoriesData?.allCategories || [])
        .map(c => c.category_name)
        .filter(Boolean);

    const today = todayString();

    if (aiService.isEnabled()) {
        try {
            const parsed = await aiService.parseExpenseText({
                text: text.trim(),
                categories: categoryNames,
                today,
                userId,
            });
            return {
                ...parsed,
                categoryName: parsed.categoryName || guessCategoryFromText(text, categoryNames),
            };
        } catch (error) {
            logger.warn('AI expense parsing failed, using fallback:', error.message);
        }
    }

    const fallback = parseExpenseFallback(text, categoryNames, today);
    if (!fallback.amount) {
        throw new AppError('Could not find an amount in that message. Try: "240 groceries at Migros yesterday".', 400);
    }
    return fallback;
}

/**
 * Parse free text and create the corresponding spending transaction.
 */
async function logExpenseFromText(userId, text) {
    const parsed = await parseExpenseText(userId, text);
    const categoryName = parsed.categoryName || 'Other';
    const category = await categoryService.getOrCreateCategoryByName(userId, categoryName, 'spending');

    const transaction = await transactionService.createTransaction(userId, {
        date: parsed.date,
        amount: -Math.abs(parsed.amount),
        bank: 'Telegram',
        categories_id: category.id,
        description: parsed.description || text.slice(0, 120),
    });

    return { parsed, transaction, categoryName: category.name };
}

module.exports = {
    parseAmountFromText,
    parseExpenseFallback,
    guessCategoryFromText,
    parseExpenseText,
    logExpenseFromText,
};
