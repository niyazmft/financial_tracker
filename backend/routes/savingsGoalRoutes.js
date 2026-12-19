const express = require('express');
const { rateLimit } = require('express-rate-limit');
const savingsGoalController = require('../controllers/savingsGoalController');
const { authenticateToken } = require('../middleware/authMiddleware');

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
    .get(savingsGoalController.getGoals)
    .post(savingsGoalController.createGoal);

router
    .route('/:id')
    .patch(savingsGoalController.updateGoal)
    .delete(savingsGoalController.deleteGoal);

module.exports = router;
