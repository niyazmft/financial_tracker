const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

const optionalInt = (value, fallback) => {
    if (value === undefined || value === null || value === '') return fallback;
    const parsed = parseInt(value, 10);
    return Number.isFinite(parsed) ? parsed : fallback;
};

module.exports = {
    PORT: process.env.PORT || 3000,
    FRONTEND_URL: process.env.FRONTEND_URL || `http://localhost:${process.env.PORT || 3000}`,
    NODE_ENV: process.env.NODE_ENV || 'development',
    LOG_LEVEL: process.env.LOG_LEVEL || 'info',
    DEFAULT_CURRENCY: process.env.DEFAULT_CURRENCY || 'TRY',
    // When set (e.g. "1" for one proxy hop), enables Express trust proxy so
    // rate limiting keys on the real client IP.
    TRUST_PROXY: process.env.TRUST_PROXY || '',
    // In-memory per-user API GET response cache TTL in ms. Set to 0 to disable.
    RESPONSE_CACHE_TTL_MS: optionalInt(process.env.RESPONSE_CACHE_TTL_MS, 45000),

    // Shared cache backend: memory (default, per-process), redis (shared across
    // instances, requires REDIS_URL), or none (disable caching).
    CACHE: {
        BACKEND: (process.env.CACHE_BACKEND || 'memory').toLowerCase(),
        REDIS_URL: process.env.REDIS_URL || '',
        KEY_PREFIX: process.env.CACHE_KEY_PREFIX || 'fintrack:',
    },

    // NocoDB Configuration
    NOCODB: {
        API_URL: process.env.NOCODB_API_URL,
        API_TOKEN: process.env.NOCODB_API_TOKEN,
        TIMEOUT_MS: optionalInt(process.env.NOCODB_TIMEOUT_MS, 15000),
        // Optional opt-in IP override for the NOCODB_API_URL hostname.
        // Leave empty to use standard DNS (cloud/local default).
        RESOLVE_IP: process.env.NOCODB_RESOLVE_IP || '',
        TABLES: {
            BANK_STATEMENTS: process.env.BANK_STATEMENTS_TABLE_ID,
            CATEGORIES: process.env.CATEGORIES_TABLE_ID,
            ITEMS: process.env.ITEMS_TABLE_ID,
            TAGGING_RULES: process.env.TAGGING_RULES_TABLE_ID,
            SUBSCRIPTIONS: process.env.SUBSCRIPTIONS_TABLE_ID,
            INSTALLMENTS: process.env.INSTALLMENTS_PER_RECORD_TABLE_ID,
            BUDGETS: process.env.BUDGET_MANAGER_TABLE_ID,
            USER_SETTINGS: process.env.USER_SETTINGS_TABLE_ID,
            SAVINGS_GOALS: process.env.SAVINGS_GOALS_TABLE_ID,
        },
        CONSTANTS: {
            SALARY_CATEGORY_ID: process.env.SALARY_CATEGORY_ID || 10,
            SPENDING_CATEGORY_TYPE: process.env.SPENDING_CATEGORY_TYPE || 'spending',
        }
    },

    // Firebase Configuration
    FIREBASE: {
        SERVICE_ACCOUNT: process.env.FIREBASE_SERVICE_ACCOUNT_KEY_JSON,
        CLIENT_CONFIG: {
            apiKey: process.env.REACT_APP_FIREBASE_API_KEY,
            authDomain: process.env.REACT_APP_FIREBASE_AUTH_DOMAIN,
            projectId: process.env.REACT_APP_FIREBASE_PROJECT_ID,
            storageBucket: process.env.REACT_APP_FIREBASE_STORAGE_BUCKET,
            messagingSenderId: process.env.REACT_APP_FIREBASE_MESSAGING_SENDER_ID,
            appId: process.env.REACT_APP_FIREBASE_APP_ID,
            measurementId: process.env.REACT_APP_FIREBASE_MEASUREMENT_ID,
        }
    },

    // Email Configuration
    SMTP: {
        HOST: process.env.SMTP_HOST || 'smtp.gmail.com',
        PORT: process.env.SMTP_PORT || 587,
        USER: process.env.SMTP_USER,
        PASS: process.env.SMTP_PASS,
        FROM: process.env.SMTP_FROM
    },

    // Cloud AI Configuration (optional — features degrade gracefully when unset)
    AI: {
        API_KEY: process.env.AI_API_KEY || '',
        BASE_URL: process.env.AI_BASE_URL || 'https://api.openai.com/v1',
        MODEL: process.env.AI_MODEL || 'gpt-4o-mini',
        CHEAP_MODEL: process.env.AI_CHEAP_MODEL || process.env.AI_MODEL || 'gpt-4o-mini',
        MONTHLY_CALL_LIMIT: parseInt(process.env.AI_MONTHLY_CALL_LIMIT || '200', 10),
        ENABLED: process.env.AI_FEATURES_ENABLED !== 'false',
        TIMEOUT_MS: parseInt(process.env.AI_TIMEOUT_MS || '20000', 10),
    },

    // Telegram Bot Configuration (optional)
    TELEGRAM: {
        BOT_TOKEN: process.env.TELEGRAM_BOT_TOKEN || '',
        BOT_USERNAME: process.env.TELEGRAM_BOT_USERNAME || '',
        WEBHOOK_SECRET: process.env.TELEGRAM_WEBHOOK_SECRET || '',
        POLLING: process.env.TELEGRAM_POLLING === 'true',
    }
};