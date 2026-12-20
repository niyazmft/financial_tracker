const nocodbService = require('./nocodbService');
const AppError = require('../utils/AppError');
const env = require('../config/env');

function validateBudgetPayload({ categories_id, target_amount, start_date, end_date }) {
    if (!categories_id || !target_amount || !start_date || !end_date) {
        throw new AppError('Missing required fields.', 400);
    }
    if (Number.isNaN(Number.parseFloat(target_amount)) || Number.parseFloat(target_amount) <= 0) {
        throw new AppError('Invalid target amount.', 400);
    }
    if (new Date(start_date) > new Date(end_date)) {
        throw new AppError('Start date must be before or on the end date.', 400);
    }
}

async function createBudget(userId, payload = {}) {
    const { categories_id, target_amount, start_date, end_date } = payload;
    validateBudgetPayload(payload);

    const budgetsTableId = env.NOCODB.TABLES.BUDGETS;
    const record = {
        categories_id,
        target_amount: parseFloat(target_amount),
        end_date,
        start_date,
        user_id: userId,
        is_active: true,
    };

    return nocodbService.createRecord(budgetsTableId, record);
}

async function updateBudget(userId, id, payload = {}) {
    const { categories_id, target_amount, start_date, end_date } = payload;
    validateBudgetPayload(payload);

    const budgetsTableId = env.NOCODB.TABLES.BUDGETS;
    const existingRecord = await nocodbService.getRecordById(budgetsTableId, id);

    if (!existingRecord || Object.keys(existingRecord).length === 0) {
        throw new AppError('Budget not found.', 404);
    }
    if (existingRecord.user_id !== userId) {
        throw new AppError('Forbidden: You do not have permission to edit this budget.', 403);
    }

    return nocodbService.updateRecord(budgetsTableId, {
        Id: id,
        categories_id,
        target_amount: parseFloat(target_amount),
        end_date,
        start_date,
    });
}

async function deleteBudget(userId, id) {
    const budgetsTableId = env.NOCODB.TABLES.BUDGETS;
    const existingRecord = await nocodbService.getRecordById(budgetsTableId, id);

    if (!existingRecord || Object.keys(existingRecord).length === 0) {
        throw new AppError('Budget not found.', 404);
    }
    if (existingRecord.user_id !== userId) {
        throw new AppError('Forbidden: You do not have permission to delete this budget.', 403);
    }

    await nocodbService.deleteRecord(budgetsTableId, id);
    return { deleted: true };
}

async function getActiveBudgets(userId) {
    const today = new Date().toISOString().split('T')[0];
    const budgetsTableId = env.NOCODB.TABLES.BUDGETS;
    const statementsTableId = env.NOCODB.TABLES.BANK_STATEMENTS;

    // 1. Fetch all active budgets for the user
    const budgetQuery = `(user_id,eq,${userId})~and(start_date,le,exactDate,${today})~and(end_date,ge,exactDate,${today})~and(is_active,eq,true)`;
    const budgetsResponse = await nocodbService.getRecords(budgetsTableId, { where: budgetQuery });
    const activeBudgets = budgetsResponse.list;

    if (!activeBudgets || activeBudgets.length === 0) {
        return [];
    }

    // 2. Fetch all relevant transactions in a single query to avoid N+1 problem
    let minDateStr = activeBudgets[0].start_date;
    let maxDateStr = activeBudgets[0].end_date;

    for (const budget of activeBudgets) {
        if (budget.start_date < minDateStr) minDateStr = budget.start_date;
        if (budget.end_date > maxDateStr) maxDateStr = budget.end_date;
    }

    const spendingQuery = `(user_id,eq,${userId})~and(date,ge,exactDate,${minDateStr})~and(date,le,exactDate,${maxDateStr})`;
    const allTransactions = await nocodbService.getAllRecords(statementsTableId, {
        where: spendingQuery,
        limit: 1000,
        fields: 'date,amount,categories_id'
    });

    // 3. Calculate spent amount per budget in memory
    // Group transactions by category to optimize lookup from O(B*T) to O(B+T)
    const transactionsByCategory = Map.groupBy(allTransactions, (t) => Number(t.categories_id));

    return activeBudgets.map((budget) => {
        let spentAmount = 0;
        const categoryId = Number(budget.categories_id);
        const relevantTransactions = transactionsByCategory.get(categoryId) || [];

        for (const transaction of relevantTransactions) {
            if (transaction.date >= budget.start_date && transaction.date <= budget.end_date) {
                const parsedAmount = parseFloat(transaction.amount);
                // Only sum negative amounts as spending
                if (parsedAmount < 0) {
                    spentAmount += Math.abs(parsedAmount);
                }
            }
        }

        return {
            ...budget,
            spent_amount: spentAmount,
        };
    });
}

module.exports = {
    createBudget,
    updateBudget,
    deleteBudget,
    getActiveBudgets,
};
