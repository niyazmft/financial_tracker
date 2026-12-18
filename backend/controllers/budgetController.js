const budgetService = require('../services/budgetService');
const catchAsync = require('../utils/catchAsync');

const createBudget = catchAsync(async (req, res) => {
    const response = await budgetService.createBudget(req.user.uid, req.body);
    res.status(201).json(response);
});

const updateBudget = catchAsync(async (req, res) => {
    const response = await budgetService.updateBudget(req.user.uid, req.params.id, req.body);
    res.json(response);
});

const deleteBudget = catchAsync(async (req, res) => {
    await budgetService.deleteBudget(req.user.uid, req.params.id);
    res.json({ success: true, message: 'Budget deleted successfully.' });
});

const getActiveBudgets = catchAsync(async (req, res) => {
    const budgets = await budgetService.getActiveBudgets(req.user.uid);
    res.json({ success: true, budgets });
});

module.exports = {
    createBudget,
    updateBudget,
    deleteBudget,
    getActiveBudgets,
};
