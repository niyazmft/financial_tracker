import { describe, it, expect, beforeEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useSettingsStore } from '@/stores/settings';
import { useApi } from '@/services/apiInstance';

vi.mock('@/services/apiInstance', () => ({
    useApi: vi.fn()
}));

describe('Settings Store', () => {
    let store;

    beforeEach(() => {
        setActivePinia(createPinia());
        store = useSettingsStore();
        vi.clearAllMocks();
        localStorage.clear();
    });

    it('resetSettings clears account-scoped state and cached onboarding flag', () => {
        localStorage.setItem('hasCompletedOnboarding', 'true');
        store.loaded = true;
        store.hasCompletedOnboarding = true;
        store.currency = 'EUR';
        store.userSettings = { monthly_income_estimate: 5000 };
        store.dismissedWarnings = { warning: '2026-12-20' };

        store.resetSettings();

        expect(store.loaded).toBe(false);
        expect(store.hasCompletedOnboarding).toBe(false);
        expect(store.currency).toBe('TRY');
        expect(store.userSettings).toBeNull();
        expect(store.dismissedWarnings).toEqual({});
        expect(localStorage.getItem('hasCompletedOnboarding')).toBeNull();
    });

    it('fetchSettings marks settings loaded and applies onboarding state', async () => {
        useApi.mockReturnValue({
            getUserSettings: vi.fn().mockResolvedValue({
                currency: 'EUR',
                onboarding_completed: false,
                dismissed_warnings: null
            })
        });

        await store.fetchSettings();

        expect(store.loaded).toBe(true);
        expect(store.currency).toBe('EUR');
        expect(store.hasCompletedOnboarding).toBe(false);
        expect(localStorage.getItem('hasCompletedOnboarding')).toBe('false');
    });
});
