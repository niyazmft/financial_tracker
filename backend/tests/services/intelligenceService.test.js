const assert = require('assert');
const sinon = require('sinon');
const proxyquire = require('proxyquire');

describe('intelligenceService.getUnifiedAdvisory', () => {
    let fetchAllTransactions;
    let detectSpendingAnomalies;
    let detectMissingEntries;
    let computeForecast;
    let getRecords;
    let getEarningCategoryIds;
    let service;
    let transactions;

    beforeEach(function () {
        this.timeout(10000);
        transactions = [{ Id: 1, date: '2026-12-01', amount: -50, categories_id: 5, description: 'test' }];
        fetchAllTransactions = sinon.stub().resolves(transactions);
        detectSpendingAnomalies = sinon.stub().resolves({ anomalies: [] });
        detectMissingEntries = sinon.stub().resolves([]);
        computeForecast = sinon.stub().resolves({
            dailyBalances: [],
            warnings: [],
            summaryMetrics: { lowestProjectedBalance: 0, dataFreshness: { latestRecordDate: null } }
        });
        getRecords = sinon.stub().resolves({ list: [] });
        getEarningCategoryIds = sinon.stub().resolves([10]);

        service = proxyquire('../../services/intelligenceService', {
            './anomalyService': {
                fetchAllTransactions,
                detectSpendingAnomalies,
                detectMissingEntries
            },
            './cashFlowService': { computeForecast },
            './categoryService': { getEarningCategoryIds },
            './nocodbService': { getRecords },
            './aiService': { isEnabled: () => false },
            '../config/env': { NOCODB: { TABLES: { BUDGETS: 'budgets', INSTALLMENTS: 'installments' } } },
            '../config/logger': { warn: sinon.stub() },
            '../utils/dateUtils': {
                getLookaheadDates: () => ({ startDate: '2026-12-20', endDate: '2027-01-19' })
            }
        });
    });

    afterEach(() => {
        sinon.restore();
    });

    it('fetches transactions once and passes them to anomalies, missing entries and forecast', async () => {
        const result = await service.getUnifiedAdvisory('user-1', {
            sensitivity: 3,
            userSettings: { anomaly_detection_enabled: true, anomaly_detection_sensitivity: 3 }
        });

        assert.strictEqual(fetchAllTransactions.calledOnce, true);
        assert.strictEqual(detectSpendingAnomalies.calledOnce, true);
        assert.strictEqual(detectSpendingAnomalies.firstCall.args[2], transactions);
        assert.strictEqual(detectMissingEntries.calledOnce, true);
        assert.strictEqual(detectMissingEntries.firstCall.args[1], transactions);
        assert.strictEqual(computeForecast.calledOnce, true);

        const forecastOptions = computeForecast.firstCall.args[1];
        assert.strictEqual(forecastOptions.preloaded.transactions, transactions);
        assert.deepStrictEqual(forecastOptions.preloaded.budgets, []);
        assert.deepStrictEqual(forecastOptions.preloaded.installments, []);
        assert.deepStrictEqual(forecastOptions.preloaded.earningCategoryIds, [10]);
        assert.strictEqual(forecastOptions.preloaded.settings.anomaly_detection_enabled, true);
        assert.strictEqual(result.success, true);
    });

    it('skips anomaly detection when the user disabled it', async () => {
        await service.getUnifiedAdvisory('user-1', {
            sensitivity: 3,
            userSettings: { anomaly_detection_enabled: false }
        });

        assert.strictEqual(detectSpendingAnomalies.called, false);
        assert.strictEqual(detectMissingEntries.calledOnce, true);
        assert.strictEqual(fetchAllTransactions.calledOnce, true);
    });
});
