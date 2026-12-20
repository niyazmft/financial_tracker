const express = require('express');
const { createRateLimiter: rateLimit } = require('../middleware/rateLimiter');
const subscriptionController = require('../controllers/subscriptionController');
const { authenticateToken } = require('../middleware/authMiddleware');
const { responseCache } = require('../middleware/responseCache');

const router = express.Router();

const apiRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    message: { status: 'error', message: 'Too many requests, please try again later.' },
});

router.use(apiRateLimiter);

router
    .route('/')
    .get(authenticateToken, responseCache(), subscriptionController.getSubscriptions)
    .post(authenticateToken, subscriptionController.createSubscription);

router
    .route('/:id')
    .patch(authenticateToken, subscriptionController.updateSubscription)
    .delete(authenticateToken, subscriptionController.deleteSubscription);

module.exports = router;
