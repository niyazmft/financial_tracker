const express = require('express');
const { rateLimit } = require('express-rate-limit');
const anomalyController = require('../controllers/anomalyController');
const authMiddleware = require('../middleware/authMiddleware');

const router = express.Router();

const apiRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    message: { status: 'error', message: 'Too many requests, please try again later.' },
});

router.use(apiRateLimiter);
router.use(authMiddleware.authenticateToken);

router.get('/', anomalyController.getAnomalies);
router.get('/advisory', anomalyController.getIntelligenceAdvisory);

module.exports = router;
