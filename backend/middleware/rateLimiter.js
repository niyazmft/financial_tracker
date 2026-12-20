const { rateLimit } = require('express-rate-limit');
const cacheStore = require('../services/cacheStore');
const env = require('../config/env');
const logger = require('../config/logger');

let limiterCounter = 0;

const createStore = async (prefix) => {
    if ((env.CACHE.BACKEND || 'memory').toLowerCase() !== 'redis') {
        return undefined;
    }
    const client = await cacheStore.getRedisClient();
    if (!client) {
        return undefined;
    }
    try {
        const { RedisStore } = require('rate-limit-redis');
        return new RedisStore({
            sendCommand: (...args) => client.sendCommand(args),
            prefix
        });
    } catch (error) {
        logger.warn(`Redis rate-limit store unavailable (${error.message}); using in-memory limiter store.`);
        return undefined;
    }
};

/**
 * Wraps express-rate-limit with a shared Redis store when CACHE_BACKEND=redis
 * and Redis is reachable; otherwise falls back to the default in-memory store.
 * The limiter is created lazily on first request so Redis can connect at startup.
 */
const createRateLimiter = (options = {}) => {
    const prefix = `rl:${++limiterCounter}:`;
    let limiterPromise = null;

    const getLimiter = () => {
        if (!limiterPromise) {
            limiterPromise = (async () => {
                try {
                    const store = await createStore(prefix);
                    return rateLimit(store ? { ...options, store } : options);
                } catch (error) {
                    logger.warn(`Rate limiter initialization failed (${error.message}); using in-memory store.`);
                    return rateLimit(options);
                }
            })();
        }
        return limiterPromise;
    };

    return async (req, res, next) => {
        try {
            const limiter = await getLimiter();
            await limiter(req, res, next);
        } catch (error) {
            logger.warn(`Rate limiter failed (${error.message}); using in-memory store.`);
            if (!res.headersSent) {
                await rateLimit(options)(req, res, next);
            }
        }
    };
};

module.exports = { createRateLimiter };
