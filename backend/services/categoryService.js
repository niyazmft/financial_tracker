const nocodbService = require('./nocodbService');
const cacheStore = require('./cacheStore');
const env = require('../config/env');
const logger = require('../config/logger');
const { DEFAULT_CATEGORIES } = require('../config/defaultCategories');
const { normalizeTurkishChars } = require('../utils/validationUtils');

const { NOCODB } = env;

const CACHE_TTL = 5 * 60 * 1000; // 5 minutes in milliseconds

/**
 * Legacy wrapper.
 */
async function getCategories() {
    try {
        const tableId = NOCODB.TABLES.CATEGORIES;
        if (!tableId) {
            logger.warn('Missing CATEGORIES_TABLE_ID, using fallback.');
            return [];
        }
        const response = await nocodbService.getRecords(tableId, { limit: 1000 });
        return response.list || [];
    } catch (error) {
        console.error('Error fetching categories:', error.message);
        throw error;
    }
}

/**
 * Fetch categories dynamically from NocoDB for a specific user.
 * This is the core data retrieval function; other functions in this service should use its output.
 * @param {string} verifiedUserId - The ID of the user.
 * @returns {Promise<Object|null>} The mapped categories and lists.
 */
async function fetchCategoriesFromDB(verifiedUserId) {
    try {
        const categoriesTableId = NOCODB.TABLES.CATEGORIES;
        const version = await cacheStore.getGlobalVersion('category');
        const cacheKey = `cat:mapped:${version}:${verifiedUserId || 'global'}`;
        const cached = await cacheStore.get(cacheKey);
        if (cached !== null) {
            return cached;
        }

        if (!categoriesTableId) {
            logger.warn('Missing CATEGORIES_TABLE_ID, using fallback.');
            return null;
        }
        
        const params = { limit: 1000 };
        if (verifiedUserId) {
            params.where = `(user_id,eq,${verifiedUserId})`;
        }
        
        const { list: categories = [] } = await nocodbService.getRecords(categoriesTableId, params);
        
        const categoryMapping = {};
        const spendingCategories = [];
        const earningCategories = [];
        
        for (const category of categories) {
            if (category.Id && category.category_name) {
                categoryMapping[category.Id] = category.category_name;
                
                if (category.type === NOCODB.CONSTANTS.SPENDING_CATEGORY_TYPE) {
                    spendingCategories.push(category.Id);
                } else if (category.type === 'earning') {
                    earningCategories.push(category.Id);
                }
            }
        }
        
        const result = {
            mapping: categoryMapping,
            spendingCategories,
            earningCategories,
            allCategories: categories,
        };

        // Cache the successful result
        await cacheStore.set(cacheKey, result, CACHE_TTL);

        return result;
        
    } catch (error) {
        console.error('Error fetching categories dynamically:', error.message);
        return null;
    }
}

/**
 * Get category mapping with fallback to an empty object.
 */
async function getCategoryMapping(verifiedUserId) {
    const categoriesData = await fetchCategoriesFromDB(verifiedUserId);
    return categoriesData ? categoriesData.mapping : {};
}

/**
 * Get spending category IDs with fallback to an empty array.
 */
async function getSpendingCategoryIds(verifiedUserId) {
    const categoriesData = await fetchCategoriesFromDB(verifiedUserId);
    return categoriesData ? categoriesData.spendingCategories : [];
}

/**
 * Get earning category IDs dynamically.
 */
async function getEarningCategoryIds(verifiedUserId) {
    const categoriesData = await fetchCategoriesFromDB(verifiedUserId);
    return categoriesData ? categoriesData.earningCategories : [];
}

/**
 * Create the starter category set for a user who has no categories yet.
 * Idempotent: does nothing when the user already has at least one category.
 * Failures are logged and swallowed so account creation is never blocked.
 *
 * @param {string} verifiedUserId
 * @returns {Promise<{created: number}>}
 */
async function ensureDefaultCategories(verifiedUserId) {
    const tableId = NOCODB.TABLES.CATEGORIES;
    if (!tableId || !verifiedUserId) return { created: 0 };

    try {
        const existing = await nocodbService.getRecords(tableId, {
            where: `(user_id,eq,${verifiedUserId})`,
            limit: 1,
        });
        if ((existing.list || []).length > 0) {
            return { created: 0 };
        }

        let created = 0;
        for (const category of DEFAULT_CATEGORIES) {
            await nocodbService.createRecord(tableId, {
                category_name: category.name,
                type: category.type,
                user_id: verifiedUserId,
            });
            created += 1;
        }

        await clearCategoryCache();
        return { created };
    } catch (error) {
        console.error('Failed to create default categories:', error.message);
        return { created: 0 };
    }
}

/**
 * Resolve a category name to an existing category, creating it when missing.
 * Used by conversational entry (Telegram/AI) and demo-data seeding.
 *
 * @param {string} verifiedUserId
 * @param {string} categoryName
 * @param {'spending'|'earning'} [type]
 * @returns {Promise<{id: number, name: string}>}
 */
async function getOrCreateCategoryByName(verifiedUserId, categoryName, type = 'spending') {
    const desiredName = (categoryName || '').trim() || 'Other';
    const categoriesData = await fetchCategoriesFromDB(verifiedUserId);
    const mapping = categoriesData ? categoriesData.mapping : {};
    const normalized = normalizeTurkishChars(desiredName.toLowerCase());

    for (const [id, name] of Object.entries(mapping)) {
        if (normalizeTurkishChars(String(name).toLowerCase()) === normalized) {
            return { id: parseInt(id, 10), name };
        }
    }

    const tableId = NOCODB.TABLES.CATEGORIES;
    if (!tableId) {
        throw new Error('Categories table is not configured.');
    }

    const created = await nocodbService.createRecord(tableId, {
        category_name: desiredName,
        type,
        user_id: verifiedUserId,
    });
    await clearCategoryCache();

    return { id: created.Id, name: desiredName };
}

/**
 * Fetch raw categories for a user, optionally including global categories.
 * Results are cached for CACHE_TTL; category mutations must clear the cache.
 * @param {string} verifiedUserId
 * @param {boolean} [includeGlobal=false]
 * @returns {Promise<Array>} category records
 */
async function getCategoriesForUser(verifiedUserId, includeGlobal = false) {
    try {
        const categoriesTableId = NOCODB.TABLES.CATEGORIES;
        const version = await cacheStore.getGlobalVersion('category');
        const cacheKey = `cat:raw:${version}:${verifiedUserId || 'global'}:${includeGlobal ? 'with-global' : 'user-only'}`;
        const cached = await cacheStore.get(cacheKey);
        if (cached !== null) {
            return cached;
        }

        if (!categoriesTableId) {
            logger.warn('Missing CATEGORIES_TABLE_ID, using fallback.');
            return [];
        }

        const filters = [];
        if (verifiedUserId) {
            filters.push(`(user_id,eq,${verifiedUserId})`);
        }
        if (includeGlobal) {
            filters.push('(user_id,is,null)');
        }

        const params = { limit: 1000 };
        if (filters.length > 0) {
            params.where = filters.join('~or');
        }

        const { list: categories = [] } = await nocodbService.getRecords(categoriesTableId, params);
        await cacheStore.set(cacheKey, categories, CACHE_TTL);
        return categories;
    } catch (error) {
        console.error('Error fetching categories dynamically:', error.message);
        return [];
    }
}

/**
 * Clear the category cache (mainly for testing purposes).
 */
function clearCategoryCache() {
    return cacheStore.bumpGlobalVersion('category');
}

module.exports = {
    getCategories,
    fetchCategoriesFromDB,
    getCategoriesForUser,
    getCategoryMapping,
    getSpendingCategoryIds,
    getEarningCategoryIds,
    ensureDefaultCategories,
    getOrCreateCategoryByName,
    clearCategoryCache,
};
