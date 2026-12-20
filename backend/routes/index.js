const express = require('express');
const { createRateLimiter: rateLimit } = require('../middleware/rateLimiter');
const router = express.Router();

// Authentication middleware for securing routes
const { authenticateToken } = require('../middleware/authMiddleware');
const installmentController = require('../controllers/installmentController');

const budgetRoutes = require('./budgetRoutes');
const cashFlowRoutes = require('./cashFlowRoutes');
const installmentRoutes = require('./installmentRoutes');
const nocodbRoutes = require('./nocodbRoutes');
const reportRoutes = require('./reportRoutes');
const transactionRoutes = require('./transactionRoutes');
const userRoutes = require('./userRoutes');
const loggingController = require('../controllers/loggingController');
const taggingRulesRoutes = require('./taggingRulesRoutes');
const subscriptionRoutes = require('./subscriptionRoutes');
const savingsGoalRoutes = require('./savingsGoalRoutes');
const anomalyRoutes = require('./anomalyRoutes');
const demoDataRoutes = require('./demoDataRoutes');
const aiRoutes = require('./aiRoutes');
const telegramRoutes = require('./telegramRoutes');

const installmentPlanRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  message: { status: 'error', message: 'Too many requests, please try again later.' },
});

router.use('/api', budgetRoutes);
router.use('/api', cashFlowRoutes);
router.use('/api/installments', installmentRoutes);
router.post('/api/installment-plans', installmentPlanRateLimiter, authenticateToken, installmentController.createInstallmentPlan);
router.use('/api/nocodb', nocodbRoutes);
router.use('/api', reportRoutes);
router.use('/api/transactions', transactionRoutes);
router.use('/api', userRoutes);
router.use('/api/tagging-rules', taggingRulesRoutes);
router.use('/api/subscriptions', subscriptionRoutes);
router.use('/api/savings-goals', savingsGoalRoutes);
router.use('/api/anomalies', anomalyRoutes);
router.use('/api', demoDataRoutes);
router.use('/api/ai', aiRoutes);
router.use('/api/telegram', telegramRoutes);

const loggingRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 50,
  message: { status: 'error', message: 'Too many requests, please try again later.' },
});
router.post('/api/log-error', loggingRateLimiter, authenticateToken, loggingController.logError);

module.exports = router;
