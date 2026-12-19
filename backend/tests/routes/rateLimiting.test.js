const assert = require('assert');
const express = require('express');
const aiRoutes = require('../../routes/aiRoutes');
const demoDataRoutes = require('../../routes/demoDataRoutes');
const telegramRoutes = require('../../routes/telegramRoutes');

// Minimal error handler so unauthenticated requests return 401 without logging.
const handleError = (err, req, res, _next) => {
    res.status(err.statusCode || 500).json({ status: 'error', message: err.message });
};

const startServer = (mountPath, router) => new Promise((resolve) => {
    const app = express();
    app.use(express.json());
    app.use(mountPath, router);
    app.use(handleError);
    const server = app.listen(0, '127.0.0.1', () => resolve(server));
});

const stopServer = (server) => new Promise((resolve) => server.close(resolve));

const sendRequests = async (url, count) => {
    for (let i = 0; i < count; i += 1) {
        const response = await fetch(url);
        assert.notStrictEqual(response.status, 429, `request ${i + 1} was unexpectedly rate limited`);
        await response.arrayBuffer();
    }
    return fetch(url);
};

describe('Route rate limiting', () => {
    it('rate limits AI routes after 60 requests per IP per window', async function () {
        this.timeout(15000);
        const server = await startServer('/api/ai', aiRoutes);
        try {
            const { port } = server.address();
            const response = await sendRequests(`http://127.0.0.1:${port}/api/ai/status`, 60);
            assert.strictEqual(response.status, 429);
            assert.deepStrictEqual(await response.json(), {
                status: 'error',
                message: 'Too many requests, please try again later.'
            });
        } finally {
            await stopServer(server);
        }
    });

    it('rate limits demo data routes after 30 requests per IP per window', async function () {
        this.timeout(15000);
        const server = await startServer('/api', demoDataRoutes);
        try {
            const { port } = server.address();
            const response = await sendRequests(`http://127.0.0.1:${port}/api/demo-data`, 30);
            assert.strictEqual(response.status, 429);
            assert.deepStrictEqual(await response.json(), {
                status: 'error',
                message: 'Too many requests, please try again later.'
            });
        } finally {
            await stopServer(server);
        }
    });

    it('rate limits Telegram routes after 300 requests per IP per window', async function () {
        this.timeout(15000);
        const server = await startServer('/api/telegram', telegramRoutes);
        try {
            const { port } = server.address();
            const response = await sendRequests(`http://127.0.0.1:${port}/api/telegram/status`, 300);
            assert.strictEqual(response.status, 429);
            assert.deepStrictEqual(await response.json(), {
                status: 'error',
                message: 'Too many requests, please try again later.'
            });
        } finally {
            await stopServer(server);
        }
    });
});
