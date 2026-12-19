const express = require('express');
const { rateLimit } = require('express-rate-limit');
const router = express.Router();
const budgetController = require('../controllers/budgetController');
const { authenticateToken } = require('../middleware/authMiddleware');

const apiRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    message: { status: 'error', message: 'Too many requests, please try again later.' },
});

router.use(apiRateLimiter);

router.post('/proxy/budgets', authenticateToken, budgetController.createBudget);
router.patch('/proxy/budgets/:id', authenticateToken, budgetController.updateBudget);
router.delete('/proxy/budgets/:id', authenticateToken, budgetController.deleteBudget);
router.get('/budgets/active', authenticateToken, budgetController.getActiveBudgets);

module.exports = router;
