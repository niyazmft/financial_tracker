const assert = require('assert');
const sinon = require('sinon');
const proxyquire = require('proxyquire');

describe('anomalyService preloaded transactions', () => {
    let getAllRecords;
    let getCategoryMapping;
    let service;

    beforeEach(function () {
        this.timeout(10000);
        getAllRecords = sinon.stub().resolves([]);
        getCategoryMapping = sinon.stub().resolves({ 5: 'Food' });
        service = proxyquire('../../services/anomalyService', {
            './nocodbService': { getAllRecords },
            './categoryService': { getCategoryMapping },
            '../config/env': { NOCODB: { TABLES: { BANK_STATEMENTS: 'table' } } }
        });
    });

    afterEach(() => {
        sinon.restore();
    });

    it('detects anomalies from preloaded transactions without a second fetch', async () => {
        const oldDate = new Date();
        oldDate.setDate(oldDate.getDate() - 60);
        const recentDate = new Date();
        recentDate.setDate(recentDate.getDate() - 1);
        const records = [
            { Id: 1, amount: -100, date: oldDate.toISOString().split('T')[0], categories_id: 5, description: 'old 1' },
            { Id: 2, amount: -100, date: oldDate.toISOString().split('T')[0], categories_id: 5, description: 'old 2' },
            { Id: 3, amount: -500, date: recentDate.toISOString().split('T')[0], categories_id: 5, description: 'spike' }
        ];

        const result = await service.detectSpendingAnomalies('user-1', 3, records);

        assert.strictEqual(getAllRecords.called, false);
        assert.strictEqual(result.anomalies.length, 1);
        assert.strictEqual(result.anomalies[0].id, 3);
        assert.strictEqual(result.anomalies[0].categoryName, 'Food');
    });

    it('checks missing entries from preloaded transactions without a second fetch', async () => {
        const result = await service.detectMissingEntries('user-1', []);

        assert.strictEqual(getAllRecords.called, false);
        assert.deepStrictEqual(result, []);
    });

    it('fetches all transactions itself when no preloaded set is given', async () => {
        await service.detectMissingEntries('user-1');

        assert.strictEqual(getAllRecords.calledOnce, true);
        const [, params] = getAllRecords.firstCall.args;
        assert.strictEqual(params.fields, 'Id,date,amount,description,categories_id');
    });
});
