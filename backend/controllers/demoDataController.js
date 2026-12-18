const demoDataService = require('../services/demoDataService');
const catchAsync = require('../utils/catchAsync');

const seedDemoData = catchAsync(async (req, res) => {
    const result = await demoDataService.seedDemoData(req.user.uid);
    res.status(201).json({
        success: true,
        message: `Added ${result.created} sample transactions.`,
        created: result.created,
    });
});

const clearDemoData = catchAsync(async (req, res) => {
    const result = await demoDataService.clearDemoData(req.user.uid);
    res.json({
        success: true,
        message: `Removed ${result.deleted} sample transactions.`,
        deleted: result.deleted,
    });
});

module.exports = {
    seedDemoData,
    clearDemoData,
};
