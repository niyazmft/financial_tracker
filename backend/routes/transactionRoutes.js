const express = require('express');
const { createRateLimiter: rateLimit } = require('../middleware/rateLimiter');
const router = express.Router();
const transactionController = require('../controllers/transactionController');
const upload = require('../middleware/uploadMiddleware');
const { authenticateToken } = require('../middleware/authMiddleware');
const { responseCache } = require('../middleware/responseCache');

const apiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  message: { status: 'error', message: 'Too many requests, please try again later.' },
});

// Imports are heavy (file system access + bulk DB writes), so rate-limit them
// more tightly than normal API traffic.
const importRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  message: { status: 'error', message: 'Too many requests, please try again later.' },
});

// Apply rate limiting and authentication middleware to all routes
router.use(apiRateLimiter);
router.use(authenticateToken);

router.get('/', responseCache(), transactionController.getTransactions);
router.get('/stats', responseCache(), transactionController.getTransactionStats);
router.get('/:id', transactionController.getTransactionById);
router.post('/', transactionController.createTransaction);
router.put('/:id', transactionController.updateTransaction);
router.delete('/:id', transactionController.deleteTransaction);
router.post('/import-json', importRateLimiter, transactionController.importTransactionsJson);
router.post('/import', importRateLimiter, upload.single('csvFile'), transactionController.importTransactionsCsv);

module.exports = router;
