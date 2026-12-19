const express = require('express');
const path = require('path');
const cors = require('cors');
const morgan = require('morgan');
const compression = require('compression');
const { rateLimit } = require('express-rate-limit');
const logger = require('./config/logger');
const env = require('./config/env');
const routes = require('./routes');
const AppError = require('./utils/AppError');
const errorHandler = require('./middleware/errorHandler');

const app = express();

// Trust a reverse proxy only when explicitly configured, so rate limiting
// keys on the real client IP instead of the proxy IP.
if (env.TRUST_PROXY) {
  const parsedTrustProxy = Number(env.TRUST_PROXY);
  app.set('trust proxy', Number.isNaN(parsedTrustProxy) ? env.TRUST_PROXY : parsedTrustProxy);
}

// Middleware configuration
app.use(compression());
app.use(morgan('combined', { stream: logger.stream }));
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'dist')));

// Routes
app.use('/', routes);

// Rate limiter for the SPA fallback / unmatched routes
const fallbackRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 600,
  message: { status: 'error', message: 'Too many requests, please try again later.' },
});

// Handle 404 or SPA Fallback
app.all('*', fallbackRateLimiter, (req, res, next) => {
  if (req.originalUrl.startsWith('/api')) {
    return next(new AppError(`Can't find ${req.originalUrl} on this server!`, 404));
  }
  // Serve index.html for non-API routes (SPA)
  res.sendFile(path.join(__dirname, '..', 'dist', 'index.html'));
});

// Global Error Handling Middleware
app.use(errorHandler);

module.exports = app;
