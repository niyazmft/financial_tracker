const express = require('express');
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
const createRateLimiter = require('../middleware/rateLimiter');
const taggingRulesRoutes = require('./taggingRulesRoutes');
const subscriptionRoutes = require('./subscriptionRoutes');
const savingsGoalRoutes = require('./savingsGoalRoutes');
const anomalyRoutes = require('./anomalyRoutes');
const demoDataRoutes = require('./demoDataRoutes');
const aiRoutes = require('./aiRoutes');
const telegramRoutes = require('./telegramRoutes');

router.use('/api', budgetRoutes);
router.use('/api', cashFlowRoutes);
router.use('/api/installments', installmentRoutes);
router.post('/api/installment-plans', authenticateToken, installmentController.createInstallmentPlan);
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

const loggingRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 50 // limit each IP to 50 logging requests per windowMs
});
router.post('/api/log-error', authenticateToken, loggingRateLimiter, loggingController.logError);

module.exports = router;