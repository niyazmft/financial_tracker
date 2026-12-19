import { describe, it, expect, beforeEach } from 'vitest';
import {
    ONBOARDING_DRAFT_KEY,
    readOnboardingDraft,
    saveOnboardingDraft,
    clearOnboardingDraft
} from '@/utils/onboardingDraft';

describe('onboardingDraft', () => {
    beforeEach(() => {
        sessionStorage.clear();
    });

    it('saves and reads a draft for the matching user only', () => {
        saveOnboardingDraft({ uid: 'user-1', step: 2, currency: 'EUR', monthlyIncome: 42000 });

        expect(readOnboardingDraft('user-1')).toEqual({
            uid: 'user-1',
            step: 2,
            currency: 'EUR',
            monthlyIncome: 42000
        });
        expect(readOnboardingDraft('user-2')).toBeNull();
        expect(readOnboardingDraft(null)).toBeNull();
    });

    it('normalizes invalid step/income values', () => {
        saveOnboardingDraft({ uid: 'user-1', step: '2.9', currency: '', monthlyIncome: 'not-a-number' });

        expect(readOnboardingDraft('user-1')).toEqual({
            uid: 'user-1',
            step: 2,
            currency: 'TRY',
            monthlyIncome: 0
        });
    });

    it('ignores corrupt stored data', () => {
        sessionStorage.setItem(ONBOARDING_DRAFT_KEY, '{not-json');

        expect(readOnboardingDraft('user-1')).toBeNull();
    });

    it('clears the stored draft', () => {
        saveOnboardingDraft({ uid: 'user-1', step: 1, currency: 'USD', monthlyIncome: 5000 });
        clearOnboardingDraft();

        expect(sessionStorage.getItem(ONBOARDING_DRAFT_KEY)).toBeNull();
        expect(readOnboardingDraft('user-1')).toBeNull();
    });
});
