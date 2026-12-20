const express = require('express');
const { createRateLimiter: rateLimit } = require('../middleware/rateLimiter');
const anomalyController = require('../controllers/anomalyController');
const authMiddleware = require('../middleware/authMiddleware');
const { responseCache } = require('../middleware/responseCache');

const router = express.Router();

const apiRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    message: { status: 'error', message: 'Too many requests, please try again later.' },
});

router.use(apiRateLimiter);
router.use(authMiddleware.authenticateToken);

router.get('/', responseCache(), anomalyController.getAnomalies);
router.get('/advisory', responseCache(), anomalyController.getIntelligenceAdvisory);

module.exports = router;
