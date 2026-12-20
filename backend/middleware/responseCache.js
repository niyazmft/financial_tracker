/**
 * Response cache for read-heavy GET API endpoints.
 *
 * Uses the shared cache store (memory by default, Redis when CACHE_BACKEND=redis)
 * with per-user/global version keys so mutations invalidate cached responses
 * across all instances immediately.
 */

const env = require('../config/env');
const cacheStore = require('../services/cacheStore');

const configuredTtl = Number(env.RESPONSE_CACHE_TTL_MS);
const DEFAULT_TTL_MS = Number.isFinite(configuredTtl) ? configuredTtl : 45 * 1000;

const responseCache = (ttlMs = DEFAULT_TTL_MS) => async (req, res, next) => {
    if (!Number.isFinite(ttlMs) || ttlMs <= 0 || !cacheStore.isEnabled) {
        return next();
    }

    if ((req.method || 'GET').toUpperCase() !== 'GET') {
        return next();
    }

    const userId = req.user && req.user.uid;
    if (!userId) {
        return next();
    }

    try {
        const version = await cacheStore.getUserVersion('data', userId);
        const cacheKey = `resp:${userId}:${version}:${req.originalUrl}`;
        const cached = await cacheStore.get(cacheKey);

        if (cached && cached.expiresAt > Date.now()) {
            res.set('X-Cache', 'HIT');
            res.set('Cache-Control', 'private, no-cache');
            return res.status(cached.statusCode).json(cached.body);
        }

        res.set('X-Cache', 'MISS');
        res.set('Cache-Control', 'private, no-cache');

        const originalJson = res.json.bind(res);
        res.json = (body) => {
            if (res.statusCode >= 200 && res.statusCode < 300) {
                void cacheStore.set(
                    cacheKey,
                    { statusCode: res.statusCode, body, expiresAt: Date.now() + ttlMs },
                    ttlMs
                );
            }
            return originalJson(body);
        };

        return next();
    } catch {
        return next();
    }
};

const invalidateUserCache = (req, res, next) => {
    const method = (req.method || 'GET').toUpperCase();
    if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
        return next();
    }

    res.on('finish', () => {
        if (res.statusCode < 200 || res.statusCode >= 400) return;
        const userId = req.user && req.user.uid;
        if (userId) {
            void cacheStore.bumpUserVersion('data', userId);
        } else {
            // Unauthenticated mutations (e.g. Telegram webhook) may affect any user's data.
            void cacheStore.bumpGlobalVersion('data');
        }
    });

    return next();
};

const defaultApiCacheControl = (req, res, next) => {
    if ((req.method || 'GET').toUpperCase() === 'GET' && !res.getHeader('Cache-Control')) {
        res.set('Cache-Control', 'private, no-cache');
    }
    return next();
};

const clearResponseCache = () => cacheStore.bumpGlobalVersion('data');

module.exports = {
    responseCache,
    invalidateUserCache,
    defaultApiCacheControl,
    clearResponseCache,
    DEFAULT_TTL_MS
};
