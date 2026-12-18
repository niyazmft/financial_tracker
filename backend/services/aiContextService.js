const transactionService = require('./transactionService');
const budgetService = require('./budgetService');
const anomalyService = require('./anomalyService');
const aiService = require('./aiService');
const env = require('../config/env');
const logger = require('../config/logger');

const formatDate = (date) => date.toISOString().slice(0, 10);

const monthsAgo = (months) => {
    const d = new Date();
    d.setMonth(d.getMonth() - months);
    return d;
};

/**
 * Average monthly spending per category over the last `months` months.
 * Returns [{ categoryId, categoryName, monthlyAmount }] sorted by amount desc.
 */
async function getSpendingByCategory(userId, months = 3) {
    const startDate = formatDate(monthsAgo(months));
    const endDate = formatDate(new Date());

    const result = await transactionService.getTransactions(userId, { startDate, endDate });
    const transactions = result.transactions || [];

    const categoryTotals = new Map();
    const monthsSeen = new Set();

    for (const t of transactions) {
        const date = String(t.date || '');
        if (date) monthsSeen.add(date.slice(0, 7));
        if (t.amount >= 0) continue;

        const key = t.categoryId ?? t.category ?? 'Unknown';
        const current = categoryTotals.get(key) || {
            categoryId: t.categoryId ?? null,
            categoryName: t.category || 'Unknown',
            total: 0,
            count: 0,
        };
        current.total += Math.abs(t.amount);
        current.count += 1;
        categoryTotals.set(key, current);
    }

    const monthCount = Math.max(1, monthsSeen.size || months);

    return Array.from(categoryTotals.values())
        .map(entry => ({
            categoryId: entry.categoryId,
            categoryName: entry.categoryName,
            monthlyAmount: Math.round((entry.total / monthCount) * 100) / 100,
            count: entry.count,
        }))
        .sort((a, b) => b.monthlyAmount - a.monthlyAmount);
}

/**
 * Build a compact, redacted snapshot of the user's finances for the
 * "Ask FinTrack" assistant. Kept small so it fits comfortably in a prompt.
 */
async function buildAskContext(userId) {
    const endDate = formatDate(new Date());
    const startDate = formatDate(monthsAgo(3));

    const { transactions = [] } = await transactionService.getTransactions(userId, { startDate, endDate });

    let budgets = [];
    try {
        budgets = await budgetService.getActiveBudgets(userId);
    } catch (error) {
        logger.warn('Ask context: failed to load budgets:', error.message);
    }

    let anomalies = [];
    try {
        const anomalyResult = await anomalyService.detectSpendingAnomalies(userId, 3);
        anomalies = (anomalyResult.anomalies || []).slice(0, 5);
    } catch (error) {
        logger.warn('Ask context: failed to detect anomalies:', error.message);
    }

    let income = 0;
    let spending = 0;
    const byCategory = new Map();
    const byMonth = new Map();

    for (const t of transactions) {
        const amount = Number(t.amount) || 0;
        if (amount > 0) income += amount;
        if (amount < 0) spending += Math.abs(amount);

        const month = String(t.date || '').slice(0, 7);
        if (month) {
            const current = byMonth.get(month) || { income: 0, spending: 0 };
            if (amount > 0) current.income += amount;
            if (amount < 0) current.spending += Math.abs(amount);
            byMonth.set(month, current);
        }

        if (amount < 0) {
            const name = t.category || 'Unknown';
            byCategory.set(name, (byCategory.get(name) || 0) + Math.abs(amount));
        }
    }

    const round = (n) => Math.round(n * 100) / 100;

    return {
        currency: env.DEFAULT_CURRENCY,
        period: { startDate, endDate },
        totals: {
            income: round(income),
            spending: round(spending),
            net: round(income - spending),
        },
        byCategory: Array.from(byCategory.entries())
            .sort((a, b) => b[1] - a[1])
            .slice(0, 12)
            .map(([category, total]) => ({ category, total: round(total) })),
        monthly: Array.from(byMonth.entries())
            .sort((a, b) => (a[0] < b[0] ? -1 : 1))
            .map(([month, v]) => ({ month, income: round(v.income), spending: round(v.spending) })),
        recentTransactions: transactions.slice(0, 15).map(t => ({
            date: t.date,
            amount: t.amount,
            category: t.category,
            description: aiService.redactSensitive(t.description || ''),
        })),
        budgets: budgets.map(b => ({
            categoryId: b.categories_id,
            target: b.target_amount,
            spent: Math.round((b.spent_amount || 0) * 100) / 100,
        })),
        anomalies: anomalies.map(a => ({
            date: a.date,
            amount: a.amount,
            category: a.categoryName,
            reason: a.reason,
        })),
    };
}

module.exports = {
    buildAskContext,
    getSpendingByCategory,
};
