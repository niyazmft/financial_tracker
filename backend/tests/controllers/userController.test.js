const assert = require('assert');
const sinon = require('sinon');
const proxyquire = require('proxyquire');
const AppError = require('../../utils/AppError');
const env = require('../../config/env');

describe('userController', () => {
    let userController;
    let req;
    let res;
    let next;
    let axiosStub;
    let nocodbStub;
    let categoryStub;

    beforeEach(() => {
        req = { query: {}, body: {}, user: { uid: 'user123', email: 'test@example.com' } };
        res = {
            json: sinon.spy(),
            setHeader: sinon.spy(),
            status: sinon.stub().returnsThis(),
            send: sinon.spy(),
        };
        next = sinon.spy();
        axiosStub = sinon.stub();
        nocodbStub = {
            getRecords: sinon.stub().resolves({ list: [] }),
            createRecord: sinon.stub().resolves({ Id: 1 }),
            updateRecord: sinon.stub().resolves({ Id: 1 }),
        };
        categoryStub = {
            ensureDefaultCategories: sinon.stub().resolves(),
            getCategoryMapping: sinon.stub().resolves({}),
        };

        userController = proxyquire('../../controllers/userController', {
            'axios': axiosStub,
            '../utils/catchAsync': (fn) => fn,
            '../services/transactionService': {
                calculateMonthlyIncome: sinon.stub().resolves(5000),
            },
            '../services/nocodbService': nocodbStub,
            '../services/categoryService': categoryStub,
            '../services/emailService': {
                sendEmail: sinon.stub().resolves(),
            },
            '../config/firebase': {
                auth: () => ({
                    generatePasswordResetLink: sinon.stub().resolves('https://example.com/reset'),
                }),
            },
        });
    });

    afterEach(() => {
        sinon.restore();
    });

    describe('getUserSettings', () => {
        it('returns the full defaults record after creating settings for a new user', async () => {
            const createdRecord = {
                Id: 7,
                user_id: 'user123',
                monthly_income_estimate: 0,
                currency: env.DEFAULT_CURRENCY,
                anomaly_detection_enabled: false,
                anomaly_detection_sensitivity: 3,
                onboarding_completed: false,
            };
            nocodbStub.getRecords.onFirstCall().resolves({ list: [] });
            nocodbStub.getRecords.onSecondCall().resolves({ list: [createdRecord] });

            await userController.getUserSettings(req, res, next);

            assert.strictEqual(categoryStub.ensureDefaultCategories.calledOnceWith('user123'), true);
            assert.strictEqual(nocodbStub.createRecord.calledOnce, true);
            assert.strictEqual(res.json.calledOnce, true);
            assert.strictEqual(res.json.firstCall.args[0].Id, 7);
            assert.strictEqual(res.json.firstCall.args[0].onboarding_completed, false);
            assert.strictEqual(res.json.firstCall.args[0].currency, env.DEFAULT_CURRENCY);
            assert.strictEqual(next.called, false);
        });
    });

    describe('proxyProfileImage', () => {
        it('should block missing URLs', async () => {
            await userController.proxyProfileImage(req, res, next);
            assert.strictEqual(next.calledOnce, true);
            assert.strictEqual(next.firstCall.args[0] instanceof AppError, true);
            assert.strictEqual(next.firstCall.args[0].statusCode, 400);
            assert.strictEqual(next.firstCall.args[0].message, 'Image URL is required');
        });

        it('should block malformed URLs', async () => {
            req.query.url = 'not-a-url';
            await userController.proxyProfileImage(req, res, next);
            assert.strictEqual(next.calledOnce, true);
            assert.strictEqual(next.firstCall.args[0] instanceof AppError, true);
            assert.strictEqual(next.firstCall.args[0].statusCode, 400);
            assert.strictEqual(next.firstCall.args[0].message, 'Invalid image URL format');
        });

        it('should block invalid protocols', async () => {
            req.query.url = 'file:///etc/passwd';
            await userController.proxyProfileImage(req, res, next);
            assert.strictEqual(next.calledOnce, true);
            assert.strictEqual(next.firstCall.args[0] instanceof AppError, true);
            assert.strictEqual(next.firstCall.args[0].statusCode, 400);
            assert.strictEqual(next.firstCall.args[0].message, 'Invalid image URL protocol');
        });

        it('should block attacker domains mimicking allowed domains', async () => {
            req.query.url = 'https://attacker-googleusercontent.com/image.jpg';
            await userController.proxyProfileImage(req, res, next);
            assert.strictEqual(next.calledOnce, true);
            assert.strictEqual(next.firstCall.args[0] instanceof AppError, true);
            assert.strictEqual(next.firstCall.args[0].statusCode, 403);
            assert.strictEqual(next.firstCall.args[0].message, 'Unauthorized image domain');
        });

        it('should block unauthorized domains', async () => {
            req.query.url = 'https://attacker.com/image.jpg';
            await userController.proxyProfileImage(req, res, next);
            assert.strictEqual(next.calledOnce, true);
            assert.strictEqual(next.firstCall.args[0] instanceof AppError, true);
            assert.strictEqual(next.firstCall.args[0].statusCode, 403);
            assert.strictEqual(next.firstCall.args[0].message, 'Unauthorized image domain');
        });

        it('should allow valid root domains', async () => {
            req.query.url = 'https://googleusercontent.com/image.jpg';
            const stream = { pipe: sinon.spy() };
            axiosStub.resolves({ headers: { 'content-type': 'image/jpeg' }, data: stream });

            await userController.proxyProfileImage(req, res, next);

            assert.strictEqual(next.called, false);
            assert.strictEqual(axiosStub.calledOnce, true);
            assert.strictEqual(res.setHeader.calledWith('Content-Type', 'image/jpeg'), true);
            assert.strictEqual(stream.pipe.calledWith(res), true);
        });

        it('should allow valid subdomains', async () => {
            req.query.url = 'https://lh3.googleusercontent.com/image.jpg';
            const stream = { pipe: sinon.spy() };
            axiosStub.resolves({ headers: { 'content-type': 'image/jpeg' }, data: stream });

            await userController.proxyProfileImage(req, res, next);

            assert.strictEqual(next.called, false);
            assert.strictEqual(axiosStub.calledOnce, true);
            assert.strictEqual(res.setHeader.calledWith('Content-Type', 'image/jpeg'), true);
            assert.strictEqual(stream.pipe.calledWith(res), true);
        });
    });
});
