const assert = require('assert');
const sinon = require('sinon');
const { createCacheStore } = require('../../services/cacheStore');

const createFakeRedisClient = () => {
    const data = new Map();
    const client = {
        isReady: true,
        data,
        lastSetOptions: null,
        async connect() {
            return client;
        },
        async get(key) {
            return data.has(key) ? data.get(key) : null;
        },
        async set(key, value, options) {
            data.set(key, value);
            client.lastSetOptions = options;
            return 'OK';
        },
        async del(key) {
            return data.delete(key) ? 1 : 0;
        },
        async incr(key) {
            const next = (parseInt(data.get(key), 10) || 0) + 1;
            data.set(key, String(next));
            return next;
        },
        async mGet(keys) {
            return keys.map((key) => (data.has(key) ? data.get(key) : null));
        },
        async ping() {
            return 'PONG';
        }
    };
    return client;
};

describe('cacheStore', () => {
    afterEach(() => {
        sinon.restore();
    });

    it('memory backend stores values, expires TTL and tracks versions', async () => {
        const nowStub = sinon.stub(Date, 'now');
        nowStub.returns(1000);

        const store = createCacheStore({ backend: 'memory' });
        assert.strictEqual(store.isEnabled, true);
        assert.strictEqual(store.backend, 'memory');

        await store.set('key', { a: 1 }, 500);
        assert.deepStrictEqual(await store.get('key'), { a: 1 });

        nowStub.returns(1501);
        assert.strictEqual(await store.get('key'), null);

        assert.strictEqual(await store.getUserVersion('data', 'u1'), '0:0');
        await store.bumpUserVersion('data', 'u1');
        assert.strictEqual(await store.getUserVersion('data', 'u1'), '0:1');
        assert.strictEqual(await store.getUserVersion('data', 'u2'), '0:0');

        await store.bumpGlobalVersion('data');
        assert.strictEqual(await store.getGlobalVersion('data'), '1');
        assert.strictEqual(await store.getUserVersion('data', 'u1'), '1:1');
        assert.strictEqual(await store.getUserVersion('data', 'u2'), '1:0');
    });

    it('none backend disables all cache operations', async () => {
        const store = createCacheStore({ backend: 'none' });
        assert.strictEqual(store.isEnabled, false);

        await store.set('key', { a: 1 }, 500);
        assert.strictEqual(await store.get('key'), null);
        assert.strictEqual(await store.getGlobalVersion('data'), '0');
        assert.strictEqual(await store.getUserVersion('data', 'u1'), '0:0');
        assert.strictEqual(await store.bumpUserVersion('data', 'u1'), 0);
        assert.strictEqual(await store.bumpGlobalVersion('data'), 0);
    });

    it('falls back to memory when redis is requested without a URL or client', async () => {
        const store = createCacheStore({ backend: 'redis', redisUrl: '', prefix: 'test:' });
        assert.strictEqual(store.backend, 'memory');
        assert.strictEqual(store.isEnabled, true);

        await store.set('key', 42, 1000);
        assert.strictEqual(await store.get('key'), 42);
    });

    it('redis backend serializes values, applies prefix, and shares versions', async () => {
        const client = createFakeRedisClient();
        const store = createCacheStore({ backend: 'redis', client, prefix: 'test:' });

        await store.set('key', { a: 1 }, 5000);
        assert.strictEqual(client.data.get('test:key'), JSON.stringify({ a: 1 }));
        assert.deepStrictEqual(client.lastSetOptions, { PX: 5000 });
        assert.deepStrictEqual(await store.get('key'), { a: 1 });
        assert.strictEqual(await store.get('missing'), null);

        await store.bumpUserVersion('data', 'u1');
        assert.strictEqual(client.data.get('test:ver:data:user:u1'), '1');
        assert.strictEqual(await store.getUserVersion('data', 'u1'), '0:1');

        await store.bumpGlobalVersion('data');
        assert.strictEqual(await store.getUserVersion('data', 'u1'), '1:1');
        assert.strictEqual(await store.ping(), 'PONG');
    });

    it('redis backend errors degrade gracefully without throwing', async () => {
        const failingClient = {
            isReady: true,
            async connect() {
                return failingClient;
            },
            async get() {
                throw new Error('down');
            },
            async set() {
                throw new Error('down');
            },
            async incr() {
                throw new Error('down');
            },
            async mGet() {
                throw new Error('down');
            }
        };
        const store = createCacheStore({ backend: 'redis', client: failingClient, prefix: 'test:' });

        assert.strictEqual(await store.get('key'), null);
        await store.set('key', 1, 1000);
        assert.strictEqual(await store.bumpUserVersion('data', 'u1'), 0);
        assert.strictEqual(await store.getUserVersion('data', 'u1'), '0:0');
        assert.strictEqual(await store.ping(), null);
    });
});
