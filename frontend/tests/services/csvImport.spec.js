import { describe, it, expect } from 'vitest';
import {
    detectDelimiter,
    autoDetectMapping,
    parseAmount,
    parseDate,
    mapRows,
} from '@/services/csvImport';

describe('csvImport helpers', () => {
    describe('detectDelimiter', () => {
        it('detects comma-separated files', () => {
            expect(detectDelimiter('date,amount,bank\n2026-01-01,10,Test')).toBe(',');
        });

        it('detects semicolon-separated files', () => {
            expect(detectDelimiter('Tarih;Tutar;Açıklama\n01.02.2026;1.234,56;Market')).toBe(';');
        });

        it('detects tab-separated files', () => {
            expect(detectDelimiter('date\tamount\tbank\n2026-01-01\t10\tTest')).toBe('\t');
        });
    });

    describe('autoDetectMapping', () => {
        it('maps canonical English headers case-insensitively', () => {
            const mapping = autoDetectMapping(['Date', 'Amount', 'Bank', 'Category', 'Description']);
            expect(mapping).toMatchObject({
                date: 0, amount: 1, bank: 2, category: 3, description: 4,
            });
        });

        it('maps Turkish bank headers', () => {
            const mapping = autoDetectMapping(['Tarih', 'Tutar', 'Banka', 'Kategori', 'Açıklama']);
            expect(mapping).toMatchObject({
                date: 0, amount: 1, bank: 2, category: 3, description: 4,
            });
        });
    });

    describe('parseAmount', () => {
        it('handles Turkish/European numbers', () => {
            expect(parseAmount('1.234,56')).toBe(1234.56);
            expect(parseAmount('150,00')).toBe(150);
            expect(parseAmount('₺1.234,56')).toBeCloseTo(1234.56);
        });

        it('handles US numbers and signs', () => {
            expect(parseAmount('1,234.56')).toBeCloseTo(1234.56);
            expect(parseAmount('-150.00')).toBe(-150);
            expect(parseAmount('(150,00)')).toBe(-150);
        });

        it('returns NaN for unreadable input', () => {
            expect(Number.isNaN(parseAmount('abc'))).toBe(true);
            expect(Number.isNaN(parseAmount(''))).toBe(true);
        });
    });

    describe('parseDate', () => {
        it('parses ISO and Turkish dates', () => {
            expect(parseDate('2026-03-18')).toBe('2026-03-18');
            expect(parseDate('18.03.2026')).toBe('2026-03-18');
            expect(parseDate('18/03/2026')).toBe('2026-03-18');
            expect(parseDate('03/18/2026')).toBe('2026-03-18');
        });

        it('returns empty string for invalid dates', () => {
            expect(parseDate('not a date')).toBe('');
            expect(parseDate('32.13.2026')).toBe('');
        });
    });

    describe('mapRows', () => {
        it('produces canonical rows and per-row errors', () => {
            const mapping = { date: 0, amount: 1, bank: 2, category: 3, description: 4, ref_no: 5 };
            const rows = mapRows(
                [
                    ['18.03.2026', '1.234,56', 'Akbank', 'Market', 'Migros', 'R1'],
                    ['bad-date', '', 'Akbank', '', 'Oops', ''],
                ],
                mapping
            );

            expect(rows).toHaveLength(2);
            expect(rows[0]).toMatchObject({
                rowNumber: 2,
                date: '2026-03-18',
                amount: 1234.56,
                bank: 'Akbank',
                category: 'Market',
                description: 'Migros',
                ref_no: 'R1',
                errors: [],
            });
            expect(rows[1].errors.length).toBeGreaterThan(0);
        });

        it('defaults bank to Imported when the column is absent', () => {
            const mapping = { date: 0, amount: 1, bank: -1, category: -1, description: -1, ref_no: -1 };
            const rows = mapRows([['2026-01-01', '10']], mapping);
            expect(rows[0].bank).toBe('Imported');
        });
    });
});
