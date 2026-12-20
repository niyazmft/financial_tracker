const express = require('express');
const { createRateLimiter: rateLimit } = require('../middleware/rateLimiter');
const router = express.Router();
const telegramController = require('../controllers/telegramController');
const { authenticateToken } = require('../middleware/authMiddleware');

const telegramRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    message: { status: 'error', message: 'Too many requests, please try again later.' },
});

// Telegram calls this endpoint directly; authenticity is checked via
// X-Telegram-Bot-Api-Secret-Token inside the controller.
router.post('/webhook', telegramRateLimiter, telegramController.receiveWebhook);

router.use(telegramRateLimiter);
router.use(authenticateToken);

router.get('/status', telegramController.getStatus);
router.post('/link-code', telegramController.createLinkCode);
router.delete('/link', telegramController.unlink);

module.exports = router;
