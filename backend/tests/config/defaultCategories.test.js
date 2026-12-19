const assert = require('assert');
const sinon = require('sinon');
const categoryService = require('../../services/categoryService');
const nocodbService = require('../../services/nocodbService');
const { DEFAULT_CATEGORIES } = require('../../config/defaultCategories');

describe('Starter categories for new users', () => {
    let getRecordsStub;
    let createRecordStub;

    beforeEach(() => {
        getRecordsStub = sinon.stub(nocodbService, 'getRecords');
        createRecordStub = sinon.stub(nocodbService, 'createRecord');
        categoryService.clearCategoryCache();
    });

    afterEach(() => {
        sinon.restore();
        categoryService.clearCategoryCache();
    });

    it('creates the default category set when the user has none', async () => {
        getRecordsStub.resolves({ list: [] });
        createRecordStub.resolves({ Id: 1 });

        const result = await categoryService.ensureDefaultCategories('user123');

        assert.strictEqual(result.created, DEFAULT_CATEGORIES.length);
        assert.strictEqual(createRecordStub.callCount, DEFAULT_CATEGORIES.length);
        const [tableId, payload] = createRecordStub.firstCall.args;
        assert.strictEqual(tableId, process.env.CATEGORIES_TABLE_ID);
        assert.strictEqual(payload.user_id, 'user123');
        assert.ok(payload.category_name);
        assert.ok(['spending', 'earning'].includes(payload.type));
    });

    it('does nothing when the user already has at least one category', async () => {
        getRecordsStub.resolves({ list: [{ Id: 1, category_name: 'Food' }] });

        const result = await categoryService.ensureDefaultCategories('user123');

        assert.strictEqual(result.created, 0);
        assert.ok(createRecordStub.notCalled);
    });

    it('resolves an existing category by name without creating it', async () => {
        getRecordsStub.resolves({
            list: [{ Id: 5, category_name: 'Groceries & Food', type: 'spending' }]
        });

        const result = await categoryService.getOrCreateCategoryByName('user123', 'groceries & food');

        assert.deepStrictEqual(result, { id: 5, name: 'Groceries & Food' });
        assert.ok(createRecordStub.notCalled);
    });

    it('creates a category when the name does not exist yet', async () => {
        getRecordsStub.resolves({ list: [] });
        createRecordStub.resolves({ Id: 77 });

        const result = await categoryService.getOrCreateCategoryByName('user123', 'Pets');

        assert.deepStrictEqual(result, { id: 77, name: 'Pets' });
        assert.ok(createRecordStub.calledOnce);
        assert.strictEqual(createRecordStub.firstCall.args[1].category_name, 'Pets');
    });
});
