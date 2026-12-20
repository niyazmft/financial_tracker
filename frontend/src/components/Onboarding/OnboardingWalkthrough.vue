<template>
  <Dialog
    v-model:visible="visible"
    modal
    header="Welcome to FinTrack!"
    :style="{ width: 'min(50rem, calc(100vw - 2rem))', maxHeight: '90dvh' }"
    :breakpoints="{ '960px': '80vw', '641px': '94vw' }"
    :closable="false"
    :close-on-escape="false"
    :dismissable-mask="false"
    :draggable="false"
  >
    <div
      class="stepper"
      role="list"
      aria-label="Onboarding progress"
    >
      <div
        v-for="(step, index) in steps"
        :key="index"
        class="step"
        role="listitem"
        :aria-current="currentStep === index ? 'step' : undefined"
        :class="{ 'active': currentStep === index, 'completed': currentStep > index }"
      >
        <div class="step-icon">
          <i
            v-if="currentStep > index"
            class="pi pi-check text-xs"
            aria-hidden="true"
          />
          <span v-else>{{ index + 1 }}</span>
        </div>
        <div class="step-label">
          {{ step.title }}
        </div>
      </div>
    </div>
    <p class="sr-only">
      Step {{ currentStep + 1 }} of {{ steps.length }}: {{ steps[currentStep].title }}
    </p>

    <div class="step-content mt-6">
      <!-- Step 1: why FinTrack -->
      <div v-if="currentStep === 0">
        <h2 class="mb-4 text-lg font-semibold tracking-tight">
          Understand your money, not just track it
        </h2>
        <p class="mb-3">
          FinTrack turns your transactions into plain-language answers, so you can:
        </p>
        <ul class="list-disc list-inside space-y-1">
          <li>See cash-flow warnings before they surprise you</li>
          <li>Spot unusual spending compared to your own history</li>
          <li>Plan budgets, subscriptions, and savings goals</li>
          <li>Read a plain-English outlook of your financial health</li>
        </ul>
      </div>

      <!-- Step 2: preferences -->
      <div
        v-else-if="currentStep === 1"
        class="flex flex-col gap-5"
      >
        <h2 class="text-lg font-semibold tracking-tight">
          Set up your preferences
        </h2>
        <p class="text-sm text-text-sub">
          These settings control how amounts are shown and how your forecast is calculated. You can change them any time in Settings.
        </p>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div class="flex flex-col gap-2">
            <label
              for="onboarding-currency"
              class="form-label"
            >Currency</label>
            <Select
              id="onboarding-currency"
              v-model="currency"
              :options="currencyOptions"
              option-label="label"
              option-value="code"
              class="w-full"
            />
          </div>
          <div class="flex flex-col gap-2">
            <label
              for="onboarding-income"
              class="form-label"
            >Monthly income estimate</label>
            <InputNumber
              id="onboarding-income"
              v-model="monthlyIncome"
              mode="currency"
              :currency="currency"
              locale="en-US"
              :min="0"
              class="w-full"
            />
          </div>
        </div>
        <p class="text-xs text-text-mute">
          Optional — we can also estimate this automatically from your transactions later.
        </p>
      </div>

      <!-- Step 3: starter categories -->
      <div
        v-else-if="currentStep === 2"
        class="flex flex-col gap-4"
      >
        <h2 class="text-lg font-semibold tracking-tight">
          Your starter categories
        </h2>
        <p class="text-sm text-text-sub">
          We'll create these categories for your account so you can add transactions, import a CSV and set budgets right away.
        </p>
        <div class="flex flex-wrap gap-2">
          <Tag
            v-for="category in starterCategories"
            :key="category.name"
            :value="category.name"
            :severity="category.type === 'earning' ? 'success' : 'secondary'"
          />
        </div>
        <p class="text-xs text-text-mute">
          You can rename, merge or add more in Settings → Manage Categories.
        </p>
      </div>

      <!-- Step 4: get started -->
      <div
        v-else
        class="flex flex-col gap-3"
      >
        <h2 class="text-lg font-semibold tracking-tight">
          Ready to go
        </h2>
        <p class="text-sm text-text-sub">
          Bring in your first data — or take a quick look around with sample data first. You can always import later.
        </p>
        <ul class="list-disc list-inside text-sm text-text-sub space-y-1">
          <li><span class="font-semibold">Import a CSV</span> — any bank CSV works; we help map the columns.</li>
          <li><span class="font-semibold">Try sample data</span> — adds a few demo transactions you can remove later.</li>
          <li><span class="font-semibold">Skip for now</span> — explore the app and add data when you're ready.</li>
        </ul>
      </div>
    </div>

    <template #footer>
      <div class="flex flex-wrap items-center justify-between gap-2 w-full">
        <Button
          v-if="currentStep > 0"
          label="Back"
          text
          :disabled="applying || seeding"
          @click="prevStep"
        />
        <div v-else />

        <div class="flex flex-wrap items-center gap-2">
          <template v-if="currentStep < steps.length - 1">
            <Button
              label="Next"
              icon="pi pi-arrow-right"
              icon-pos="right"
              @click="nextStep"
            />
          </template>
          <template v-else>
            <Button
              label="Skip for now"
              text
              severity="secondary"
              :disabled="applying || seeding"
              @click="skipOnboarding"
            />
            <Button
              label="Try sample data"
              icon="pi pi-sparkles"
              severity="secondary"
              outlined
              :loading="seeding"
              :disabled="applying"
              @click="trySampleData"
            />
            <Button
              label="Import a CSV"
              icon="pi pi-upload"
              :loading="applying && !seeding"
              :disabled="seeding"
              @click="goToImport"
            />
          </template>
        </div>
      </div>
    </template>
  </Dialog>
</template>

<script setup>
import { ref, computed, watch } from 'vue';
import { useRouter } from 'vue-router';
import Dialog from 'primevue/dialog';
import Button from 'primevue/button';
import Select from 'primevue/select';
import InputNumber from 'primevue/inputnumber';
import Tag from 'primevue/tag';
import { useToast } from 'primevue/usetoast';
import { useSettingsStore } from '../../stores/settings';
import { useAuthStore } from '../../stores/auth';
import { useApi } from '../../services/apiInstance';
import { DEFAULT_CATEGORY_PREVIEW } from './starterCategories';
import { readOnboardingDraft, saveOnboardingDraft, clearOnboardingDraft } from '../../utils/onboardingDraft';

const settingsStore = useSettingsStore();
const authStore = useAuthStore();
const router = useRouter();
const api = useApi();
const toast = useToast();

const visible = computed({
  get: () => settingsStore.loaded && !settingsStore.hasCompletedOnboarding,
  set: (value) => {
    if (!value) {
      clearOnboardingDraft();
      settingsStore.completeOnboarding();
    }
  }
});

const steps = [
  { title: 'Why FinTrack' },
  { title: 'Preferences' },
  { title: 'Categories' },
  { title: 'Get Started' }
];
const currentStep = ref(0);

const starterCategories = DEFAULT_CATEGORY_PREVIEW;
const currencyOptions = [
  { code: 'TRY', label: 'TRY (₺) - Turkish Lira' },
  { code: 'USD', label: 'USD ($) - US Dollar' },
  { code: 'EUR', label: 'EUR (€) - Euro' },
  { code: 'GBP', label: 'GBP (£) - British Pound' }
];

const currency = ref(settingsStore.currency || 'TRY');
const monthlyIncome = ref(settingsStore.userSettings?.monthly_income_estimate || 0);
const applying = ref(false);
const seeding = ref(false);

const persistDraft = () => {
  if (!visible.value || !authStore.user?.uid) return;
  saveOnboardingDraft({
    uid: authStore.user.uid,
    step: currentStep.value,
    currency: currency.value,
    monthlyIncome: Number(monthlyIncome.value) || 0,
  });
};

// Restore a saved draft (e.g. after a page refresh) or reset and sync saved
// preferences every time the wizard opens (first run or Run setup again).
watch(
  () => visible.value,
  (isOpen) => {
    if (!isOpen) return;
    const draft = readOnboardingDraft(authStore.user?.uid);
    if (draft) {
      currentStep.value = Math.min(Math.max(Number(draft.step) || 0, 0), steps.length - 1);
      currency.value = draft.currency || settingsStore.currency || 'TRY';
      monthlyIncome.value = Number(draft.monthlyIncome) || 0;
    } else {
      currentStep.value = 0;
      currency.value = settingsStore.currency || 'TRY';
      monthlyIncome.value = settingsStore.userSettings?.monthly_income_estimate || 0;
      persistDraft();
    }
    applying.value = false;
    seeding.value = false;
  },
  { immediate: true }
);

watch([currentStep, currency, monthlyIncome], persistDraft);

const nextStep = () => {
  if (currentStep.value < steps.length - 1) {
    currentStep.value += 1;
  }
};

const prevStep = () => {
  if (currentStep.value > 0) {
    currentStep.value -= 1;
  }
};

const savePreferences = async () => {
  applying.value = true;
  try {
    await settingsStore.updateSettings({
      currency: currency.value || 'TRY',
      monthly_income_estimate: Number(monthlyIncome.value) || 0,
    });
    return true;
  } catch (error) {
    toast.add({ severity: 'warn', summary: 'Could not save preferences', detail: error.message, life: 3500 });
    return false;
  } finally {
    applying.value = false;
  }
};

const finish = async () => {
  clearOnboardingDraft();
  await settingsStore.completeOnboarding();
};

const skipOnboarding = async () => {
  if (!(await savePreferences())) return;
  await finish();
};

const goToImport = async () => {
  if (!(await savePreferences())) return;
  await finish();
  router.push({ path: '/transactions', query: { import: '1' } });
};

const trySampleData = async () => {
  if (!(await savePreferences())) return;
  seeding.value = true;
  try {
    await api.seedDemoData();
    await finish();
    window.location.assign('/dashboard');
  } catch (error) {
    toast.add({ severity: 'error', summary: 'Could not add sample data', detail: error.message, life: 4000 });
    seeding.value = false;
  }
};
</script>

<style scoped>
.stepper {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 0.5rem;
  padding: 0 0.5rem;
  border-bottom: 1px solid var(--border-base);
  padding-bottom: 1rem;
}
.step {
  flex: 1 1 0;
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  color: var(--text-muted);
  transition: color 0.3s;
}
.step-icon {
  width: 2rem;
  height: 2rem;
  border-radius: 50%;
  border: 2px solid var(--text-muted);
  display: flex;
  justify-content: center;
  align-items: center;
  font-weight: bold;
  transition: background-color 0.3s, border-color 0.3s;
}
.step-label {
  margin-top: 0.5rem;
  font-size: 0.75rem;
  line-height: 1.2;
  overflow-wrap: anywhere;
}
.step-content {
  max-height: min(58dvh, 28rem);
  overflow-y: auto;
  padding-right: 0.25rem;
}
@media (min-width: 641px) {
  .stepper {
    gap: 0;
    padding: 0 2rem;
    padding-bottom: 1rem;
  }
  .step-label {
    font-size: 0.875rem;
  }
}
.step.active .step-icon {
  border-color: var(--primary);
  background-color: var(--primary);
  color: var(--on-primary);
}
.step.active .step-label {
  color: var(--primary);
}
.step.completed .step-icon {
  border-color: var(--success);
  background-color: var(--success);
  color: var(--bg-card);
}
.step.completed .step-label {
  color: var(--success);
}
</style>
