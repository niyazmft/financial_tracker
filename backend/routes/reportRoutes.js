const express = require('express');
const { rateLimit } = require('express-rate-limit');
const router = express.Router();
const reportController = require('../controllers/reportController');
const { authenticateToken } = require('../middleware/authMiddleware');

const apiRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    message: { status: 'error', message: 'Too many requests, please try again later.' },
});

router.use(apiRateLimiter);

router.get('/salary/last-month', authenticateToken, reportController.getLastMonthSalary);
router.get('/spending/monthly-data', authenticateToken, reportController.getMonthlySpending);
router.get('/spending/categories', authenticateToken, reportController.getCategorySpending);
router.get('/salary/custom-range', authenticateToken, reportController.getCustomRangeSalary);

module.exports = router;
