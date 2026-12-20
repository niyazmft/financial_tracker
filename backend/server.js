const app = require('./app');
const logger = require('./config/logger');
const env = require('./config/env');
const telegramService = require('./services/telegramService');
const nocodbService = require('./services/nocodbService');
const cacheStore = require('./services/cacheStore');

const PORT = env.PORT;

const warmUpNocodb = async () => {
  const tableId = env.NOCODB && env.NOCODB.TABLES && env.NOCODB.TABLES.CATEGORIES;
  if (!tableId) return;
  const startedAt = Date.now();
  try {
    await nocodbService.getRecords(tableId, { limit: 1 });
    logger.info(`NocoDB warm-up query completed in ${Date.now() - startedAt}ms`);
  } catch (error) {
    logger.warn(`NocoDB warm-up query failed: ${error.message}`);
  }
};

const connectCache = async () => {
  if ((env.CACHE.BACKEND || 'memory').toLowerCase() !== 'redis') return;
  const client = await cacheStore.connect();
  if (client) {
    logger.info('Redis cache backend connected');
  } else {
    logger.warn('Redis cache backend unavailable; using in-memory cache behavior');
  }
};

const server = app.listen(PORT, '0.0.0.0', () => {
  logger.info(`Server is running on port ${PORT}`);
  void warmUpNocodb();
  void connectCache();

  if (env.TELEGRAM.POLLING && telegramService.isEnabled()) {
    logger.info('Telegram bot long-polling enabled');
    telegramService.startPolling();
  }
});

process.on('SIGINT', () => {
  logger.info('SIGINT signal received: closing HTTP server');
  telegramService.stopPolling();
  server.close(async () => {
    await cacheStore.close();
    logger.info('HTTP server closed');
    process.exit(0);
  });
});