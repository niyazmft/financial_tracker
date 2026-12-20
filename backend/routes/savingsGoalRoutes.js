const express = require('express');
const { createRateLimiter: rateLimit } = require('../middleware/rateLimiter');
const savingsGoalController = require('../controllers/savingsGoalController');
const { authenticateToken } = require('../middleware/authMiddleware');
const { responseCache } = require('../middleware/responseCache');

const router = express.Router();

const apiRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    message: { status: 'error', message: 'Too many requests, please try again later.' },
});

router.use(apiRateLimiter);
router.use(authenticateToken); // Protect all routes

router
    .route('/')
    .get(responseCache(), savingsGoalController.getGoals)
    .post(savingsGoalController.createGoal);

router
    .route('/:id')
    .patch(savingsGoalController.updateGoal)
    .delete(savingsGoalController.deleteGoal);

module.exports = router;
