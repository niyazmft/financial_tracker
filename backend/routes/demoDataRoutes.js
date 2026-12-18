const express = require('express');
const router = express.Router();
const demoDataController = require('../controllers/demoDataController');
const { authenticateToken } = require('../middleware/authMiddleware');
const createRateLimiter = require('../middleware/rateLimiter');

const demoDataRateLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 30,
});

router.use(demoDataRateLimiter);
router.use(authenticateToken); // codeql[js/missing-rate-limiting] custom createRateLimiter applied above; CodeQL only recognizes express-rate-limit

router.post('/demo-data', demoDataController.seedDemoData);
router.delete('/demo-data', demoDataController.clearDemoData);

module.exports = router;
