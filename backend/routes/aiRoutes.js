const express = require('express');
const { createRateLimiter: rateLimit } = require('../middleware/rateLimiter');
const router = express.Router();
const aiController = require('../controllers/aiController');
const { authenticateToken } = require('../middleware/authMiddleware');

const aiRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 60,
    message: { status: 'error', message: 'Too many requests, please try again later.' },
});

router.use(aiRateLimiter);
router.use(authenticateToken);

router.get('/status', aiController.getStatus);
router.post('/csv-mapping', aiController.mapCsvColumns);
router.post('/suggest-categories', aiController.suggestCategories);
router.post('/ask', aiController.ask);
router.post('/budget-draft', aiController.draftBudgets);
router.post('/parse-expense', aiController.parseExpense);

module.exports = router;
