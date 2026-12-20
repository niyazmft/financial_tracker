const nocodbService = require('./nocodbService');
const categoryService = require('./categoryService');
const env = require('../config/env');
const logger = require('../config/logger');
const AppError = require('../utils/AppError');
const {
    validateAndFormatDate,
    validateAndFormatAmount,
    normalizeAndValidateBank,
    normalizeAndValidateCategory,
    validateCategoryById,
} = require('../utils/validationUtils');

const getBankStatementsTableId = () => env.NOCODB.TABLES.BANK_STATEMENTS;

/**
 * Fetch all transactions for a user within a date range.
 * Handles pagination automatically to retrieve the full dataset.
 */
async function getTransactions(userId, { startDate, endDate }) {
    const bankStatementsTableId = getBankStatementsTableId();
    const categoryMapping = await categoryService.getCategoryMapping(userId);

    let userFilter = `(user_id,eq,${userId})`;
    let whereClause = userFilter;

    if (startDate && endDate) {
        // Validate both dates before interpolating into the NocoDB filter string
        let validatedStart, validatedEnd;
        try {
            validatedStart = validateAndFormatDate(startDate);
            validatedEnd = validateAndFormatDate(endDate);
        } catch (validationError) {
            throw new AppError(validationError.message, 400);
        }
        const dateRangeFilter = `(date,ge,exactDate,${validatedStart})~and(date,le,exactDate,${validatedEnd})`;
        whereClause = `${userFilter}~and${dateRangeFilter}`;
    }

    const allRecords = await nocodbService.getAllRecords(bankStatementsTableId, {
        limit: 1000,
        sort: '-date',
        where: whereClause,
        fields: 'Id,date,amount,bank,categories_id,description'
    });

    // Process and format transactions
    const transactions = allRecords.map(record => ({
        id: record.Id,
        date: record.date,
        amount: parseFloat(record.amount) || 0,
        bank: record.bank ? record.bank.charAt(0).toUpperCase() + record.bank.slice(1).toLowerCase() : 'Unknown',
        category: categoryMapping[record.categories_id] ? 
            categoryMapping[record.categories_id].charAt(0).toUpperCase() + 
            categoryMapping[record.categories_id].slice(1).toLowerCase() : 'Unknown',
        categoryId: record.categories_id,
        description: record.description || ''
    }));

    return {
        transactions,
        statistics: {
            totalTransactions: transactions.length,
            totalAmount: Math.round(transactions.reduce((sum, t) => sum + t.amount, 0) * 100) / 100,
            currency: env.DEFAULT_CURRENCY
        },
        metadata: {
            recordsProcessed: allRecords.length,
            categoriesUsed: Object.keys(categoryMapping).length,
            timestamp: new Date().toISOString()
        }
    };
}

/**
 * Fetch a single transaction and verify ownership.
 */
async function getTransactionById(userId, id) {
    const bankStatementsTableId = getBankStatementsTableId();
    const transaction = await nocodbService.getRecordById(bankStatementsTableId, id);

    if (!transaction || Object.keys(transaction).length === 0) {
        throw new AppError('Transaction not found.', 404);
    }
    if (String(transaction.user_id) !== String(userId)) {
        throw new AppError('Forbidden: You do not have permission to view this transaction.', 403);
    }

    const categoryMapping = await categoryService.getCategoryMapping(userId);
    return {
        id: transaction.Id,
        date: transaction.date,
        amount: transaction.amount,
        bank: transaction.bank,
        category: categoryMapping[transaction.categories_id] || 'Unknown',
        categoryId: transaction.categories_id,
        description: transaction.description,
        ref_no: transaction.ref_no,
    };
}

/**
 * Validate and create a single transaction.
 * Throws AppError(400) for validation problems, AppError(403) for foreign records.
 */
async function createTransaction(userId, payload = {}) {
    const { date, amount, bank, categories_id, description, ref_no } = payload;

    if (!date || amount === undefined || amount === null || amount === '' || !bank || !categories_id) {
        throw new AppError('Missing required fields: date, amount, bank, and categories_id are required', 400);
    }

    let validatedDate, validatedAmount, validatedBank, validatedCategory;
    try {
        validatedDate = validateAndFormatDate(date);
        validatedAmount = validateAndFormatAmount(amount);
        validatedBank = normalizeAndValidateBank(bank);

        const categoryMapping = await categoryService.getCategoryMapping(userId);
        validatedCategory = validateCategoryById(categories_id, categoryMapping);
    } catch (validationError) {
        throw new AppError(validationError.message, 400);
    }

    const transactionData = {
        date: validatedDate,
        amount: validatedAmount,
        bank: validatedBank,
        categories_id: validatedCategory.id,
        description: description || null,
        ref_no: ref_no || null,
        user_id: userId,
    };

    const response = await nocodbService.createRecord(getBankStatementsTableId(), transactionData);

    return {
        id: response.Id,
        date: transactionData.date,
        amount: transactionData.amount,
        bank: transactionData.bank,
        category: validatedCategory.name,
        description: transactionData.description,
    };
}

/**
 * Update an existing transaction owned by the user.
 */
async function updateTransaction(userId, id, payload = {}) {
    const bankStatementsTableId = getBankStatementsTableId();
    const { date, amount, bank, categories_id, description, ref_no } = payload;

    const existingRecord = await nocodbService.getRecordById(bankStatementsTableId, id);

    if (!existingRecord || Object.keys(existingRecord).length === 0) {
        throw new AppError('Transaction not found.', 404);
    }
    if (existingRecord.user_id !== userId) {
        throw new AppError('Forbidden: You do not have permission to edit this transaction.', 403);
    }

    let validatedDate, validatedAmount, validatedBank, validatedCategory;
    try {
        validatedDate = validateAndFormatDate(date);
        validatedAmount = validateAndFormatAmount(amount);
        validatedBank = normalizeAndValidateBank(bank);

        const categoryMapping = await categoryService.getCategoryMapping(userId);
        validatedCategory = validateCategoryById(categories_id, categoryMapping);
    } catch (validationError) {
        throw new AppError(validationError.message, 400);
    }

    const updatedData = {
        date: validatedDate,
        amount: validatedAmount,
        bank: validatedBank,
        categories_id: validatedCategory.id,
        description: description || null,
        ref_no: ref_no || null,
    };

    const response = await nocodbService.updateRecord(bankStatementsTableId, { Id: id, ...updatedData });

    return {
        id: response.Id,
        date: updatedData.date,
        amount: updatedData.amount,
        bank: updatedData.bank,
        category: validatedCategory.name,
        description: updatedData.description,
    };
}

/**
 * Delete a transaction owned by the user.
 */
async function deleteTransaction(userId, id) {
    const bankStatementsTableId = getBankStatementsTableId();
    const existingRecord = await nocodbService.getRecordById(bankStatementsTableId, id);

    if (!existingRecord || Object.keys(existingRecord).length === 0) {
        throw new AppError('Transaction not found.', 404);
    }
    if (existingRecord.user_id !== userId) {
        throw new AppError('Forbidden: You do not have permission to delete this transaction.', 403);
    }

    await nocodbService.deleteRecord(bankStatementsTableId, id);
    return { deleted: true };
}

/**
 * Fetch tagging rules for a user. Never throws: import continues without rules.
 */
async function fetchTaggingRules(userId) {
    try {
        const rulesResponse = await nocodbService.getRecords(env.NOCODB.TABLES.TAGGING_RULES, {
            where: `(user_id,eq,${userId})`
        });
        return rulesResponse.list || [];
    } catch (error) {
        logger.warn('Failed to fetch tagging rules during import:', error.message);
        return [];
    }
}

/**
 * Apply tagging rules to a raw transaction row when no category was provided.
 */
function applyTaggingRules(rawRow, taggingRules, categoryMapping) {
    if (rawRow.category || !rawRow.description) return;

    const descriptionLower = rawRow.description.toLowerCase();
    const matchedRule = (taggingRules || []).find(rule => {
        if (!rule.keyword) return false;
        const keyword = rule.keyword.toLowerCase();
        if (rule.type === 'exact') {
            return descriptionLower === keyword;
        }
        return descriptionLower.includes(keyword);
    });

    if (matchedRule) {
        const categoryName = categoryMapping[matchedRule.categories_id];
        if (categoryName) {
            rawRow.category = categoryName;
        }
    }
}

/**
 * Process one raw transaction row: apply tagging rules and validate fields.
 * Never throws; returns { record, errors, rawRow }.
 */
function processImportRow(transaction, rowIndex, taggingRules, categoryMapping) {
    const rawRow = {
        index: rowIndex,
        date: (transaction.date ?? '').toString().trim(),
        amount: transaction.amount,
        bank: (transaction.bank ?? '').toString().trim(),
        category: (transaction.category ?? '').toString().trim(),
        description: transaction.description ? transaction.description.toString().trim() : null,
        ref_no: transaction.ref_no ? transaction.ref_no.toString().trim() : null,
    };

    applyTaggingRules(rawRow, taggingRules, categoryMapping);

    const errors = [];
    let record = null;

    try {
        const validatedDate = validateAndFormatDate(rawRow.date);
        const validatedAmount = validateAndFormatAmount(rawRow.amount);
        const validatedBank = normalizeAndValidateBank(rawRow.bank);

        let validatedCategory;
        if (transaction.categories_id) {
            validatedCategory = validateCategoryById(transaction.categories_id, categoryMapping);
        } else {
            validatedCategory = normalizeAndValidateCategory(rawRow.category, categoryMapping);
        }

        record = {
            index: rowIndex,
            date: validatedDate,
            amount: validatedAmount,
            bank: validatedBank,
            categories_id: validatedCategory.id,
            description: rawRow.description,
            ref_no: rawRow.ref_no,
        };
    } catch (error) {
        errors.push(error.message);
    }

    return { record, errors, rawRow };
}

/**
 * Bulk insert validated records into NocoDB in batches of 100.
 *
 * @param {Array} records - records including `index` and `user_id`
 * @param {Object} categoryMapping
 * @returns {Promise<{successful: Array, failed: Array}>}
 */
async function bulkInsertTransactions(records, categoryMapping = {}) {
    const bankStatementsTableId = getBankStatementsTableId();
    const successful = [];
    const failed = [];
    const batchSize = 100; // NocoDB strict limit

    for (let i = 0; i < records.length; i += batchSize) {
        const batch = records.slice(i, i + batchSize);

        try {
            const batchData = batch.map(({ index: _index, ...rest }) => rest);

            const response = await nocodbService.createRecord(bankStatementsTableId, batchData);
            const createdRecords = Array.isArray(response) ? response : [response];

            successful.push(...batch.map((row, j) => {
                const categoryName = categoryMapping[row.categories_id] || 'Unknown';
                return {
                    row: row.index,
                    transaction: {
                        id: createdRecords[j] ? createdRecords[j].Id : null,
                        date: row.date,
                        amount: row.amount,
                        bank: row.bank,
                        category: categoryName,
                        description: row.description
                    }
                };
            }));
        } catch (error) {
            const errorMessage = error.response?.data?.message || error.message;
            batch.forEach((row) => {
                failed.push({
                    row: row.index,
                    data: row,
                    error: errorMessage
                });
            });
        }
    }

    return { successful, failed };
}

/**
 * Import an array of raw transactions for a user.
 * Non-atomic: valid rows are imported, invalid rows are reported back so the
 * user can fix and re-import only those.
 *
 * @param {string} userId
 * @param {Array<Object>} transactions
 * @returns {Promise<Object>} summary
 */
async function importTransactions(userId, transactions) {
    if (!Array.isArray(transactions) || transactions.length === 0) {
        throw new AppError('Request body must be a non-empty array of transactions.', 400);
    }

    const categoryMapping = await categoryService.getCategoryMapping(userId);
    const taggingRules = await fetchTaggingRules(userId);

    const records = [];
    const validationErrors = [];

    transactions.forEach((transaction, index) => {
        const rowNumber = index + 1;
        const { record, errors, rawRow } = processImportRow(transaction, rowNumber, taggingRules, categoryMapping);

        if (errors.length > 0) {
            validationErrors.push({ row: rowNumber, data: rawRow, errors });
        } else if (record) {
            records.push({ ...record, user_id: userId });
        }
    });

    const { successful, failed: importErrors } = await bulkInsertTransactions(records, categoryMapping);

    return {
        total: transactions.length,
        successful: successful.length,
        failed: validationErrors.length + importErrors.length,
        validationErrors,
        importErrors,
        successfulTransactions: successful,
    };
}

async function calculateMonthlyIncome(userId) {
    const bankStatementsTableId = getBankStatementsTableId();

    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
    const startDate = `${sixMonthsAgo.getFullYear()}-${String(sixMonthsAgo.getMonth() + 1).padStart(2, '0')}-01`;
    const endDate = new Date().toISOString().split('T')[0];

    const earningCategoryIds = await categoryService.getEarningCategoryIds(userId);
    let newEstimate = 0;

    if (earningCategoryIds.length > 0) {
        const categoriesFilter = `(categories_id,in,${earningCategoryIds.join(',')})`;
        const incomeRecordsResponse = await nocodbService.getRecords(bankStatementsTableId, {
            where: `(user_id,eq,${userId})~and(date,ge,exactDate,${startDate})~and(date,le,exactDate,${endDate})~and${categoriesFilter}`,
            fields: 'date,amount'
        });
        const incomeRecords = incomeRecordsResponse.list || [];

        if (incomeRecords.length > 0) {
            const monthlyIncome = {};
            incomeRecords.forEach(record => {
                const month = record.date.slice(0, 7);
                if (!monthlyIncome[month]) {
                    monthlyIncome[month] = 0;
                }
                monthlyIncome[month] += parseFloat(record.amount) || 0;
            });

            const totalIncome = Object.values(monthlyIncome).reduce((sum, amount) => sum + amount, 0);
            const monthCount = Object.keys(monthlyIncome).length;
            if (monthCount > 0) {
                newEstimate = totalIncome / monthCount;
            }
        }
    }
    return newEstimate;
}

module.exports = {
    getTransactions,
    getTransactionById,
    createTransaction,
    updateTransaction,
    deleteTransaction,
    fetchTaggingRules,
    applyTaggingRules,
    processImportRow,
    bulkInsertTransactions,
    importTransactions,
    calculateMonthlyIncome,
};
