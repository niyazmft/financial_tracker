const aiService = require('../services/aiService');
const aiContextService = require('../services/aiContextService');
const expenseInputService = require('../services/expenseInputService');
const transactionService = require('../services/transactionService');
const categoryService = require('../services/categoryService');
const catchAsync = require('../utils/catchAsync');
const AppError = require('../utils/AppError');
const env = require('../config/env');
const logger = require('../config/logger');
const { normalizeTurkishChars } = require('../utils/validationUtils');

const getStatus = catchAsync(async (req, res) => {
    res.json({
        success: true,
        enabled: aiService.isEnabled(),
        model: env.AI.MODEL,
        usage: aiService.getUsage(req.user.uid),
    });
});

const mapCsvColumns = catchAsync(async (req, res, next) => {
    const { headers, sampleRows = [] } = req.body || {};

    if (!Array.isArray(headers) || headers.length === 0 || headers.some(h => typeof h !== 'string')) {
        return next(new AppError('headers must be a non-empty array of strings.', 400));
    }
    if (!aiService.isEnabled()) {
        return next(new AppError('AI is not configured on this server.', 503));
    }

    const mapping = await aiService.mapCsvColumns({
        headers: headers.slice(0, 40),
        sampleRows: Array.isArray(sampleRows) ? sampleRows.slice(0, 5) : [],
        userId: req.user.uid,
    });

    res.json({ success: true, mapping });
});

const suggestCategoriesWithRules = async (userId, transactions) => {
    const rules = await transactionService.fetchTaggingRules(userId);
    const mapping = await categoryService.getCategoryMapping(userId);

    return transactions.map((t, i) => {
        const row = { description: t.description || '', category: '' };
        transactionService.applyTaggingRules(row, rules, mapping);
        return { index: i + 1, category: row.category || null };
    });
};

const suggestCategories = catchAsync(async (req, res, next) => {
    const transactions = Array.isArray(req.body?.transactions) ? req.body.transactions.slice(0, 50) : [];
    if (transactions.length === 0) {
        return next(new AppError('transactions must be a non-empty array.', 400));
    }

    const categoriesData = await categoryService.fetchCategoriesFromDB(req.user.uid);
    const categoryNames = (categoriesData?.allCategories || [])
        .map(c => c.category_name)
        .filter(Boolean);

    if (aiService.isEnabled() && categoryNames.length > 0) {
        try {
            const suggestions = await aiService.suggestCategories({
                transactions: transactions.map(t => ({ description: t.description || '', amount: t.amount })),
                categories: categoryNames,
                userId: req.user.uid,
            });
            return res.json({ success: true, suggestions, method: 'ai' });
        } catch (error) {
            logger.warn('AI category suggestion failed, using rules:', error.message);
        }
    }

    const suggestions = await suggestCategoriesWithRules(req.user.uid, transactions);
    res.json({ success: true, suggestions, method: 'rules' });
});

const ask = catchAsync(async (req, res, next) => {
    const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
    if (!question || question.length > 1000) {
        return next(new AppError('question must be between 1 and 1000 characters.', 400));
    }
    if (!aiService.isEnabled()) {
        return next(new AppError('AI is not configured on this server.', 503));
    }

    const context = await aiContextService.buildAskContext(req.user.uid);
    const answer = await aiService.answerQuestion({ question, context, userId: req.user.uid });

    res.json({ success: true, answer });
});

const draftBudgets = catchAsync(async (req, res) => {
    const spending = await aiContextService.getSpendingByCategory(req.user.uid, 3);

    let suggestions = spending.map(s => ({
        categoryId: s.categoryId,
        categoryName: s.categoryName,
        monthlyAmount: Math.max(50, Math.ceil(s.monthlyAmount / 50) * 50),
    }));
    let method = 'calculated';

    if (aiService.isEnabled() && suggestions.length > 0) {
        try {
            const aiBudgets = await aiService.draftBudgets({
                spendingByCategory: spending.map(s => ({
                    categoryName: s.categoryName,
                    monthlyAverage: s.monthlyAmount,
                })),
                currency: env.DEFAULT_CURRENCY,
                userId: req.user.uid,
            });

            if (Array.isArray(aiBudgets) && aiBudgets.length > 0) {
                const byName = new Map(suggestions.map(s => [normalizeTurkishChars(s.categoryName.toLowerCase()), s]));
                const merged = aiBudgets
                    .map(b => {
                        const match = byName.get(normalizeTurkishChars(b.categoryName.toLowerCase()));
                        return match ? { ...match, monthlyAmount: b.monthlyAmount } : null;
                    })
                    .filter(Boolean);

                if (merged.length > 0) {
                    suggestions = merged;
                    method = 'ai';
                }
            }
        } catch (error) {
            logger.warn('AI budget draft failed, using calculated suggestions:', error.message);
        }
    }

    res.json({ success: true, suggestions, method });
});

const parseExpense = catchAsync(async (req, res, next) => {
    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    if (!text) {
        return next(new AppError('text is required.', 400));
    }

    const parsed = await expenseInputService.parseExpenseText(req.user.uid, text);
    res.json({ success: true, parsed });
});

module.exports = {
    getStatus,
    mapCsvColumns,
    suggestCategories,
    ask,
    draftBudgets,
    parseExpense,
};
