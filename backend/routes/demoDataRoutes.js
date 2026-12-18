const express = require('express');
const router = express.Router();
const demoDataController = require('../controllers/demoDataController');
const { authenticateToken } = require('../middleware/authMiddleware');

router.use(authenticateToken);

router.post('/demo-data', demoDataController.seedDemoData);
router.delete('/demo-data', demoDataController.clearDemoData);

module.exports = router;
