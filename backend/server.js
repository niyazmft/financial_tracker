const app = require('./app');
const logger = require('./config/logger');
const env = require('./config/env');
const telegramService = require('./services/telegramService');

const PORT = env.PORT;

const server = app.listen(PORT, '0.0.0.0', () => {
  logger.info(`Server is running on port ${PORT}`);

  if (env.TELEGRAM.POLLING && telegramService.isEnabled()) {
    logger.info('Telegram bot long-polling enabled');
    telegramService.startPolling();
  }
});

process.on('SIGINT', () => {
  logger.info('SIGINT signal received: closing HTTP server');
  telegramService.stopPolling();
  server.close(() => {
    logger.info('HTTP server closed');
    process.exit(0);
  });
});