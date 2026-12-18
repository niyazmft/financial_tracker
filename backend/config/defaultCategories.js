/**
 * Starter categories created for every new user.
 *
 * Mirrors the category set used by the demo seed script so that a brand-new
 * account can immediately add transactions, import CSVs and create budgets
 * without first having to discover the category manager.
 */
const DEFAULT_CATEGORIES = [
    { name: 'Salary', type: 'earning' },
    { name: 'Side Income', type: 'earning' },
    { name: 'Housing (Mortgage/Rent)', type: 'spending' },
    { name: 'Groceries & Food', type: 'spending' },
    { name: 'Transportation & Vehicle', type: 'spending' },
    { name: 'Bills & Utilities', type: 'spending' },
    { name: 'Shopping & Clothing', type: 'spending' },
    { name: 'Health', type: 'spending' },
    { name: 'Entertainment & Dining', type: 'spending' },
    { name: 'Education', type: 'spending' },
    { name: 'Technology', type: 'spending' }
];

module.exports = { DEFAULT_CATEGORIES };
