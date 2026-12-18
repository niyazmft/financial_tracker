const express = require('express');
const router = express.Router();
const aiController = require('../controllers/aiController');
const { authenticateToken } = require('../middleware/authMiddleware');
const createRateLimiter = require('../middleware/rateLimiter');

router.use(authenticateToken);

const aiRateLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 60,
});

router.get('/status', aiController.getStatus);
router.post('/csv-mapping', aiRateLimiter, aiController.mapCsvColumns);
router.post('/suggest-categories', aiRateLimiter, aiController.suggestCategories);
router.post('/ask', aiRateLimiter, aiController.ask);
router.post('/budget-draft', aiRateLimiter, aiController.draftBudgets);
router.post('/parse-expense', aiRateLimiter, aiController.parseExpense);

module.exports = router;
