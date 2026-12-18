const express = require('express');
const router = express.Router();
const telegramController = require('../controllers/telegramController');
const { authenticateToken } = require('../middleware/authMiddleware');

// Telegram calls this endpoint directly; authenticity is checked via
// X-Telegram-Bot-Api-Secret-Token inside the controller.
router.post('/webhook', telegramController.receiveWebhook);

router.get('/status', authenticateToken, telegramController.getStatus);
router.post('/link-code', authenticateToken, telegramController.createLinkCode);
router.delete('/link', authenticateToken, telegramController.unlink);

module.exports = router;
