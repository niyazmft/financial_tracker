/**
 * CSV import helpers: delimiter detection, header normalization/mapping and
 * locale-aware date/amount parsing (Turkish + US/EU formats).
 */

export const CANONICAL_FIELDS = ['date', 'amount', 'bank', 'category', 'description', 'ref_no'];

const HEADER_ALIASES = {
    date: ['date', 'tarih', 'islem tarihi', 'transaction date', 'datum', 'booking date'],
    amount: ['amount', 'tutar', 'islem tutari', 'value', 'miktar', 'tutar tl', 'amount tl'],
    bank: ['bank', 'banka', 'bank name', 'hesap', 'account'],
    category: ['category', 'kategori', 'kategori adi', 'category name'],
    description: ['description', 'aciklama', 'details', 'memo', 'narration', 'islem aciklamasi'],
    ref_no: ['ref_no', 'ref', 'reference', 'referans', 'islem no', 'islem numarasi', 'transaction id'],
};

export const normalizeText = (value) => String(value ?? '')
    .replace(/^\uFEFF/, '')
    .replace(/ı/g, 'i')
    .replace(/İ/g, 'I')
    .replace(/ğ/g, 'g')
    .replace(/Ğ/g, 'G')
    .replace(/ü/g, 'u')
    .replace(/Ü/g, 'U')
    .replace(/ş/g, 's')
    .replace(/Ş/g, 'S')
    .replace(/ö/g, 'o')
    .replace(/Ö/g, 'O')
    .replace(/ç/g, 'c')
    .replace(/Ç/g, 'C')
    .toLowerCase();

export const normalizeHeader = (header) => normalizeText(header)
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/**
 * Pick the most likely delimiter by counting candidates outside quotes.
 */
export const detectDelimiter = (text) => {
    const candidates = [',', ';', '\t', '|'];
    const lines = String(text || '').split(/\r?\n/).filter(l => l.trim() !== '').slice(0, 5);
    if (lines.length === 0) return ',';

    let best = ',';
    let bestScore = -1;

    for (const candidate of candidates) {
        const counts = lines.map(line => countDelimiter(line, candidate));
        const first = counts[0] || 0;
        if (first === 0) continue;
        const consistent = counts.every(c => c === first);
        const score = consistent ? first * 10 : first;
        if (score > bestScore) {
            bestScore = score;
            best = candidate;
        }
    }
    return best;
};

const countDelimiter = (line, delimiter) => {
    let count = 0;
    let inQuotes = false;
    for (let i = 0; i < line.length; i += 1) {
        const char = line[i];
        if (char === '"') {
            if (inQuotes && line[i + 1] === '"') i += 1;
            else inQuotes = !inQuotes;
        } else if (!inQuotes && char === delimiter) {
            count += 1;
        }
    }
    return count;
};

/**
 * Match headers to canonical fields. Returns a mapping of canonical field name
 * to column index, or -1 when no match was found.
 */
export const autoDetectMapping = (headers) => {
    const normalized = headers.map(normalizeHeader);
    const mapping = {};

    for (const field of CANONICAL_FIELDS) {
        const aliases = HEADER_ALIASES[field];
        let index = normalized.findIndex(h => aliases.includes(h));
        if (index === -1) {
            index = normalized.findIndex(h => aliases.some(alias => h.includes(alias)));
        }
        mapping[field] = index;
    }
    return mapping;
};

/**
 * Parse a money value written as "150.00", "150,00", "1.234,56", "1,234.56",
 * "₺1.234,56" or "(150,00)" (accounting negative).
 */
export const parseAmount = (raw) => {
    if (typeof raw === 'number') return Number.isFinite(raw) ? raw : NaN;
    if (raw === null || raw === undefined) return NaN;

    let text = String(raw).trim();
    if (!text) return NaN;

    let negative = false;
    if (/^\(.*\)$/.test(text)) {
        negative = true;
        text = text.slice(1, -1);
    }
    if (text.startsWith('-')) {
        negative = true;
        text = text.slice(1);
    } else if (text.startsWith('+')) {
        text = text.slice(1);
    }

    text = text.replace(/[₺$€£\s]/g, '').replace(/[A-Za-z]/g, '');
    if (!text) return NaN;

    const hasComma = text.includes(',');
    const hasDot = text.includes('.');

    if (hasComma && hasDot) {
        if (text.lastIndexOf(',') > text.lastIndexOf('.')) {
            text = text.replace(/\./g, '').replace(',', '.');
        } else {
            text = text.replace(/,/g, '');
        }
    } else if (hasComma) {
        if (/^\d{1,3}(,\d{3})+$/.test(text)) {
            text = text.replace(/,/g, '');
        } else {
            text = text.replace(',', '.');
        }
    } else if (hasDot) {
        if (/^\d{1,3}(\.\d{3})+$/.test(text) && !/\.\d{1,2}$/.test(text)) {
            text = text.replace(/\./g, '');
        }
    }

    const value = Number.parseFloat(text);
    if (!Number.isFinite(value)) return NaN;
    return negative ? -value : value;
};

/**
 * Parse common date formats into YYYY-MM-DD. Returns '' when unparseable.
 */
export const parseDate = (raw) => {
    if (raw === null || raw === undefined) return '';
    const text = String(raw).trim();
    if (!text) return '';

    // YYYY-MM-DD or YYYY/MM/DD
    let match = text.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
    if (match) {
        return formatIsoDate(Number(match[1]), Number(match[2]), Number(match[3]));
    }

    // DD/MM/YYYY, DD.MM.YYYY, DD-MM-YYYY (or MM/DD/YYYY when unambiguous)
    match = text.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/);
    if (match) {
        let year = Number(match[3]);
        if (year < 100) year += 2000;
        let first = Number(match[1]);
        let second = Number(match[2]);
        if (first > 12 && second <= 12) {
            // already DD/MM
        } else if (second > 12 && first <= 12) {
            // MM/DD/Y -> swap
            [first, second] = [second, first];
        }
        return formatIsoDate(year, second, first);
    }

    const parsed = new Date(text);
    if (!Number.isNaN(parsed.getTime())) {
        return formatIsoDate(parsed.getFullYear(), parsed.getMonth() + 1, parsed.getDate());
    }
    return '';
};

const formatIsoDate = (year, month, day) => {
    if (!year || !month || !day || month > 12 || day > 31) return '';
    const date = new Date(Date.UTC(year, month - 1, day));
    if (
        date.getUTCFullYear() !== year ||
        date.getUTCMonth() !== month - 1 ||
        date.getUTCDate() !== day
    ) return '';
    return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
};

/**
 * Decode a CSV file buffer. Detects UTF-16 BOMs, tries strict UTF-8 and falls
 * back to windows-1254 (common for Turkish bank exports).
 */
export const decodeCsvBuffer = (buffer) => {
    const bytes = new Uint8Array(buffer);
    if (bytes[0] === 0xFF && bytes[1] === 0xFE) {
        return new TextDecoder('utf-16le').decode(buffer);
    }
    if (bytes[0] === 0xFE && bytes[1] === 0xFF) {
        return new TextDecoder('utf-16be').decode(buffer);
    }
    try {
        return new TextDecoder('utf-8', { fatal: true }).decode(buffer);
    } catch {
        try {
            return new TextDecoder('windows-1254').decode(buffer);
        } catch {
            return new TextDecoder().decode(buffer);
        }
    }
};

/**
 * Turn parsed CSV rows into canonical transaction objects.
 * `mapping` maps canonical field names to column indices.
 */
export const mapRows = (rows, mapping) => {
    const getCell = (cells, field) => {
        const index = mapping[field];
        return index >= 0 && index < cells.length ? String(cells[index] ?? '').trim() : '';
    };

    return rows.map((cells, i) => {
        const rawDate = getCell(cells, 'date');
        const rawAmount = getCell(cells, 'amount');
        const date = parseDate(rawDate);
        const amount = parseAmount(rawAmount);
        const errors = [];

        if (!date) errors.push(rawDate ? `Unrecognised date "${rawDate}"` : 'Date is missing');
        if (!Number.isFinite(amount)) errors.push(rawAmount ? `Unrecognised amount "${rawAmount}"` : 'Amount is missing');

        return {
            rowNumber: i + 2,
            date,
            amount: Number.isFinite(amount) ? amount : null,
            bank: getCell(cells, 'bank') || 'Imported',
            category: getCell(cells, 'category'),
            description: getCell(cells, 'description'),
            ref_no: getCell(cells, 'ref_no'),
            errors,
        };
    });
};
