const telegramService = require('../services/telegramService');
const telegramStore = require('../services/telegramStore');
const env = require('../config/env');
const logger = require('../config/logger');
const catchAsync = require('../utils/catchAsync');
const AppError = require('../utils/AppError');

const getStatus = catchAsync(async (req, res) => {
    res.json({
        success: true,
        configured: telegramService.isEnabled(),
        botUsername: env.TELEGRAM.BOT_USERNAME || null,
        ...telegramStore.getStatus(req.user.uid),
    });
});

const createLinkCode = catchAsync(async (req, res, next) => {
    if (!telegramService.isEnabled()) {
        return next(new AppError('Telegram bot is not configured on this server.', 503));
    }

    const { code, expiresInMinutes } = telegramStore.createLinkCode(req.user.uid);
    res.json({
        success: true,
        code,
        expiresInMinutes,
        botUsername: env.TELEGRAM.BOT_USERNAME || null,
    });
});

const unlink = catchAsync(async (req, res) => {
    const removed = telegramStore.unlinkUser(req.user.uid);
    res.json({ success: true, removed });
});

const receiveWebhook = catchAsync(async (req, res, next) => {
    const secret = env.TELEGRAM.WEBHOOK_SECRET;
    if (secret && req.headers['x-telegram-bot-api-secret-token'] !== secret) {
        return next(new AppError('Unauthorized webhook.', 401));
    }

    if (!telegramService.isEnabled()) {
        return res.json({ ok: true });
    }

    // Acknowledge immediately; Telegram retries if we take too long.
    telegramService.handleUpdate(req.body).catch(error => {
        logger.error('Telegram webhook handling failed:', error.message);
    });

    res.json({ ok: true });
});

module.exports = {
    getStatus,
    createLinkCode,
    unlink,
    receiveWebhook,
};
