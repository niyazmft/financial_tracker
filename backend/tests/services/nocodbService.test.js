const assert = require('assert');
const sinon = require('sinon');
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
