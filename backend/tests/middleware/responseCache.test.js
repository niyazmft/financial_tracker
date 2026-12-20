const assert = require('assert');
const sinon = require('sinon');
const { EventEmitter } = require('events');
const {
    responseCache,
    invalidateUserCache,
    defaultApiCacheControl,
    clearResponseCache,
    DEFAULT_TTL_MS
} = require('../../middleware/responseCache');

const createRes = () => {
    const headers = {};
    const res = {
        statusCode: 200,
        body: undefined,
        set: sinon.spy((key, value) => {
            headers[key] = value;
            return res;
        }),
        getHeader: (key) => headers[key],
        status: sinon.spy(function status(code) {
            this.statusCode = code;
            return this;
        }),
        json: sinon.spy(function json(body) {
            this.body = body;
            return this;
        })
    };
    return res;
};

describe('responseCache middleware', () => {
    beforeEach(() => {
        clearResponseCache();
    });

    afterEach(() => {
        sinon.restore();
    });

    it('caches the first GET response and serves the second from memory', async () => {
        const middleware = responseCache(10000);
        const req1 = { method: 'GET', user: { uid: 'user-1' }, originalUrl: '/api/anomalies' };
        const res1 = createRes();
        const next1 = sinon.spy();

        await middleware(req1, res1, next1);
        assert.ok(next1.calledOnce);
        assert.strictEqual(res1.getHeader('X-Cache'), 'MISS');
        assert.strictEqual(res1.getHeader('Cache-Control'), 'private, no-cache');

        res1.json({ success: true, anomalies: [] });

        const req2 = { method: 'GET', user: { uid: 'user-1' }, originalUrl: '/api/anomalies' };
        const res2 = createRes();
        const next2 = sinon.spy();

        await middleware(req2, res2, next2);

        assert.strictEqual(next2.called, false);
        assert.strictEqual(res2.getHeader('X-Cache'), 'HIT');
        assert.strictEqual(res2.status.calledOnceWith(200), true);
        assert.deepStrictEqual(res2.body, { success: true, anomalies: [] });
    });

    it('keeps caches isolated per user', async () => {
        const middleware = responseCache(10000);
        const res1 = createRes();
        await middleware({ method: 'GET', user: { uid: 'user-1' }, originalUrl: '/api/x' }, res1, sinon.spy());
        res1.json({ user: 1 });

        const res2 = createRes();
        const next2 = sinon.spy();
        await middleware({ method: 'GET', user: { uid: 'user-2' }, originalUrl: '/api/x' }, res2, next2);

        assert.ok(next2.calledOnce);
        assert.strictEqual(res2.getHeader('X-Cache'), 'MISS');
    });

    it('expires cached entries after the TTL', async () => {
        const nowStub = sinon.stub(Date, 'now');
        nowStub.returns(1000);

        const middleware = responseCache(10000);
        const res1 = createRes();
        await middleware({ method: 'GET', user: { uid: 'user-1' }, originalUrl: '/api/x' }, res1, sinon.spy());
        res1.json({ ok: true });

        nowStub.returns(1000 + 10001);

        const res2 = createRes();
        const next2 = sinon.spy();
        await middleware({ method: 'GET', user: { uid: 'user-1' }, originalUrl: '/api/x' }, res2, next2);

        assert.ok(next2.calledOnce);
        assert.strictEqual(res2.getHeader('X-Cache'), 'MISS');
    });

    it('does not cache unauthenticated requests', async () => {
        const middleware = responseCache();
        const res = createRes();
        const next = sinon.spy();

        await middleware({ method: 'GET', originalUrl: '/api/x' }, res, next);

        assert.ok(next.calledOnce);
        assert.strictEqual(res.set.called, false);
    });

    it('clears a user cache after a successful mutating request', async () => {
        const middleware = responseCache(10000);
        const res1 = createRes();
        await middleware({ method: 'GET', user: { uid: 'user-1' }, originalUrl: '/api/x' }, res1, sinon.spy());
        res1.json({ ok: true });

        const mutationRes = new EventEmitter();
        mutationRes.statusCode = 200;
        const next = sinon.spy();
        invalidateUserCache({ method: 'POST', user: { uid: 'user-1' } }, mutationRes, next);
        assert.ok(next.calledOnce);
        mutationRes.emit('finish');

        const res2 = createRes();
        const next2 = sinon.spy();
        await middleware({ method: 'GET', user: { uid: 'user-1' }, originalUrl: '/api/x' }, res2, next2);

        assert.ok(next2.calledOnce);
        assert.strictEqual(res2.getHeader('X-Cache'), 'MISS');
    });

    it('clears all user caches after a successful unauthenticated mutation', async () => {
        const middleware = responseCache(10000);
        const res1 = createRes();
        await middleware({ method: 'GET', user: { uid: 'user-1' }, originalUrl: '/api/x' }, res1, sinon.spy());
        res1.json({ ok: true });

        const mutationRes = new EventEmitter();
        mutationRes.statusCode = 200;
        invalidateUserCache({ method: 'POST' }, mutationRes, sinon.spy());
        mutationRes.emit('finish');

        const res2 = createRes();
        const next2 = sinon.spy();
        await middleware({ method: 'GET', user: { uid: 'user-1' }, originalUrl: '/api/x' }, res2, next2);

        assert.ok(next2.calledOnce);
        assert.strictEqual(res2.getHeader('X-Cache'), 'MISS');
    });

    it('does not clear cache when a mutation fails', async () => {
        const middleware = responseCache(10000);
        const res1 = createRes();
        await middleware({ method: 'GET', user: { uid: 'user-1' }, originalUrl: '/api/x' }, res1, sinon.spy());
        res1.json({ ok: true });

        const mutationRes = new EventEmitter();
        mutationRes.statusCode = 500;
        invalidateUserCache({ method: 'POST', user: { uid: 'user-1' } }, mutationRes, sinon.spy());
        mutationRes.emit('finish');

        const res2 = createRes();
        const next2 = sinon.spy();
        await middleware({ method: 'GET', user: { uid: 'user-1' }, originalUrl: '/api/x' }, res2, next2);

        assert.strictEqual(next2.called, false);
        assert.strictEqual(res2.getHeader('X-Cache'), 'HIT');
    });

    it('sets a private no-cache default only when Cache-Control is absent', () => {
        const res = createRes();
        defaultApiCacheControl({ method: 'GET' }, res, sinon.spy());
        assert.strictEqual(res.getHeader('Cache-Control'), 'private, no-cache');

        const existingRes = createRes();
        existingRes.set('Cache-Control', 'private, max-age=30');
        defaultApiCacheControl({ method: 'GET' }, existingRes, sinon.spy());
        assert.strictEqual(existingRes.getHeader('Cache-Control'), 'private, max-age=30');

        const postRes = createRes();
        defaultApiCacheControl({ method: 'POST' }, postRes, sinon.spy());
        assert.strictEqual(postRes.getHeader('Cache-Control'), undefined);
    });

    it('exposes a 45 second default TTL', () => {
        assert.strictEqual(DEFAULT_TTL_MS, 45000);
    });

    it('disables caching when ttlMs is 0', async () => {
        const middleware = responseCache(0);
        const res1 = createRes();
        const next1 = sinon.spy();

        await middleware({ method: 'GET', user: { uid: 'user-1' }, originalUrl: '/api/x' }, res1, next1);
        assert.ok(next1.calledOnce);
        assert.strictEqual(res1.set.called, false);
        res1.json({ ok: true });

        const res2 = createRes();
        const next2 = sinon.spy();
        await middleware({ method: 'GET', user: { uid: 'user-1' }, originalUrl: '/api/x' }, res2, next2);
        assert.ok(next2.calledOnce);
        assert.strictEqual(res2.set.called, false);
    });
});
