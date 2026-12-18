const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');

const getStorePath = () => process.env.TELEGRAM_STORE_PATH || path.join(DATA_DIR, 'telegram-links.json');

const readStore = () => {
    try {
        const raw = fs.readFileSync(getStorePath(), 'utf8');
        const data = JSON.parse(raw);
        return { links: data.links || {}, codes: data.codes || {} };
    } catch {
        return { links: {}, codes: {} };
    }
};

const writeStore = (data) => {
    const storePath = getStorePath();
    fs.mkdirSync(path.dirname(storePath), { recursive: true });
    fs.writeFileSync(storePath, JSON.stringify(data, null, 2));
};

const pruneExpiredCodes = (data) => {
    const now = Date.now();
    for (const [code, entry] of Object.entries(data.codes)) {
        if (!entry || entry.expiresAt < now) {
            delete data.codes[code];
        }
    }
};

const CODE_TTL_MS = 5 * 60 * 1000;

/**
 * Create a short-lived 6-digit code the user can paste into Telegram to link
 * their chat to their FinTrack account. Previous codes for the same user are
 * invalidated.
 */
function createLinkCode(userId) {
    const data = readStore();
    pruneExpiredCodes(data);

    for (const [code, entry] of Object.entries(data.codes)) {
        if (entry.userId === userId) delete data.codes[code];
    }

    let code;
    do {
        code = String(Math.floor(100000 + Math.random() * 900000));
    } while (data.codes[code]);

    data.codes[code] = { userId, expiresAt: Date.now() + CODE_TTL_MS };
    writeStore(data);

    return { code, expiresInMinutes: 5 };
}

/**
 * Redeem a link code from a Telegram chat. Returns { userId } on success or
 * null when the code is unknown/expired.
 */
function linkChat(code, chatId) {
    const data = readStore();
    pruneExpiredCodes(data);

    const entry = data.codes[String(code || '').trim()];
    if (!entry) {
        writeStore(data);
        return null;
    }

    delete data.codes[String(code).trim()];
    data.links[String(chatId)] = { userId: entry.userId, linkedAt: new Date().toISOString() };
    writeStore(data);

    return { userId: entry.userId };
}

function getUserIdForChat(chatId) {
    const data = readStore();
    return data.links[String(chatId)]?.userId || null;
}

function unlinkChat(chatId) {
    const data = readStore();
    const existed = Boolean(data.links[String(chatId)]);
    delete data.links[String(chatId)];
    writeStore(data);
    return existed;
}

function unlinkUser(userId) {
    const data = readStore();
    let removed = 0;
    for (const [chatId, entry] of Object.entries(data.links)) {
        if (entry.userId === userId) {
            delete data.links[chatId];
            removed += 1;
        }
    }
    writeStore(data);
    return removed;
}

function getStatus(userId) {
    const data = readStore();
    const entry = Object.entries(data.links).find(([, link]) => link.userId === userId);
    if (!entry) return { linked: false };
    return { linked: true, chatId: entry[0], linkedAt: entry[1].linkedAt };
}

module.exports = {
    createLinkCode,
    linkChat,
    getUserIdForChat,
    unlinkChat,
    unlinkUser,
    getStatus,
};
