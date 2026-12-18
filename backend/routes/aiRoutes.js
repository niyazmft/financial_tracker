const express = require('express');
const router = express.Router();
const aiController = require('../controllers/aiController');
const { authenticateToken } = require('../middleware/authMiddleware');
const createRateLimiter = require('../middleware/rateLimiter');

const aiRateLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 60,
});

router.use(aiRateLimiter);
// codeql[js/missing-rate-limiting] custom createRateLimiter applied above; CodeQL only recognizes express-rate-limit
router.use(authenticateToken);

router.get('/status', aiController.getStatus);
router.post('/csv-mapping', aiController.mapCsvColumns);
router.post('/suggest-categories', aiController.suggestCategories);
router.post('/ask', aiController.ask);
router.post('/budget-draft', aiController.draftBudgets);
router.post('/parse-expense', aiController.parseExpense);

module.exports = router;
