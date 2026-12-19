const assert = require('assert');
const sinon = require('sinon');
const transactionService = require('../../services/transactionService');
const nocodbService = require('../../services/nocodbService');
const categoryService = require('../../services/categoryService');
const env = require('../../config/env');
const AppError = require('../../utils/AppError');

describe('Transaction Service — mutations and import', () => {
    let createRecordStub;
    let getRecordByIdStub;
    let updateRecordStub;
    let deleteRecordStub;
    let getRecordsStub;
    let getCategoryMappingStub;

    beforeEach(() => {
        createRecordStub = sinon.stub(nocodbService, 'createRecord');
        getRecordByIdStub = sinon.stub(nocodbService, 'getRecordById');
        updateRecordStub = sinon.stub(nocodbService, 'updateRecord');
        deleteRecordStub = sinon.stub(nocodbService, 'deleteRecord');
        getRecordsStub = sinon.stub(nocodbService, 'getRecords');
        getCategoryMappingStub = sinon.stub(categoryService, 'getCategoryMapping');
    });

    afterEach(() => {
        sinon.restore();
    });

    it('updateTransaction sends the validated fields (not the raw id) as the payload', async () => {
        getRecordByIdStub.resolves({ Id: 'txn1', user_id: 'user123' });
        getCategoryMappingStub.resolves({ '1': 'Groceries' });
        updateRecordStub.resolves({ Id: 'txn1', amount: 50 });

        const result = await transactionService.updateTransaction('user123', 'txn1', {
            date: '2024-01-15',
            amount: '50.00',
            bank: 'Chase',
            categories_id: '1',
            description: 'Groceries',
            ref_no: 'REF123'
        });

        assert.ok(updateRecordStub.calledOnce);
        const [tableId, payload] = updateRecordStub.firstCall.args;
        assert.strictEqual(tableId, env.NOCODB.TABLES.BANK_STATEMENTS);
        assert.strictEqual(typeof payload, 'object');
        assert.strictEqual(payload.Id, 'txn1');
        assert.strictEqual(payload.amount, 50);
        assert.strictEqual(payload.date, '2024-01-15');
        assert.strictEqual(payload.categories_id, 1);
        assert.strictEqual(payload.description, 'Groceries');
        assert.strictEqual(result.category, 'Groceries');
    });

    it('updateTransaction returns 403 when the transaction belongs to another user', async () => {
        getRecordByIdStub.resolves({ Id: 'txn1', user_id: 'other-user' });

        await assert.rejects(
            () => transactionService.updateTransaction('user123', 'txn1', {
                date: '2024-01-15', amount: '50', bank: 'Chase', categories_id: '1'
            }),
            (err) => {
                assert.ok(err instanceof AppError);
                assert.strictEqual(err.statusCode, 403);
                return true;
            }
        );
        assert.ok(updateRecordStub.notCalled);
    });

    it('createTransaction creates a validated record', async () => {
        getCategoryMappingStub.resolves({ '1': 'Groceries' });
        createRecordStub.resolves({ Id: 99 });

        const result = await transactionService.createTransaction('user123', {
            date: '2024-01-15',
            amount: '12.5',
            bank: 'Bank',
            categories_id: 1,
            description: 'Lunch'
        });

        assert.strictEqual(result.id, 99);
        assert.strictEqual(result.amount, 12.5);
        assert.strictEqual(result.category, 'Groceries');
        assert.ok(createRecordStub.calledOnce);
    });

    it('deleteTransaction refuses to delete another user’s record', async () => {
        getRecordByIdStub.resolves({ Id: 'txn1', user_id: 'other-user' });

        await assert.rejects(
            () => transactionService.deleteTransaction('user123', 'txn1'),
            (err) => err instanceof AppError && err.statusCode === 403
        );
        assert.ok(deleteRecordStub.notCalled);
    });

    it('importTransactions imports valid rows and reports invalid rows instead of cancelling the whole batch', async () => {
        getCategoryMappingStub.resolves({ '1': 'Groceries' });
        getRecordsStub.resolves({ list: [] });
        createRecordStub.resolves([{ Id: 1 }]);

        const summary = await transactionService.importTransactions('user123', [
            { date: '2024-01-15', amount: 10, bank: 'Bank', category: 'Groceries', description: 'Good row' },
            { date: 'not-a-date', amount: 10, bank: 'Bank', category: 'Groceries', description: 'Bad row' }
        ]);

        assert.strictEqual(summary.total, 2);
        assert.strictEqual(summary.successful, 1);
        assert.strictEqual(summary.failed, 1);
        assert.strictEqual(summary.validationErrors.length, 1);
        assert.strictEqual(summary.validationErrors[0].row, 2);
        assert.ok(createRecordStub.calledOnce);
    });

    it('importTransactions applies tagging rules when the category is missing', async () => {
        getCategoryMappingStub.resolves({ '1': 'Entertainment & Dining' });
        getRecordsStub.resolves({
            list: [{ keyword: 'netflix', type: 'contains', categories_id: 1 }]
        });
        createRecordStub.resolves([{ Id: 2 }]);

        const summary = await transactionService.importTransactions('user123', [
            { date: '2024-01-15', amount: -35, bank: 'Bank', description: 'Netflix monthly' }
        ]);

        assert.strictEqual(summary.successful, 1);
        const payload = createRecordStub.firstCall.args[1];
        assert.strictEqual(payload[0].categories_id, 1);
    });
});
