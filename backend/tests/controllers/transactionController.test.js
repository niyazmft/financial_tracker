const assert = require('assert');
const sinon = require('sinon');
const proxyquire = require('proxyquire');
const transactionController = require('../../controllers/transactionController');
const AppError = require('../../utils/AppError');

describe('Transaction Controller', () => {
    describe('createTransaction', () => {
        let req, res, next;

        beforeEach(() => {
            req = {
                user: { uid: 'user123' },
                body: {
                    date: 'invalid-date', // This will trigger validateAndFormatDate to throw an error
                    amount: '100',
                    bank: 'Chase',
                    categories_id: 'cat1'
                }
            };
            res = {
                json: sinon.spy()
            };
            next = sinon.spy();
        });

        afterEach(() => {
            sinon.restore();
        });

        it('should catch validation error and call next with AppError 400', async () => {
            // Because transactionController destructures validationUtils on require,
            // standard sinon stubs on the validationUtils object won't work on the
            // destructured function references inside transactionController.
            // Instead, we pass an intentionally invalid date ('invalid-date') in the request body
            // to naturally trigger the validation error and hit the catch block.

            // Call the wrapped catchAsync controller method
            // Since it's wrapped in catchAsync, it returns a function that we need to call
            // await is technically optional here since catchAsync handles the promise internally,
            // but it's good practice for tests, or wait for next to be called.
            transactionController.createTransaction(req, res, next);

            // Need to wait for the promise to resolve since catchAsync is handling it asynchronously
            await new Promise(resolve => setTimeout(resolve, 0));

            // Verify next was called
            assert.strictEqual(next.calledOnce, true, 'next should be called once');

            // Verify the argument passed to next
            const errorArg = next.firstCall.args[0];
            assert.ok(errorArg instanceof AppError, 'next should be called with an AppError');
            assert.strictEqual(errorArg.statusCode, 400, 'AppError status code should be 400');
            assert.ok(errorArg.message.includes('Invalid date format'), 'AppError message should reflect the invalid date format error');
        });
    });

    describe('updateTransaction', () => {
        let req, res, next;
        let mockTransactionService;
        let proxiedController;

        beforeEach(() => {
            mockTransactionService = {
                updateTransaction: sinon.stub()
            };
            proxiedController = proxyquire('../../controllers/transactionController', {
                '../services/transactionService': mockTransactionService,
                '../utils/catchAsync': fn => fn
            });

            req = {
                user: { uid: 'user123' },
                params: { id: 'txn1' },
                body: {
                    date: '2024-01-15',
                    amount: '50.00',
                    bank: 'Chase',
                    categories_id: '1',
                    description: 'Groceries',
                    ref_no: 'REF123'
                }
            };
            res = {
                json: sinon.spy()
            };
            next = sinon.spy();
        });

        afterEach(() => {
            sinon.restore();
        });

        it('should delegate the update to the transaction service and return its result', async () => {
            const updated = {
                id: 'txn1',
                amount: 50,
                date: '2024-01-15',
                bank: 'Chase',
                category: 'Groceries',
                description: 'Groceries'
            };
            mockTransactionService.updateTransaction.resolves(updated);

            await proxiedController.updateTransaction(req, res, next);

            assert.ok(mockTransactionService.updateTransaction.calledOnce);
            const [userId, id, body] = mockTransactionService.updateTransaction.firstCall.args;
            assert.strictEqual(userId, 'user123');
            assert.strictEqual(id, 'txn1');
            assert.strictEqual(body.amount, '50.00');
            assert.ok(res.json.calledOnce);
            const response = res.json.firstCall.args[0];
            assert.strictEqual(response.success, true);
            assert.deepStrictEqual(response.transaction, updated);
            assert.ok(next.notCalled);
        });

        it('should forward ownership errors from the transaction service', async () => {
            mockTransactionService.updateTransaction.rejects(
                new AppError('Forbidden: You do not have permission to edit this transaction.', 403)
            );

            await assert.rejects(
                () => proxiedController.updateTransaction(req, res, next),
                (err) => {
                    assert.ok(err instanceof AppError);
                    assert.strictEqual(err.statusCode, 403);
                    return true;
                }
            );
            assert.ok(res.json.notCalled);
        });
    });

    describe('assertSafeUploadPath (path-injection guard)', () => {
        const path = require('path');
        const UPLOADS_DIR = path.join(__dirname, '..', '..', '..', 'backend', 'uploads');

        it('should return a path inside the uploads directory for a normal filename', () => {
            const safe = transactionController.assertSafeUploadPath(path.join(UPLOADS_DIR, 'abc123.csv'));
            assert.ok(safe.startsWith(UPLOADS_DIR + path.sep));
            assert.strictEqual(path.basename(safe), 'abc123.csv');
        });

        it('should sanitize a directory-traversal path to stay inside the uploads directory', () => {
            // An attacker-controlled path must never escape the uploads dir.
            const safe = transactionController.assertSafeUploadPath('../../../../etc/passwd');
            assert.ok(safe.startsWith(UPLOADS_DIR + path.sep));
            assert.strictEqual(path.basename(safe), 'passwd');
        });

        it('should sanitize an absolute path outside the uploads directory', () => {
            const safe = transactionController.assertSafeUploadPath('/etc/passwd');
            assert.ok(safe.startsWith(UPLOADS_DIR + path.sep));
            assert.strictEqual(path.basename(safe), 'passwd');
        });

        it('should throw AppError 400 for a missing or empty path', () => {
            assert.throws(() => transactionController.assertSafeUploadPath(null), (err) => {
                assert.ok(err instanceof AppError);
                assert.strictEqual(err.statusCode, 400);
                return true;
            });
            assert.throws(() => transactionController.assertSafeUploadPath(''), (err) => {
                assert.ok(err instanceof AppError);
                assert.strictEqual(err.statusCode, 400);
                return true;
            });
        });
    });
});
