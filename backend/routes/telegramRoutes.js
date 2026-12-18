const express = require('express');
const router = express.Router();
const telegramController = require('../controllers/telegramController');
const { authenticateToken } = require('../middleware/authMiddleware');
const createRateLimiter = require('../middleware/rateLimiter');

const telegramRateLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 300,
});

// Telegram calls this endpoint directly; authenticity is checked via
// X-Telegram-Bot-Api-Secret-Token inside the controller.
router.post('/webhook', telegramRateLimiter, telegramController.receiveWebhook);

router.use(telegramRateLimiter);
// codeql[js/missing-rate-limiting] custom createRateLimiter applied above; CodeQL only recognizes express-rate-limit
router.use(authenticateToken);

router.get('/status', telegramController.getStatus);
router.post('/link-code', telegramController.createLinkCode);
router.delete('/link', telegramController.unlink);

module.exports = router;
