const assert = require('assert');
const aiService = require('../../services/aiService');
const env = require('../../config/env');

describe('AI service helpers', () => {
    it('redacts emails, long numbers and IBAN-like values', () => {
        const redacted = aiService.redactSensitive(
            'Mail me at person@example.com, ref 123456789, IBAN TR330006100519786457841326.'
        );

        assert.ok(!redacted.includes('person@example.com'));
        assert.ok(!redacted.includes('123456789'));
        assert.ok(!redacted.includes('TR330006100519786457841326'));
        assert.ok(redacted.includes('[email]'));
        assert.ok(redacted.includes('[number]'));
        assert.ok(redacted.includes('[account]'));
    });

    it('parses JSON from plain text, code fences and surrounding prose', () => {
        assert.deepStrictEqual(aiService.parseJsonFromText('{"a":1}'), { a: 1 });
        assert.deepStrictEqual(aiService.parseJsonFromText('```json\n{"a":2}\n```'), { a: 2 });
        assert.deepStrictEqual(aiService.parseJsonFromText('Answer: {"b":3} — done'), { b: 3 });
        assert.strictEqual(aiService.parseJsonFromText('not json at all'), null);
    });

    it('is disabled when no API key is configured', () => {
        const originalKey = env.AI.API_KEY;
        const originalEnabled = env.AI.ENABLED;
        try {
            env.AI.API_KEY = '';
            env.AI.ENABLED = true;
            assert.strictEqual(aiService.isEnabled(), false);

            env.AI.API_KEY = 'test-key';
            assert.strictEqual(aiService.isEnabled(), true);

            env.AI.ENABLED = false;
            assert.strictEqual(aiService.isEnabled(), false);
        } finally {
            env.AI.API_KEY = originalKey;
            env.AI.ENABLED = originalEnabled;
        }
    });

    it('reports monthly usage against the configured limit', () => {
        const usage = aiService.getUsage('user-usage-test');
        assert.strictEqual(usage.calls, 0);
        assert.strictEqual(usage.limit, env.AI.MONTHLY_CALL_LIMIT);
        assert.strictEqual(usage.remaining, env.AI.MONTHLY_CALL_LIMIT);
        assert.match(usage.month, /^\d{4}-\d{2}$/);
    });
});
