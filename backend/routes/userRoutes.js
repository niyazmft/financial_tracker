const express = require('express');
const { createRateLimiter: rateLimit } = require('../middleware/rateLimiter');
const router = express.Router();
const userController = require('../controllers/userController');
const { authenticateToken } = require('../middleware/authMiddleware');

const apiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 300,
  message: { status: 'error', message: 'Too many requests, please try again later.' },
});

const passwordResetRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 5,
  message: { status: 'error', message: 'Too many requests, please try again later.' },
});

router.use(apiRateLimiter);

router.get('/firebase-config', userController.getFirebaseConfig);
router.get('/proxy/image', userController.proxyProfileImage); // Publicly accessible but domain-restricted
router.post('/request-password-reset', passwordResetRateLimiter, userController.requestPasswordReset); // Public
router.post('/send-welcome-email', authenticateToken, userController.sendWelcomeEmail); // New route
router.get('/user-settings', authenticateToken, userController.getUserSettings); // New route
router.put('/user-settings', authenticateToken, userController.updateUserSettings); // New route
router.get('/proxy/monthly-income-estimate/recalculate', authenticateToken, userController.recalculateMonthlyIncomeEstimate);

module.exports = router;
