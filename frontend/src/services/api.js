/**
 * API Service - Standalone module for backend communication
 */

const API_BASE = '/api';
const GET_CACHE_TTL_MS = 30 * 1000;
const CACHEABLE_GET_PATTERNS = [
    /^\/api\/nocodb\/categories/,
    /^\/api\/installments/,
    /^\/api\/transactions/,
    /^\/api\/budgets\//,
    /^\/api\/subscriptions/,
    /^\/api\/savings-goals/,
    /^\/api\/cash-flow-forecast/,
    /^\/api\/spending\//,
    /^\/api\/salary\//,
    /^\/api\/anomalies/
];

const isCacheableGet = (method, url) => method === 'GET'
    && CACHEABLE_GET_PATTERNS.some((pattern) => pattern.test(url));

const isTestEnv = typeof import.meta !== 'undefined'
    && import.meta.env
    && import.meta.env.MODE === 'test';

async function apiRequest(url, options = {}) {
    const { signal, ...fetchOptions } = options;
    const response = await fetch(url, { ...fetchOptions, cache: 'no-store', signal });
    
    if (!response.ok) {
        const errorBody = await response.json().catch(() => ({ message: 'No error body' }));
        const error = new Error(`HTTP error! status: ${response.status}, message: ${errorBody.message}`);
        error.status = response.status;
        throw error;
    }
    
    return response.status === 204 ? null : response.json();
}

async function authenticatedRequest(url, options = {}, getToken, store = null, onInvalidate = null) {
    const method = (options.method || 'GET').toUpperCase();
    const cacheable = Boolean(store) && isCacheableGet(method, url);

    const buildOptions = (token) => ({
        ...options,
        headers: {
            ...options.headers,
            'Authorization': `Bearer ${token}`
        }
    });

    const token = await getToken(false);
    const cacheKey = cacheable ? `${token}|${url}` : null;

    if (cacheable) {
        const cached = store.cache.get(cacheKey);
        if (cached && cached.expiresAt > Date.now()) {
            return cached.data;
        }
        if (cached) store.cache.delete(cacheKey);
        const pending = store.inflight.get(cacheKey);
        if (pending) return pending;
    }

    const invalidate = () => {
        if (store) {
            store.cache.clear();
            store.inflight.clear();
        }
        if (onInvalidate) onInvalidate();
    };

    const storeResult = (result, usedToken) => {
        if (!store) return;
        if (cacheable) {
            store.cache.set(`${usedToken}|${url}`, { data: result, expiresAt: Date.now() + GET_CACHE_TTL_MS });
        } else if (method !== 'GET') {
            invalidate();
        }
    };

    const perform = async () => {
        try {
            const result = await apiRequest(url, buildOptions(token));
            storeResult(result, token);
            return result;
        } catch (error) {
            if (error && error.status === 401) {
                // Retry once with a force-refreshed token in case the cached one expired.
                if (store && cacheable) store.cache.delete(cacheKey);
                const refreshedToken = await getToken(true);
                const result = await apiRequest(url, buildOptions(refreshedToken));
                storeResult(result, refreshedToken);
                return result;
            }
            throw error;
        }
    };

    if (cacheable) {
        const promise = perform().finally(() => {
            store.inflight.delete(cacheKey);
        });
        store.inflight.set(cacheKey, promise);
        return promise;
    }

    return perform();
}

const buildPublicSetupEndpoints = (request, apiRequest) => ({
    getFirebaseConfig: (signal) => apiRequest(`${API_BASE}/firebase-config`, { signal }),
    requestPasswordReset: (email, signal) => apiRequest(`${API_BASE}/request-password-reset`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
    signal
    }),
    sendWelcomeEmail: (signal) => request(`${API_BASE}/send-welcome-email`, {
    method: 'POST',
    signal
    })
});

const buildLogsEndpoints = (request) => ({
    logError: (errorData, signal) => request(`${API_BASE}/log-error`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(errorData),
    signal
    })
});

const buildFinanceDataEndpoints = (request) => ({
    fetchSalaryData: (signal) => request(`${API_BASE}/salary/last-month`, { signal }),
    fetchCustomRangeSalaryData: (startDate, endDate, signal) => request(`${API_BASE}/salary/custom-range?startDate=${startDate}&endDate=${endDate}`, { signal }),
    fetchMonthlySpendingData: (startDate, endDate, signal) => {
    let url = `${API_BASE}/spending/monthly-data`;
    if (startDate && endDate) url += `?startDate=${startDate}&endDate=${endDate}`;
    return request(url, { signal });
    },
    fetchMonthlySpendingDataWithRange: (startDate, endDate, signal) => {
    const url = `${API_BASE}/spending/monthly-data?startDate=${startDate}&endDate=${endDate}`;
    return request(url, { signal });
    },
    fetchCategorySpendingData: (startDate, endDate, signal) => {
    const url = `${API_BASE}/spending/categories?startDate=${startDate}&endDate=${endDate}`;
    return request(url, { signal });
    }
});

const buildNocodbResourcesEndpoints = (request) => ({
    fetchCategories: (params = null, signal) => {
    const query = { includeGlobal: 'true', ...(params || {}) };
    const url = `${API_BASE}/nocodb/categories?${new URLSearchParams(query).toString()}`;
    return request(url, { signal });
    },
    fetchCategoryTypes: (signal) => request(`${API_BASE}/nocodb/categories/types`, { signal })
});

const buildBudgetsEndpoints = (request) => ({
    fetchActiveBudgets: (signal) => request(`${API_BASE}/budgets/active`, { signal }),
    createBudget: (data, signal) => request(`${API_BASE}/proxy/budgets`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
    signal
    }),
    updateBudget: (id, data, signal) => request(`${API_BASE}/proxy/budgets/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
    signal
    }),
    deleteBudget: (id, signal) => request(`${API_BASE}/proxy/budgets/${id}`, { method: 'DELETE', signal })
});

const buildCategoriesItemsEndpoints = (request) => ({
    createCategory: (name, type, signal) => request(`${API_BASE}/nocodb/categories`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ category_name: name, type }),
    signal
    }),
    updateCategory: (id, data, signal) => request(`${API_BASE}/nocodb/categories/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
    signal
    }),
    deleteCategory: (id, targetCategoryId, signal) => request(`${API_BASE}/nocodb/categories/${id}`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ targetCategoryId }),
    signal
    }),
    createItem: (itemName, categoryId, signal) => request(`${API_BASE}/nocodb/items`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ item_name: itemName, categories_id: categoryId }),
    signal
    }),
    updateItem: (itemId, itemName, signal) => request(`${API_BASE}/nocodb/items/${itemId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ item_name: itemName }),
    signal
    })
});

const buildInstallmentsEndpoints = (request) => ({
    fetchInstallments: (signal) => request(`${API_BASE}/installments`, { signal }),
    createInstallmentRecord: (data, signal) => request(`${API_BASE}/nocodb/installments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
    signal
    }),
    createInstallmentPlan: (data, signal) => request(`${API_BASE}/installment-plans`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
    signal
    }),
    markInstallmentAsPaid: (id, paid, signal) => request(`${API_BASE}/installments`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, paid }),
    signal
    }),
    updateInstallmentsBatch: (updates, signal) => request(`${API_BASE}/installments/batch`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updates),
    signal
    }),
    deleteInstallmentPlan: (itemId, signal) => request(`${API_BASE}/nocodb/items/${itemId}`, { method: 'DELETE', signal }),
    deleteInstallment: (id, signal) => request(`${API_BASE}/installments/${id}`, { method: 'DELETE', signal })
});

const buildCashFlowEndpoints = (request) => ({
    fetchCashFlowForecast: (days = 30, signal) => request(`${API_BASE}/cash-flow-forecast?duration=${days}`, { signal }),
    fetchCashFlowWarnings: (signal) => request(`${API_BASE}/proxy/cash-flow-warnings`, { signal })
});

const buildTransactionsEndpoints = (request) => ({
    fetchTransactions: (startDate = null, endDate = null, signal) => {
    let url = `${API_BASE}/transactions`;
    if (startDate && endDate) url += `?startDate=${startDate}&endDate=${endDate}`;
    return request(url, { signal });
    },
    fetchTransactionById: (id, signal) => request(`${API_BASE}/transactions/${id}`, { signal }),
    createTransaction: (data, signal) => request(`${API_BASE}/transactions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
    signal
    }),
    updateTransaction: (id, data, signal) => request(`${API_BASE}/transactions/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
    signal
    }),
    deleteTransaction: (id, signal) => request(`${API_BASE}/transactions/${id}`, { method: 'DELETE', signal }),
    importTransactionsJSON: (transactions, signal) => request(`${API_BASE}/transactions/import-json`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(transactions),
    signal
    })
});

const buildSubscriptionsEndpoints = (request) => ({
    fetchSubscriptions: (signal) => request(`${API_BASE}/subscriptions`, { signal }),
    createSubscription: (data, signal) => request(`${API_BASE}/subscriptions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
    signal
    }),
    updateSubscription: (id, data, signal) => request(`${API_BASE}/subscriptions/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
    signal
    }),
    deleteSubscription: (id, signal) => request(`${API_BASE}/subscriptions/${id}`, { method: 'DELETE', signal })
});

const buildSettingsEndpoints = (request) => ({
    getUserSettings: (signal) => request(`${API_BASE}/user-settings`, { signal }),
    updateUserSettings: (data, signal) => request(`${API_BASE}/user-settings`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
    signal
    }),
    recalculateMonthlyIncomeEstimate: (signal) => request(`${API_BASE}/proxy/monthly-income-estimate/recalculate`, { signal })
});

const buildTaggingRulesEndpoints = (request) => ({
    fetchTaggingRules: (signal) => request(`${API_BASE}/tagging-rules`, { signal }),
    createTaggingRule: (data, signal) => request(`${API_BASE}/tagging-rules`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
    signal
    }),
    updateTaggingRule: (id, data, signal) => request(`${API_BASE}/tagging-rules/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
    signal
    }),
    deleteTaggingRule: (id, signal) => request(`${API_BASE}/tagging-rules/${id}`, { method: 'DELETE', signal })
});

const buildSavingsGoalsEndpoints = (request) => ({
    fetchSavingsGoals: (signal) => request(`${API_BASE}/savings-goals`, { signal }),
    createSavingsGoal: (data, signal) => request(`${API_BASE}/savings-goals`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
    signal
    }),
    updateSavingsGoal: (id, data, signal) => request(`${API_BASE}/savings-goals/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
    signal
    }),
    deleteSavingsGoal: (id, signal) => request(`${API_BASE}/savings-goals/${id}`, { method: 'DELETE', signal })
});

const buildAnomaliesEndpoints = (request) => ({
    fetchAnomalies: (signal) => request(`${API_BASE}/anomalies`, { signal }),
    fetchAdvisory: (signal) => request(`${API_BASE}/anomalies/advisory`, { signal })
});

const buildDemoDataEndpoints = (request) => ({
    seedDemoData: (signal) => request(`${API_BASE}/demo-data`, { method: 'POST', signal }),
    clearDemoData: (signal) => request(`${API_BASE}/demo-data`, { method: 'DELETE', signal })
});

const buildAiEndpoints = (request) => ({
    aiStatus: (signal) => request(`${API_BASE}/ai/status`, { signal }),
    aiCsvMapping: (headers, sampleRows, signal) => request(`${API_BASE}/ai/csv-mapping`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ headers, sampleRows }),
    signal
    }),
    aiSuggestCategories: (transactions, signal) => request(`${API_BASE}/ai/suggest-categories`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ transactions }),
    signal
    }),
    aiAsk: (question, signal) => request(`${API_BASE}/ai/ask`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question }),
    signal
    }),
    aiBudgetDraft: (signal) => request(`${API_BASE}/ai/budget-draft`, { method: 'POST', signal }),
    aiParseExpense: (text, signal) => request(`${API_BASE}/ai/parse-expense`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
    signal
    })
});

const buildTelegramEndpoints = (request) => ({
    getTelegramStatus: (signal) => request(`${API_BASE}/telegram/status`, { signal }),
    createTelegramLinkCode: (signal) => request(`${API_BASE}/telegram/link-code`, { method: 'POST', signal }),
    unlinkTelegram: (signal) => request(`${API_BASE}/telegram/link`, { method: 'DELETE', signal })
});

export const api = (getToken) => {
    const store = { cache: new Map(), inflight: new Map() };
    const clearCache = () => {
        store.cache.clear();
        store.inflight.clear();
    };

    let channel = null;
    const broadcastInvalidation = () => {
        if (channel && typeof channel.postMessage === 'function') {
            channel.postMessage('invalidate');
        }
    };

    // In the browser, invalidate cache across tabs and when returning to the tab.
    if (!isTestEnv && typeof window !== 'undefined') {
        if (typeof window.BroadcastChannel === 'function') {
            channel = new window.BroadcastChannel('fintrack-api-cache');
            channel.onmessage = clearCache;
        }
        window.addEventListener('focus', clearCache);
        if (typeof document !== 'undefined') {
            document.addEventListener('visibilitychange', () => {
                if (document.visibilityState === 'visible') clearCache();
            });
        }
    }

    const request = (url, options) => authenticatedRequest(url, options, getToken, store, broadcastInvalidation);

    return {
        clearCache,
        ...buildPublicSetupEndpoints(request, apiRequest),
        ...buildLogsEndpoints(request),
        ...buildFinanceDataEndpoints(request),
        ...buildNocodbResourcesEndpoints(request),
        ...buildBudgetsEndpoints(request),
        ...buildCategoriesItemsEndpoints(request),
        ...buildInstallmentsEndpoints(request),
        ...buildCashFlowEndpoints(request),
        ...buildTransactionsEndpoints(request),
        ...buildSubscriptionsEndpoints(request),
        ...buildSettingsEndpoints(request),
        ...buildTaggingRulesEndpoints(request),
        ...buildSavingsGoalsEndpoints(request),
        ...buildAnomaliesEndpoints(request),
        ...buildDemoDataEndpoints(request),
        ...buildAiEndpoints(request),
        ...buildTelegramEndpoints(request)
    };
};
