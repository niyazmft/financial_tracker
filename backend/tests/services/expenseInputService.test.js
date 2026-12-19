const assert = require('assert');
const {
    parseAmountFromText,
    parseExpenseFallback,
} = require('../../services/expenseInputService');

describe('Expense input parsing (deterministic fallback)', () => {
    it('parses plain and locale-formatted amounts', () => {
        assert.strictEqual(parseAmountFromText('240'), 240);
        assert.strictEqual(parseAmountFromText('1.234,56'), 1234.56);
        assert.strictEqual(parseAmountFromText('1,234.56'), 1234.56);
        assert.strictEqual(parseAmountFromText('₺150,50'), 150.5);
        assert.strictEqual(parseAmountFromText('no digits here'), null);
    });

    it('extracts amount, yesterday date and category from free text', () => {
        const parsed = parseExpenseFallback(
            '240 groceries at Migros yesterday',
            ['Groceries & Food', 'Salary'],
            '2026-12-14'
        );

        assert.strictEqual(parsed.amount, 240);
        assert.strictEqual(parsed.date, '2026-12-13');
        assert.strictEqual(parsed.categoryName, 'Groceries & Food');
        assert.strictEqual(parsed.description, 'groceries at Migros');
    });

    it('matches a full category name and keyword fallbacks', () => {
        assert.strictEqual(
            parseExpenseFallback('1234,50 housing (mortgage/rent)').categoryName,
            'Housing (Mortgage/Rent)'
        );
        assert.strictEqual(parseExpenseFallback('coffee 45').categoryName, 'Entertainment & Dining');
    });

    it('reads explicit DD/MM/YYYY dates', () => {
        const parsed = parseExpenseFallback('200 market 05/03/2026', [], '2026-12-14');
        assert.strictEqual(parsed.date, '2026-03-05');
        assert.strictEqual(parsed.amount, 200);
    });
});
