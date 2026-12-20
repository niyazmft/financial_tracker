const express = require('express');
const { createRateLimiter: rateLimit } = require('../middleware/rateLimiter');
const taggingRulesController = require('../controllers/taggingRulesController');
const { authenticateToken } = require('../middleware/authMiddleware');

const router = express.Router();

const apiRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    message: { status: 'error', message: 'Too many requests, please try again later.' },
});

router.use(apiRateLimiter);

router
    .route('/')
    .get(authenticateToken, taggingRulesController.getRules)
    .post(authenticateToken, taggingRulesController.createRule);

router
    .route('/:id')
    .patch(authenticateToken, taggingRulesController.updateRule)
    .delete(authenticateToken, taggingRulesController.deleteRule);

module.exports = router;
