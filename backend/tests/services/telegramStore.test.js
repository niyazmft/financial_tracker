const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const telegramStore = require('../../services/telegramStore');

describe('Telegram link store', () => {
    const storePath = path.join(os.tmpdir(), `fintrack-telegram-test-${process.pid}.json`);
    const originalPath = process.env.TELEGRAM_STORE_PATH;

    before(() => {
        process.env.TELEGRAM_STORE_PATH = storePath;
    });

    beforeEach(() => {
        if (fs.existsSync(storePath)) fs.unlinkSync(storePath);
    });

    after(() => {
        if (fs.existsSync(storePath)) fs.unlinkSync(storePath);
        if (originalPath === undefined) delete process.env.TELEGRAM_STORE_PATH;
        else process.env.TELEGRAM_STORE_PATH = originalPath;
    });

    it('links a chat using a generated code and reports status', () => {
        const { code } = telegramStore.createLinkCode('user123');
        assert.match(code, /^\d{6}$/);

        const linked = telegramStore.linkChat(code, 555);
        assert.deepStrictEqual(linked, { userId: 'user123' });
        assert.strictEqual(telegramStore.getUserIdForChat(555), 'user123');

        const status = telegramStore.getStatus('user123');
        assert.strictEqual(status.linked, true);
        assert.strictEqual(status.chatId, '555');
    });

    it('rejects invalid or already-used codes', () => {
        const { code } = telegramStore.createLinkCode('user123');
        assert.ok(telegramStore.linkChat(code, 555));
        assert.strictEqual(telegramStore.linkChat(code, 556), null);
        assert.strictEqual(telegramStore.linkChat('000000', 556), null);
    });

    it('unlinks by user and by chat', () => {
        const { code } = telegramStore.createLinkCode('user123');
        telegramStore.linkChat(code, 555);
        assert.strictEqual(telegramStore.unlinkUser('user123'), 1);
        assert.strictEqual(telegramStore.getUserIdForChat(555), null);
        assert.strictEqual(telegramStore.getStatus('user123').linked, false);

        const second = telegramStore.createLinkCode('user123');
        telegramStore.linkChat(second.code, 777);
        assert.strictEqual(telegramStore.unlinkChat(777), true);
        assert.strictEqual(telegramStore.unlinkChat(777), false);
    });

    it('replaces an earlier code for the same user', () => {
        const first = telegramStore.createLinkCode('user123');
        const second = telegramStore.createLinkCode('user123');
        assert.strictEqual(telegramStore.linkChat(first.code, 555), null);
        assert.ok(telegramStore.linkChat(second.code, 555));
    });
});
