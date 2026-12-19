export const ONBOARDING_DRAFT_KEY = 'fintrack:onboardingDraft';

const getStorage = (storage) => storage || (typeof sessionStorage !== 'undefined' ? sessionStorage : null);

export const readOnboardingDraft = (userId, storage) => {
    if (!userId) return null;
    const store = getStorage(storage);
    if (!store) return null;
    try {
        const raw = store.getItem(ONBOARDING_DRAFT_KEY);
        if (!raw) return null;
        const draft = JSON.parse(raw);
        if (!draft || draft.uid !== userId) return null;
        return draft;
    } catch {
        return null;
    }
};

export const saveOnboardingDraft = (draft, storage) => {
    const store = getStorage(storage);
    if (!store || !draft || !draft.uid) return;
    try {
        store.setItem(ONBOARDING_DRAFT_KEY, JSON.stringify({
            uid: draft.uid,
            step: Number.isFinite(Number(draft.step)) ? Math.max(0, Math.trunc(Number(draft.step))) : 0,
            currency: draft.currency || 'TRY',
            monthlyIncome: Number.isFinite(Number(draft.monthlyIncome)) ? Number(draft.monthlyIncome) : 0,
        }));
    } catch {
        return;
    }
};

export const clearOnboardingDraft = (storage) => {
    const store = getStorage(storage);
    if (!store) return;
    try {
        store.removeItem(ONBOARDING_DRAFT_KEY);
    } catch {
        return;
    }
};
