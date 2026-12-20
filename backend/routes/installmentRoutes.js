const express = require('express');
const { createRateLimiter: rateLimit } = require('../middleware/rateLimiter');
const router = express.Router();
const installmentController = require('../controllers/installmentController');
const { authenticateToken } = require('../middleware/authMiddleware');
const { responseCache } = require('../middleware/responseCache');

const apiRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    message: { status: 'error', message: 'Too many requests, please try again later.' },
});

router.use(apiRateLimiter);

router.get('/', authenticateToken, responseCache(), installmentController.getInstallments);
router.patch('/', authenticateToken, installmentController.updateInstallment);
router.patch('/batch', authenticateToken, installmentController.batchUpdateInstallments);
router.delete('/:id', authenticateToken, installmentController.deleteInstallment);

module.exports = router;
