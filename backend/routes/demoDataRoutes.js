const express = require('express');
const { createRateLimiter: rateLimit } = require('../middleware/rateLimiter');
const router = express.Router();
const demoDataController = require('../controllers/demoDataController');
const { authenticateToken } = require('../middleware/authMiddleware');

const demoDataRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    message: { status: 'error', message: 'Too many requests, please try again later.' },
});

router.use(demoDataRateLimiter);
router.use(authenticateToken);

router.post('/demo-data', demoDataController.seedDemoData);
router.delete('/demo-data', demoDataController.clearDemoData);

module.exports = router;
