const nocodbService = require('./nocodbService');
const categoryService = require('./categoryService');
const env = require('../config/env');

const DEMO_BANK = 'Demo Bank';
const DEMO_REF_PREFIX = 'DEMO-';

const formatDate = (date) => date.toISOString().split('T')[0];

const daysAgo = (days) => {
    const d = new Date();
    d.setDate(d.getDate() - days);
    return d;
};

const randomBetween = (min, max) => Math.round((min + Math.random() * (max - min)) * 100) / 100;

/**
 * Build a realistic small dataset spread over the last ~60 days so that a
 * brand-new user can see the dashboard, forecast and budgets working before
 * importing their own data.
 *
 * Demo rows are tagged with bank "Demo Bank" and a ref_no starting with
 * "DEMO-" so they can be removed later without touching real data.
 */
async function buildDemoRecords(userId, categoryByName) {
    const resolve = async (name, type = 'spending') => {
        const existing = categoryByName.get(name);
        if (existing) return existing.Id;
        const created = await categoryService.getOrCreateCategoryByName(userId, name, type);
        categoryByName.set(name, { Id: created.id, category_name: created.name });
        return created.id;
    };

    const salaryId = await resolve('Salary', 'earning');
    const rentId = await resolve('Housing (Mortgage/Rent)');
    const groceriesId = await resolve('Groceries & Food');
    const transportId = await resolve('Transportation & Vehicle');
    const billsId = await resolve('Bills & Utilities');
    const diningId = await resolve('Entertainment & Dining');
    const shoppingId = await resolve('Shopping & Clothing');

    const records = [];
    let index = 0;

    const push = (date, amount, bank, categoryId, description) => {
        index += 1;
        records.push({
            date: formatDate(date),
            amount,
            bank,
            categories_id: categoryId,
            description,
            ref_no: `${DEMO_REF_PREFIX}${index}`,
            user_id: userId,
        });
    };

    // Monthly fixed items for the last three calendar months
    const now = new Date();
    for (let monthOffset = 2; monthOffset >= 0; monthOffset -= 1) {
        const monthDate = new Date(now.getFullYear(), now.getMonth() - monthOffset, 1);
        if (monthDate > now) continue;

        push(new Date(monthDate.getFullYear(), monthDate.getMonth(), 1), 85000, DEMO_BANK, salaryId, 'Monthly salary');
        push(new Date(monthDate.getFullYear(), monthDate.getMonth(), 2), -25000, DEMO_BANK, rentId, 'Rent payment');
        push(new Date(monthDate.getFullYear(), monthDate.getMonth(), 5), -randomBetween(900, 1500), DEMO_BANK, billsId, 'Electricity & water');
        push(new Date(monthDate.getFullYear(), monthDate.getMonth(), 6), -randomBetween(400, 700), DEMO_BANK, billsId, 'Internet');
    }

    // Variable day-to-day spending across the last 60 days
    for (let d = 60; d >= 0; d -= 1) {
        const date = daysAgo(d);
        const weekday = date.getDay();

        if (d % 7 === 0) {
            push(date, -randomBetween(700, 1500), DEMO_BANK, groceriesId, 'Weekly groceries');
        }
        if (d % 7 === 3) {
            push(date, -randomBetween(250, 700), DEMO_BANK, transportId, 'Fuel / transit');
        }
        if (weekday === 5 || weekday === 6) {
            push(date, -randomBetween(150, 650), DEMO_BANK, diningId, 'Eating out');
        }
        if (d % 21 === 2) {
            push(date, -randomBetween(350, 1800), DEMO_BANK, shoppingId, 'Online shopping');
        }
    }

    return records;
}

async function seedDemoData(userId) {
    const tableId = env.NOCODB.TABLES.BANK_STATEMENTS;

    await categoryService.ensureDefaultCategories(userId);
    const categoriesData = await categoryService.fetchCategoriesFromDB(userId);
    const categoryByName = new Map();
    for (const category of (categoriesData?.allCategories || [])) {
        if (category.category_name) {
            categoryByName.set(category.category_name, category);
        }
    }

    const records = await buildDemoRecords(userId, categoryByName);

    const batchSize = 100;
    let created = 0;
    for (let i = 0; i < records.length; i += batchSize) {
        const batch = records.slice(i, i + batchSize);
        await nocodbService.createRecord(tableId, batch);
        created += batch.length;
    }

    return { created };
}

async function clearDemoData(userId) {
    const tableId = env.NOCODB.TABLES.BANK_STATEMENTS;
    const allRecords = await nocodbService.getAllRecords(tableId, {
        where: `(user_id,eq,${userId})`,
        limit: 1000,
    });

    const demoRecords = (allRecords || []).filter(record => {
        const bank = String(record.bank || '').toLowerCase();
        const refNo = String(record.ref_no || '');
        return bank === DEMO_BANK.toLowerCase() || refNo.startsWith(DEMO_REF_PREFIX);
    });

    let deleted = 0;
    for (const record of demoRecords) {
        await nocodbService.deleteRecord(tableId, record.Id);
        deleted += 1;
    }

    return { deleted };
}

module.exports = {
    seedDemoData,
    clearDemoData,
    DEMO_BANK,
    DEMO_REF_PREFIX,
};
