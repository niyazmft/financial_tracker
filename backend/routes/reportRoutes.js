const express = require('express');
const { createRateLimiter: rateLimit } = require('../middleware/rateLimiter');
const router = express.Router();
const reportController = require('../controllers/reportController');
const { authenticateToken } = require('../middleware/authMiddleware');
const { responseCache } = require('../middleware/responseCache');

const apiRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    message: { status: 'error', message: 'Too many requests, please try again later.' },
});

router.use(apiRateLimiter);

router.get('/salary/last-month', authenticateToken, responseCache(), reportController.getLastMonthSalary);
router.get('/spending/monthly-data', authenticateToken, responseCache(), reportController.getMonthlySpending);
router.get('/spending/categories', authenticateToken, responseCache(), reportController.getCategorySpending);
router.get('/salary/custom-range', authenticateToken, responseCache(), reportController.getCustomRangeSalary);

module.exports = router;
