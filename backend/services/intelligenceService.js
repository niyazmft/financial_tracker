const { detectSpendingAnomalies, detectMissingEntries, fetchAllTransactions } = require('./anomalyService');
const { computeForecast } = require('./cashFlowService');
const { getEarningCategoryIds } = require('./categoryService');
const { getLookaheadDates } = require('../utils/dateUtils');
const nocodbService = require('./nocodbService');
const env = require('../config/env');
const aiService = require('./aiService');
const logger = require('../config/logger');

/**
 * Builds a natural-language advisory statement based on forecast and anomalies.
 */
function buildAdvisory(forecast, anomalies, missingEntries) {
    const recentAnomalies = (anomalies || []).filter(a => {
        const ageMs = Date.now() - new Date(a.date).getTime();
        return ageMs < 7 * 86400000; // Flagged in last 7 days
    });

    const willDip = forecast.warnings.length > 0;
    const lowest = forecast.summaryMetrics.lowestProjectedBalance;
    
    let statement;

    if (willDip && recentAnomalies.length > 0) {
        statement = `Your balance is projected to dip to ${lowest.toFixed(0)} around ${forecast.warnings[0].date}. `
                  + `However, ${recentAnomalies.length} recent transaction(s) were flagged as one-time anomalies and have been normalized in this forecast. `
                  + `Your long-term spending trajectory remains within normal range.`;
    } else if (willDip) {
        statement = `Your balance is projected to drop below your warning threshold. Review upcoming installments and variable spending.`;
    } else if (recentAnomalies.length > 0) {
        statement = `A large one-time expense was detected recently, but your 30-day liquidity outlook remains stable.`;
    } else {
        statement = `Your financial outlook for the next 30 days looks healthy. No major risks detected.`;
    }

    if (missingEntries.length > 0) {
        statement += ` Note: ${missingEntries[0].message}`;
    }

    return statement;
}

/**
 * Calculates confidence bands (low/high bounds) for the projected balance.
 */
function computeConfidenceBands(dailyBalances, anomalyCount) {
    return dailyBalances.map((day, i) => {
        // Uncertainty grows over time (max 15% at day 30) 
        // and with the number of anomalies (3% per anomaly, max 10%)
        const timeUncertainty = (i / dailyBalances.length) * 0.15;
        const anomalyUncertainty = Math.min(anomalyCount * 0.03, 0.10);
        const totalUncertainty = timeUncertainty + anomalyUncertainty;

        return {
            ...day,
            low: day.balance * (1 - totalUncertainty),
            high: day.balance * (1 + totalUncertainty)
        };
    });
}

/**
 * Orchestrates the Intelligence Loop.
 */
const getUnifiedAdvisory = async (userId, settings = {}) => {
    const sensitivity = settings.sensitivity || 3;
    const duration = 30;
    const { startDate, endDate } = getLookaheadDates(duration);
    const tables = env.NOCODB.TABLES;

    // 1. Fetch the shared dataset once (and parallelize independent reads).
    const [transactions, budgetsRes, installmentsRes, earningCategoryIds] = await Promise.all([
        fetchAllTransactions(userId),
        nocodbService.getRecords(tables.BUDGETS, {
            where: `(user_id,eq,${userId})~and(is_active,eq,true)`,
            fields: 'Id,categories_id,target_amount,start_date,end_date'
        }),
        nocodbService.getRecords(tables.INSTALLMENTS, {
            where: `(user_id,eq,${userId})~and(start_date,ge,exactDate,${startDate})~and(start_date,le,exactDate,${endDate})~and(paid,eq,false)`,
            fields: 'start_date,installment_payment'
        }),
        getEarningCategoryIds(userId)
    ]);

    // 2. Run anomaly and missing-entry detection on the same transaction set.
    const anomalyEnabled = settings.userSettings === undefined
        ? true
        : Boolean(settings.userSettings.anomaly_detection_enabled);
    const [{ anomalies }, missingEntries] = await Promise.all([
        anomalyEnabled
            ? detectSpendingAnomalies(userId, sensitivity, transactions)
            : Promise.resolve({ anomalies: [] }),
        detectMissingEntries(userId, transactions)
    ]);
    const anomalyMask = new Set(anomalies.map(a => a.id));

    // 3. Compute forecast using anomaly normalization and the already-fetched data.
    const forecast = await computeForecast(userId, {
        duration,
        anomalyMask,
        preloaded: {
            transactions,
            settings: settings.userSettings,
            budgets: budgetsRes.list || [],
            installments: installmentsRes.list || [],
            earningCategoryIds
        }
    });

    // 3. Synthesize insights
    let advisoryStatement = buildAdvisory(forecast, anomalies, missingEntries);
    let aiGenerated = false;

    // When cloud AI is configured, prefer a generated insight but always fall
    // back to the deterministic template above on any failure.
    if (aiService.isEnabled()) {
        try {
            const aiStatement = await aiService.generateInsight({
                summary: forecast.summaryMetrics,
                warnings: forecast.warnings,
                anomalies,
                missingEntries,
                userId,
            });
            if (aiStatement) {
                advisoryStatement = aiStatement;
                aiGenerated = true;
            }
        } catch (error) {
            logger.warn('AI advisory generation failed, using template:', error.message);
        }
    }

    const dailyBalancesWithBands = computeConfidenceBands(forecast.dailyBalances, anomalies.length);

    return {
        success: true,
        advisoryStatement,
        aiGenerated,
        forecast: {
            ...forecast,
            dailyBalances: dailyBalancesWithBands
        },
        anomalies,
        missingEntries,
        dataFreshness: forecast.summaryMetrics.dataFreshness
    };
};

module.exports = {
    getUnifiedAdvisory
};
