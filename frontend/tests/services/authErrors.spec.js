import { describe, it, expect } from 'vitest';
import { mapAuthError } from '@/services/authErrors';

describe('mapAuthError', () => {
    it('maps known Firebase error codes to plain English', () => {
        expect(mapAuthError({ code: 'auth/invalid-credential', message: 'Firebase: Error' }))
            .toBe('Incorrect email or password.');
        expect(mapAuthError({ code: 'auth/email-already-in-use', message: 'Firebase: Error' }))
            .toBe('An account with this email already exists. Try logging in instead.');
        expect(mapAuthError({ code: 'auth/too-many-requests', message: 'Firebase: Error' }))
            .toBe('Too many attempts. Please wait a moment and try again.');
    });

    it('keeps the original message for unknown errors', () => {
        expect(mapAuthError(new Error('Invalid credentials'))).toBe('Invalid credentials');
    });

    it('falls back to a generic message when the error is empty', () => {
        expect(mapAuthError(null)).toBe('Something went wrong. Please try again.');
    });
});
