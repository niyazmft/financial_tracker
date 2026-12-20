const express = require('express');
const { createRateLimiter: rateLimit } = require('../middleware/rateLimiter');
const router = express.Router();
const nocodbController = require('../controllers/nocodbController');
const { authenticateToken } = require('../middleware/authMiddleware');
const { responseCache } = require('../middleware/responseCache');

const apiRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    message: { status: 'error', message: 'Too many requests, please try again later.' },
});

router.use(apiRateLimiter);

router.get('/categories', authenticateToken, responseCache(), nocodbController.getCategories);
router.get('/categories/types', authenticateToken, responseCache(), nocodbController.getCategoryTypes);
router.post('/categories', authenticateToken, nocodbController.createCategory);
router.patch('/categories/:id', authenticateToken, nocodbController.updateCategory);
router.delete('/categories/:id', authenticateToken, nocodbController.deleteCategory);
router.post('/items', authenticateToken, nocodbController.createItem);
router.patch('/items/:id', authenticateToken, nocodbController.updateItem);
router.delete('/items/:id', authenticateToken, nocodbController.deleteItem);
router.post('/installments', authenticateToken, nocodbController.createInstallment);

module.exports = router;
