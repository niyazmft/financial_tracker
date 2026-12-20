const env = require('../config/env');
const logger = require('../config/logger');

const DEFAULT_PREFIX = 'fintrack:';

const createMemoryStore = () => {
    const values = new Map();
    const versions = new Map();

    const readEntry = (key) => {
        const entry = values.get(key);
        if (!entry) return null;
        if (entry.expiresAt && entry.expiresAt <= Date.now()) {
            values.delete(key);
            return null;
        }
        return entry;
    };

    return {
        async get(key) {
            const entry = readEntry(key);
            return entry ? entry.value : null;
        },
        async set(key, value, ttlMs) {
            values.set(key, {
                value,
                expiresAt: ttlMs > 0 ? Date.now() + ttlMs : 0
            });
        },
        async del(key) {
            values.delete(key);
        },
        async getNumber(key) {
            return versions.get(key) || 0;
        },
        async getNumbers(keys) {
            return keys.map((key) => versions.get(key) || 0);
        },
        async incr(key) {
            const next = (versions.get(key) || 0) + 1;
            versions.set(key, next);
            return next;
        },
        async clear() {
            values.clear();
            versions.clear();
        },
        async ping() {
            return 'PONG';
        },
        async close() {}
    };
};

const createRedisStore = ({ client, prefix }) => {
    let connectPromise = null;
    let lastWarnAt = 0;
    let retryAfter = 0;

    const warn = (message) => {
        const now = Date.now();
        if (now - lastWarnAt > 30000) {
            lastWarnAt = now;
            logger.warn(message);
        }
    };

    const ensureConnected = async () => {
        if (!client) throw new Error('Redis client is not configured');
        if (client.isReady) return client;
        if (Date.now() < retryAfter) throw new Error('Redis unavailable (backoff)');
        if (!connectPromise) {
            connectPromise = client.connect()
                .then((connected) => {
                    retryAfter = 0;
                    return connected || client;
                })
                .catch((error) => {
                    retryAfter = Date.now() + 30000;
                    warn(`Redis connection failed: ${error.message}`);
                    throw error;
                })
                .finally(() => {
                    connectPromise = null;
                });
        }
        await connectPromise;
        return client;
    };

    const withClient = async (fn, fallback) => {
        try {
            const connected = await ensureConnected();
            return await fn(connected);
        } catch (error) {
            warn(`Redis cache operation failed: ${error.message}`);
            return fallback;
        }
    };

    const fullKey = (key) => `${prefix}${key}`;
    const mget = (c, keys) => (typeof c.mGet === 'function' ? c.mGet(keys) : c.mget(keys));

    return {
        async get(key) {
            return withClient(async (c) => {
                const raw = await c.get(fullKey(key));
                if (raw === null || raw === undefined) return null;
                try {
                    return JSON.parse(raw);
                } catch {
                    return null;
                }
            }, null);
        },
        async set(key, value, ttlMs) {
            await withClient(async (c) => {
                const payload = JSON.stringify(value);
                if (ttlMs > 0) {
                    await c.set(fullKey(key), payload, { PX: ttlMs });
                } else {
                    await c.set(fullKey(key), payload);
                }
                return true;
            }, false);
        },
        async del(key) {
            await withClient((c) => c.del(fullKey(key)), 0);
        },
        async getNumber(key) {
            return withClient(async (c) => {
                const raw = await c.get(fullKey(key));
                return raw ? (parseInt(raw, 10) || 0) : 0;
            }, 0);
        },
        async getNumbers(keys) {
            if (keys.length === 0) return [];
            return withClient(async (c) => {
                const raws = await mget(c, keys.map(fullKey));
                return raws.map((raw) => (raw ? (parseInt(raw, 10) || 0) : 0));
            }, keys.map(() => 0));
        },
        async incr(key) {
            return withClient((c) => c.incr(fullKey(key)), 0);
        },
        async ping() {
            return withClient((c) => c.ping(), null);
        },
        async connect() {
            try {
                await ensureConnected();
                return client;
            } catch {
                return null;
            }
        },
        async clear() {
            // Logical clear for Redis: bump global version so old keys are ignored/expire by TTL.
            await withClient((c) => c.incr(fullKey('ver:__clear__:global')), 0);
        },
        async close() {
            if (client && client.isReady && typeof client.quit === 'function') {
                try {
                    await client.quit();
                } catch {
                    // ignore close errors
                }
            }
        }
    };
};

/**
 * Create a cache store.
 * Options are injectable for tests:
 *   createCacheStore({ backend: 'redis', client: fakeClient, prefix: 'test:' })
 */
const createCacheStore = (options = {}) => {
    const backend = String(options.backend ?? env.CACHE?.BACKEND ?? 'memory').toLowerCase();
    const redisUrl = options.redisUrl ?? env.CACHE?.REDIS_URL ?? '';
    const prefix = options.prefix ?? env.CACHE?.KEY_PREFIX ?? DEFAULT_PREFIX;

    let store = null;
    let effectiveBackend = backend;

    if (backend === 'none') {
        store = null;
    } else if (backend === 'redis') {
        try {
            let client = options.client || null;
            if (!client) {
                if (!redisUrl) throw new Error('REDIS_URL is not configured');
                const redis = require('redis');
                client = redis.createClient({
                    url: redisUrl,
                    socket: {
                        connectTimeout: 2000,
                        reconnectStrategy: (retries) => (retries > 2 ? false : Math.min(retries * 100, 1000))
                    }
                });
                client.on('error', (error) => logger.warn(`Redis client error: ${error.message}`));
            }
            store = createRedisStore({ client, prefix });
        } catch (error) {
            logger.warn(`Redis cache backend unavailable (${error.message}); falling back to in-memory cache.`);
            store = createMemoryStore();
            effectiveBackend = 'memory';
        }
    } else {
        store = createMemoryStore();
    }

    const enabled = Boolean(store);
    const globalVersionKey = (scope) => `ver:${scope}:global`;
    const userVersionKey = (scope, userId) => `ver:${scope}:user:${userId}`;

    return {
        backend: effectiveBackend,
        isEnabled: enabled,
        async get(key) {
            return enabled ? store.get(key) : null;
        },
        async set(key, value, ttlMs) {
            if (enabled) await store.set(key, value, ttlMs);
        },
        async del(key) {
            if (enabled) await store.del(key);
        },
        async getGlobalVersion(scope) {
            if (!enabled) return '0';
            return String(await store.getNumber(globalVersionKey(scope)));
        },
        async getUserVersion(scope, userId) {
            if (!enabled) return '0:0';
            const [global, user] = await store.getNumbers([
                globalVersionKey(scope),
                userVersionKey(scope, userId)
            ]);
            return `${global}:${user}`;
        },
        async bumpGlobalVersion(scope) {
            if (!enabled) return 0;
            return store.incr(globalVersionKey(scope));
        },
        async bumpUserVersion(scope, userId) {
            if (!enabled) return 0;
            return store.incr(userVersionKey(scope, userId));
        },
        async connect() {
            if (enabled && typeof store.connect === 'function') return store.connect();
            return null;
        },
        async getRedisClient() {
            if (enabled && typeof store.connect === 'function') return store.connect();
            return null;
        },
        async ping() {
            return enabled ? store.ping() : 'DISABLED';
        },
        async close() {
            if (enabled && typeof store.close === 'function') await store.close();
        }
    };
};

const defaultStore = createCacheStore();

module.exports = {
    createCacheStore,
    ...defaultStore
};
