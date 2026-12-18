const env = require('../config/env');
const logger = require('../config/logger');
const telegramStore = require('./telegramStore');
const aiService = require('./aiService');
const aiContextService = require('./aiContextService');
const expenseInputService = require('./expenseInputService');
const transactionService = require('./transactionService');

let polling = false;
let pollTimer = null;
let pollOffset = 0;

const isEnabled = () => Boolean(env.TELEGRAM.BOT_TOKEN);

const apiUrl = (method) => `https://api.telegram.org/bot${env.TELEGRAM.BOT_TOKEN}/${method}`;

async function callApi(method, payload) {
    if (!isEnabled()) {
        throw new Error('Telegram bot is not configured.');
    }
    const response = await fetch(apiUrl(method), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data.ok === false) {
        throw new Error(data.description || `Telegram API error ${response.status}`);
    }
    return data.result;
}

async function sendMessage(chatId, text) {
    if (!isEnabled()) return null;
    try {
        return await callApi('sendMessage', { chat_id: chatId, text });
    } catch (error) {
        logger.warn(`Telegram sendMessage failed: ${error.message}`);
        return null;
    }
}

const helpText = () => [
    'FinTrack bot',
    '',
    '/link CODE — connect this chat to your FinTrack account (get a code in FinTrack → Settings → Telegram)',
    '/add 240 groceries at Migros — log a spending transaction',
    '/ask how much did I spend on food last month? — ask about your data (needs AI)',
    '/summary — spending and income for the last 30 days',
    '/unlink — disconnect this chat',
].join('\n');

const formatPlainAmount = (value, currency = env.DEFAULT_CURRENCY) => `${Math.abs(Number(value) || 0).toFixed(2)} ${currency}`;

const last30DaysRange = () => {
    const end = new Date();
    const start = new Date();
    start.setDate(start.getDate() - 30);
    return {
        startDate: start.toISOString().slice(0, 10),
        endDate: end.toISOString().slice(0, 10),
    };
};

async function buildSummaryText(userId) {
    const { startDate, endDate } = last30DaysRange();
    const { transactions = [] } = await transactionService.getTransactions(userId, { startDate, endDate });

    let income = 0;
    let spending = 0;
    const byCategory = new Map();

    for (const t of transactions) {
        const amount = Number(t.amount) || 0;
        if (amount > 0) income += amount;
        if (amount < 0) {
            spending += Math.abs(amount);
            byCategory.set(t.category, (byCategory.get(t.category) || 0) + Math.abs(amount));
        }
    }

    const top = Array.from(byCategory.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([category, total]) => `• ${category}: ${formatPlainAmount(total)}`)
        .join('\n');

    return [
        `Last 30 days (${startDate} → ${endDate})`,
        `Income: ${formatPlainAmount(income)}`,
        `Spending: ${formatPlainAmount(spending)}`,
        top ? 'Top categories:\n' + top : 'No spending recorded yet.',
    ].join('\n');
}

/**
 * Handle one Telegram update (webhook body or getUpdates item).
 */
async function handleUpdate(update) {
    const message = update?.message || update?.edited_message;
    if (!message || !message.text) return;

    const chatId = message.chat?.id;
    const text = String(message.text).trim();
    if (!chatId || !text) return;

    if (text.startsWith('/')) {
        const [rawCommand, ...rest] = text.split(/\s+/);
        const command = rawCommand.split('@')[0].toLowerCase();
        const argText = rest.join(' ').trim();

        if (command === '/start' || command === '/help') {
            return sendMessage(chatId, helpText());
        }

        if (command === '/link') {
            if (!argText) {
                return sendMessage(chatId, 'Send /link CODE using the 6-digit code from FinTrack → Settings → Telegram.');
            }
            const linked = telegramStore.linkChat(argText.trim(), chatId);
            if (!linked) {
                return sendMessage(chatId, 'That code is invalid or expired. Generate a fresh one in FinTrack → Settings → Telegram.');
            }
            return sendMessage(chatId, 'Linked! You can now use /add, /ask, /summary and /unlink.');
        }

        if (command === '/unlink') {
            telegramStore.unlinkChat(chatId);
            return sendMessage(chatId, 'Unlinked. Send /link CODE to connect again.');
        }

        const userId = telegramStore.getUserIdForChat(chatId);
        if (!userId) {
            return sendMessage(chatId, 'This chat is not linked yet. Open FinTrack → Settings → Telegram to get a link code, then send /link CODE.');
        }

        if (command === '/add') {
            if (!argText) {
                return sendMessage(chatId, 'Example: /add 240 groceries at Migros yesterday');
            }
            try {
                const result = await expenseInputService.logExpenseFromText(userId, argText);
                return sendMessage(
                    chatId,
                    `Logged ${formatPlainAmount(result.parsed.amount)} — ${result.categoryName}` +
                    `${result.parsed.description ? ` (${result.parsed.description})` : ''} on ${result.transaction.date}.`
                );
            } catch (error) {
                return sendMessage(chatId, `Could not log that: ${error.message}`);
            }
        }

        if (command === '/ask') {
            if (!argText) {
                return sendMessage(chatId, 'Usage: /ask how much did I spend on food last month?');
            }
            if (!aiService.isEnabled()) {
                return sendMessage(chatId, 'AI is not configured on this server.');
            }
            try {
                const context = await aiContextService.buildAskContext(userId);
                const answer = await aiService.answerQuestion({ question: argText, context, userId });
                return sendMessage(chatId, answer);
            } catch (error) {
                return sendMessage(chatId, `Could not answer that: ${error.message}`);
            }
        }

        if (command === '/summary') {
            try {
                const summary = await buildSummaryText(userId);
                return sendMessage(chatId, summary);
            } catch (error) {
                return sendMessage(chatId, `Could not build a summary: ${error.message}`);
            }
        }

        return sendMessage(chatId, `Unknown command.\n\n${helpText()}`);
    }

    // Plain text from a linked chat is treated as an expense entry.
    const userId = telegramStore.getUserIdForChat(chatId);
    if (!userId) {
        return sendMessage(chatId, 'This chat is not linked yet. Open FinTrack → Settings → Telegram to get a link code, then send /link CODE.');
    }

    try {
        const result = await expenseInputService.logExpenseFromText(userId, text);
        return sendMessage(
            chatId,
            `Logged ${formatPlainAmount(result.parsed.amount)} — ${result.categoryName}` +
            `${result.parsed.description ? ` (${result.parsed.description})` : ''} on ${result.transaction.date}.`
        );
    } catch (error) {
        return sendMessage(chatId, `Could not log that: ${error.message}`);
    }
}

async function pollOnce() {
    const updates = await callApi('getUpdates', { offset: pollOffset, timeout: 25 });
    if (!Array.isArray(updates)) return;

    for (const update of updates) {
        if (typeof update.update_id === 'number') {
            pollOffset = Math.max(pollOffset, update.update_id + 1);
        }
        try {
            await handleUpdate(update);
        } catch (error) {
            logger.warn(`Telegram update handling failed: ${error.message}`);
        }
    }
}

function startPolling() {
    if (!isEnabled() || polling) return;

    polling = true;
    const loop = async () => {
        if (!polling) return;
        try {
            await pollOnce();
        } catch (error) {
            logger.warn(`Telegram polling failed: ${error.message}`);
        }
        if (polling) {
            pollTimer = setTimeout(loop, 1000);
        }
    };
    loop();
}

function stopPolling() {
    polling = false;
    if (pollTimer) clearTimeout(pollTimer);
    pollTimer = null;
}

module.exports = {
    isEnabled,
    sendMessage,
    handleUpdate,
    startPolling,
    stopPolling,
    helpText,
};
