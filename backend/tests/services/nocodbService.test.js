const assert = require('assert');
const sinon = require('sinon');
const proxyquire = require('proxyquire');
const axios = require('axios');
const nocodbService = require('../../services/nocodbService');

describe('nocodbService.getRecordById', () => {
    afterEach(() => {
        sinon.restore();
    });

    it('rejects identifiers that could alter the request URL', async () => {
        await assert.rejects(() => nocodbService.getRecordById('table_1', '../../etc/passwd'));
        await assert.rejects(() => nocodbService.getRecordById('table_1', 'abc?redirect=http://evil.test'));
        await assert.rejects(() => nocodbService.getRecordById('bad/table', '1'));
        await assert.rejects(() => nocodbService.getRecordById('table_1', ''));
    });

    it('requests a valid record path for safe identifiers', async () => {
        const getStub = sinon.stub(axios, 'get').resolves({ data: { Id: 1 } });

        const result = await nocodbService.getRecordById('table_1', 'rec-42');

        assert.deepStrictEqual(result, { Id: 1 });
        assert.ok(getStub.calledOnce);
        const [url] = getStub.firstCall.args;
        assert.ok(url.includes('/api/v2/tables/table_1/records/rec-42'));
    });
});

describe('nocodbService retry and timeout handling', () => {
    afterEach(() => {
        sinon.restore();
    });

    it('retries once after a retryable timeout and returns the retried response', async () => {
        const timeoutError = Object.assign(new Error('timeout of 15000ms exceeded'), { code: 'ECONNABORTED' });
        const getStub = sinon.stub(axios, 'get');
        getStub.onFirstCall().rejects(timeoutError);
        getStub.onSecondCall().resolves({ data: { list: [{ Id: 1 }] } });

        const result = await nocodbService.getRecords('table_1', { limit: 1 });

        assert.deepStrictEqual(result, { list: [{ Id: 1 }] });
        assert.strictEqual(getStub.callCount, 2);
        assert.strictEqual(getStub.firstCall.args[1].timeout, 15000);
    });

    it('does not retry non-retryable 4xx responses', async () => {
        const error = Object.assign(new Error('Bad Request'), { response: { status: 400 } });
        const getStub = sinon.stub(axios, 'get').rejects(error);

        await assert.rejects(() => nocodbService.getRecords('table_1', { limit: 1 }), /Bad Request/);
        assert.strictEqual(getStub.callCount, 1);
    });
});

describe('nocodbService environment configuration', () => {
    afterEach(() => {
        sinon.restore();
    });

    it('uses standard DNS with keep-alive agents when NOCODB_RESOLVE_IP is empty', async () => {
        const defaultService = proxyquire('../../services/nocodbService', {
            '../config/env': {
                NOCODB: {
                    API_URL: 'https://nocodb.example.test',
                    API_TOKEN: 'test-token',
                    TIMEOUT_MS: 12000,
                    RESOLVE_IP: ''
                }
            }
        });
        const getStub = sinon.stub(axios, 'get').resolves({ data: { list: [] } });

        await defaultService.getRecords('table_1', { limit: 1 });

        const opts = getStub.firstCall.args[1];
        assert.strictEqual(opts.timeout, 12000);
        assert.ok(opts.httpsAgent);
        assert.ok(opts.httpAgent);
        assert.strictEqual(opts.httpsAgent.options.keepAlive, true);
        assert.strictEqual(opts.httpsAgent.options.lookup, undefined);
    });

    it('opt-in pins the configured NocoDB hostname to NOCODB_RESOLVE_IP', async () => {
        const pinnedService = proxyquire('../../services/nocodbService', {
            '../config/env': {
                NOCODB: {
                    API_URL: 'https://nocodb.example.test',
                    API_TOKEN: 'test-token',
                    TIMEOUT_MS: 5000,
                    RESOLVE_IP: '203.0.113.10'
                }
            }
        });
        const getStub = sinon.stub(axios, 'get').resolves({ data: { list: [] } });

        await pinnedService.getRecords('table_1', { limit: 1 });

        const opts = getStub.firstCall.args[1];
        assert.strictEqual(opts.timeout, 5000);
        assert.ok(opts.httpsAgent);
        const lookup = opts.httpsAgent.options.lookup;
        assert.strictEqual(typeof lookup, 'function');

        const addresses = await new Promise((resolve, reject) => {
            lookup('nocodb.example.test', { all: true }, (err, result) => (err ? reject(err) : resolve(result)));
        });
        assert.deepStrictEqual(addresses, [{ address: '203.0.113.10', family: 4 }]);
    });
});
