const express = require('express');
const { rateLimit } = require('express-rate-limit');
const router = express.Router();
const cashFlowController = require('../controllers/cashFlowController');
const { authenticateToken } = require('../middleware/authMiddleware');

const apiRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    message: { status: 'error', message: 'Too many requests, please try again later.' },
});

router.use(apiRateLimiter);

router.get('/proxy/cash-flow-warnings', authenticateToken, cashFlowController.getCashFlowWarnings);
router.get('/cash-flow-forecast', authenticateToken, cashFlowController.getCashFlowForecast);

module.exports = router;
