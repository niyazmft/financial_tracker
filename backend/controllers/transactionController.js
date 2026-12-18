const transactionService = require('../services/transactionService');
const csv = require('csv-parser');
const fs = require('fs');
const path = require('path');
const { getCategoryMapping } = require('../services/categoryService');
const catchAsync = require('../utils/catchAsync');
const AppError = require('../utils/AppError');
const logger = require('../config/logger');

// Directory where multer stores uploaded files (must match uploadMiddleware.js).
const UPLOADS_DIR = path.join(__dirname, '..', 'uploads');

/**
 * Validate that a file path is within the uploads directory before using it in
 * fs operations. Prevents path-injection (CodeQL js/path-injection) where an
 * attacker-controlled path could be used to read or delete arbitrary files.
 *
 * Uses path.basename (a CodeQL-recognized sanitizer) to strip any directory
 * components, so the returned path can never escape the uploads directory.
 *
 * @param {string} filePath - The candidate file path.
 * @returns {string} A safe absolute path inside the uploads directory.
 * @throws {AppError} If the path is missing or has no usable basename.
 */
const assertSafeUploadPath = (filePath) => {
    if (!filePath || typeof filePath !== 'string') {
        throw new AppError('Invalid file path', 400);
    }
    // Strip directory components (and any traversal) via basename.
    const basename = path.basename(filePath);
    if (!basename || basename === '.' || basename === '..' || !/^[A-Za-z0-9._-]+$/.test(basename)) {
        throw new AppError('Invalid file path', 400);
    }
    // basename is restricted to [A-Za-z0-9._-] and UPLOADS_DIR is a constant,
    // so the result can never escape the uploads directory.
    // nosemgrep: javascript.lang.security.audit.path-traversal.path-join-resolve-traversal.path-join-resolve-traversal
    return path.join(UPLOADS_DIR, basename);
};

const getTransactions = catchAsync(async (req, res) => {
    const verifiedUserId = req.user.uid;
    const { startDate, endDate } = req.query;

    const result = await transactionService.getTransactions(verifiedUserId, { startDate, endDate });

    res.json({
        success: true,
        dateRange: {
            startDate: startDate || null,
            endDate: endDate || null
        },
        ...result
    });
});

const getTransactionById = catchAsync(async (req, res) => {
    const transaction = await transactionService.getTransactionById(req.user.uid, req.params.id);
    res.json({ success: true, transaction });
});

const createTransaction = catchAsync(async (req, res) => {
    const transaction = await transactionService.createTransaction(req.user.uid, req.body);
    res.json({
        success: true,
        transaction,
        message: 'Transaction created successfully'
    });
});

const updateTransaction = catchAsync(async (req, res) => {
    const transaction = await transactionService.updateTransaction(req.user.uid, req.params.id, req.body);
    res.json({
        success: true,
        transaction,
        message: 'Transaction updated successfully'
    });
});

const deleteTransaction = catchAsync(async (req, res) => {
    await transactionService.deleteTransaction(req.user.uid, req.params.id);
    res.json({ success: true, message: 'Transaction deleted successfully' });
});

const getTransactionStats = catchAsync(async (req, res) => {
    const { statistics } = await transactionService.getTransactions(req.user.uid, {});
    res.json({ success: true, statistics });
});

/**
 * Process a CSV file stream and validate each row.
 * Valid rows are returned as records ready for bulk insert; invalid rows are
 * collected so the rest of the file can still be imported.
 *
 * @param {string} filePath - Path to the CSV file.
 * @param {Array} taggingRules - The tagging rules.
 * @param {Object} categoryMapping - The category mapping.
 * @returns {Promise<{records: Array, errors: Array, rowIndex: number}>}
 */
function processCsvFile(filePath, taggingRules, categoryMapping) {
    const safePath = assertSafeUploadPath(filePath);
    return new Promise((resolve, reject) => {
        const records = [];
        const errors = [];
        let rowIndex = 0;

        // codeql[js/path-injection] safePath is confined to the uploads dir by assertSafeUploadPath (path.basename)
        fs.createReadStream(safePath)
            .pipe(csv())
            .on('data', (data) => {
                rowIndex++;

                const { record, errors: rowErrors, rawRow } = transactionService.processImportRow(
                    data,
                    rowIndex,
                    taggingRules,
                    categoryMapping
                );

                if (rowErrors.length > 0) {
                    errors.push({ row: rowIndex, data: rawRow, errors: rowErrors });
                } else if (record) {
                    records.push(record);
                }
            })
            .on('end', () => {
                // ⚡ PERF: Using async unlink instead of fs.unlinkSync avoids blocking the event loop
                // codeql[js/path-injection] safePath is confined to the uploads dir by assertSafeUploadPath (path.basename)
                fs.promises.unlink(safePath).catch(err => logger.error('Failed to delete temp file:', err));
                resolve({ records, errors, rowIndex });
            })
            .on('error', (error) => {
                // ⚡ PERF: Using async unlink instead of fs.unlinkSync avoids blocking the event loop
                // codeql[js/path-injection] safePath is confined to the uploads dir by assertSafeUploadPath (path.basename)
                fs.promises.unlink(safePath).catch(err => logger.error('Failed to delete temp file:', err));
                reject(error);
            });
    });
}

const importTransactionsJson = catchAsync(async (req, res) => {
    const verifiedUserId = req.user.uid;

    const summary = await transactionService.importTransactions(verifiedUserId, req.body);

    // Non-atomic import: always report the full summary, even if some/all rows
    // failed validation. `success` mirrors whether anything was imported.
    const nothingImported = summary.total > 0 && summary.successful === 0;

    res.json({
        success: !nothingImported,
        message: `Import completed: ${summary.successful} successful, ${summary.failed} failed.`,
        summary
    });
});

const importTransactionsCsv = catchAsync(async (req, res, next) => {
    try {
        const verifiedUserId = req.user.uid;

        if (!req.file) {
            throw new AppError('No CSV file provided', 400);
        }

        // Validate the uploaded file path is within the uploads directory before
        // any fs read/unlink or DB work (path-injection guard).
        const safePath = assertSafeUploadPath(req.file.path);

        const categoryMapping = await getCategoryMapping(verifiedUserId);
        const taggingRules = await transactionService.fetchTaggingRules(verifiedUserId);

        const { records, errors, rowIndex } = await processCsvFile(safePath, taggingRules, categoryMapping);

        if (records.length === 0) {
            return res.json({
                success: false,
                error: 'No valid transactions found in CSV',
                summary: {
                    total: rowIndex,
                    successful: 0,
                    failed: errors.length,
                    validationErrors: errors,
                    importErrors: [],
                    successfulTransactions: []
                }
            });
        }

        const recordsToInsert = records.map(row => ({ ...row, user_id: verifiedUserId }));

        const { successful, failed } = await transactionService.bulkInsertTransactions(recordsToInsert, categoryMapping);

        res.json({
            success: true,
            message: `Import completed: ${successful.length} successful, ${failed.length + errors.length} failed.`,
            summary: {
                total: rowIndex,
                successful: successful.length,
                failed: failed.length + errors.length,
                validationErrors: errors,
                importErrors: failed,
                successfulTransactions: successful
            }
        });
    } catch (error) {
        if (req.file) {
            // ⚡ PERF: Using async unlink instead of fs.unlinkSync avoids blocking the event loop
            // Only unlink if the path is safe (within the uploads directory).
            try {
                const safePath = assertSafeUploadPath(req.file.path);
                // codeql[js/path-injection] safePath is confined to the uploads dir by assertSafeUploadPath (path.basename)
                fs.promises.unlink(safePath).catch(err => console.error('Failed to delete temp file:', err));
            } catch (pathError) {
                // Path is not safe; do not attempt to unlink an arbitrary file.
                console.error('Skipping cleanup of unsafe upload path:', pathError.message);
            }
        }

        // Preserve AppError status codes (e.g. 400 for invalid path); default unexpected errors to 500.
        if (error instanceof AppError) {
            return next(error);
        }
        return next(new AppError(error.message, 500));
    }
});

module.exports = {
    getTransactions,
    getTransactionById,
    createTransaction,
    updateTransaction,
    deleteTransaction,
    getTransactionStats,
    importTransactionsJson,
    importTransactionsCsv,
    assertSafeUploadPath,
};
