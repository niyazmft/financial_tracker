const assert = require('assert');
const proxyquire = require('proxyquire');

describe('App trust proxy configuration', function () {
    // Loading the full app graph via proxyquire can be slow on CI/local disks.
    this.timeout(10000);

    it('sets trust proxy when TRUST_PROXY is configured', () => {
        const app = proxyquire('../app', {
            './config/env': { TRUST_PROXY: '1' },
        });

        assert.strictEqual(app.get('trust proxy'), 1);
    });

    it('keeps trust proxy disabled when TRUST_PROXY is empty', () => {
        const app = proxyquire('../app', {
            './config/env': { TRUST_PROXY: '' },
        });

        assert.strictEqual(app.get('trust proxy'), false);
    });
});
