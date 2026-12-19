const express = require('express');
const { rateLimit } = require('express-rate-limit');
const router = express.Router();
const installmentController = require('../controllers/installmentController');
const { authenticateToken } = require('../middleware/authMiddleware');

const apiRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    message: { status: 'error', message: 'Too many requests, please try again later.' },
});

router.use(apiRateLimiter);

router.get('/', authenticateToken, installmentController.getInstallments);
router.patch('/', authenticateToken, installmentController.updateInstallment);
router.patch('/batch', authenticateToken, installmentController.batchUpdateInstallments);
router.delete('/:id', authenticateToken, installmentController.deleteInstallment);

module.exports = router;
