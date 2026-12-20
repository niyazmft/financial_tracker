<template>
  <div class="mx-auto w-full max-w-5xl px-4 pb-10 pt-6 md:px-8 md:pb-14 md:pt-8">
    <PageHeader
      eyebrow="Account"
      title="Settings"
      subtitle="Manage your account, preferences, integrations, and setup."
    />

    <div class="flex flex-col gap-6">
      <!-- Modular Components -->
      <ProfileSettings v-model="userForm" />
      
      <Card>
        <template #title>
          Category Management
        </template>
        <template #subtitle>
          Organize how you track your income and expenses
        </template>
        <template #content>
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p class="text-sm">
                Manage, rename, or merge your transaction categories.
              </p>
            </div>
            <Button
              label="Manage Categories"
              icon="pi pi-tags"
              outlined
              @click="showCategoryManager = true"
            />
          </div>
          <CategoryManagerDialog v-model="showCategoryManager" />
        </template>
      </Card>

      <TaggingRulesManager />

      <!-- Preferences (Kept inline as it's small) -->
      <Card>
        <template #title>
          Preferences
        </template>
        <template #content>
          <div class="flex flex-col gap-6">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h4 class="text-sm font-bold">
                  Anomaly Detection
                </h4>
                <p class="text-sm text-text-sub">
                  Get notified about unusual spending activity
                </p>
              </div>
              <ToggleButton
                v-model="anomalyDetection.enabled"
                on-icon="pi pi-check"
                off-icon="pi pi-times"
                class="w-20"
              />
            </div>
                
            <div
              v-if="anomalyDetection.enabled"
              class="flex flex-col gap-2"
            >
              <label class="form-label">
                Alert Level: {{ alertLevel }}
                <i
                  v-tooltip="'How easily we flag unusual spending. Higher = more alerts (catches small changes). Lower = fewer alerts (only big changes).'"
                  class="pi pi-question-circle text-xs ml-1 cursor-help"
                />
              </label>
              <Slider
                v-model="alertLevel"
                :min="2"
                :max="10"
                :step="0.5"
                class="w-full mt-2"
              />
              <p class="text-xs text-text-mute">
                Higher values mean more alerts — you'll catch smaller changes. Lower values mean fewer, bigger alerts.
              </p>
            </div>

            <Divider />

            <div class="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h4 class="text-sm font-bold">
                  Theme
                </h4>
                <p class="text-sm text-text-sub">
                  Choose your preferred appearance
                </p>
              </div>
              <Select
                v-model="selectedTheme"
                :options="themeOptions"
                option-label="label"
                option-value="value"
                class="w-36"
                @change="handleThemeChange"
              />
            </div>
          </div>
        </template>
      </Card>

      <SecuritySettings />

      <TelegramSettings />

      <Card>
        <template #title>
          Setup
        </template>
        <template #content>
          <div class="flex flex-wrap items-center justify-between gap-3">
            <p class="text-sm text-text-sub">
              Re-run the welcome walkthrough to update your currency, income estimate and starter categories.
            </p>
            <div class="flex flex-wrap items-center gap-2">
              <Button
                label="Remove sample data"
                icon="pi pi-trash"
                text
                severity="secondary"
                :loading="clearingDemo"
                @click="clearDemoData"
              />
              <Button
                label="Run setup again"
                icon="pi pi-replay"
                outlined
                :loading="restarting"
                @click="restartOnboarding"
              />
            </div>
          </div>
        </template>
      </Card>

      <!-- Global Save Button -->
      <div class="flex justify-end pt-2 pb-2">
        <Button
          label="Save All Changes"
          icon="pi pi-save"
          size="large"
          :loading="saving"
          @click="saveAllSettings"
        />
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted, computed } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '../stores/auth';
import { useSettingsStore } from '../stores/settings';
import { useApi } from '../services/apiInstance';
import { useAnalytics } from '../composables/useAnalytics';
import { useToast } from 'primevue/usetoast';

// Modular Components
import ProfileSettings from '../components/Settings/ProfileSettings.vue';
import TaggingRulesManager from '../components/Settings/TaggingRulesManager.vue';
import SecuritySettings from '../components/Settings/SecuritySettings.vue';
import TelegramSettings from '../components/Settings/TelegramSettings.vue';
import CategoryManagerDialog from '../components/Shared/CategoryManagerDialog.vue';
import PageHeader from '../components/Shared/PageHeader.vue';

// PrimeVue components
import Card from 'primevue/card';
import Button from 'primevue/button';
import ToggleButton from 'primevue/togglebutton';
import Slider from 'primevue/slider';
import Select from 'primevue/select';
import Divider from 'primevue/divider';

const router = useRouter();
const authStore = useAuthStore();
const settingsStore = useSettingsStore();
const api = useApi();
const { trackEvent } = useAnalytics();
const toast = useToast();

const saving = ref(false);
const restarting = ref(false);
const clearingDemo = ref(false);
const showCategoryManager = ref(false);

const userForm = reactive({
  name: '',
  email: '',
  currency: 'TRY',
  timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  monthly_income_estimate: 0
});

const anomalyDetection = reactive({
  enabled: false,
  sensitivity: 3
});

// Display the slider so higher = more alerts (intuitive), while the stored
// sensitivity stays 2-10 where lower = more sensitive. Invert around 12.
const alertLevel = computed({
  get: () => 12 - anomalyDetection.sensitivity,
  set: (value) => { anomalyDetection.sensitivity = 12 - value; }
});

const selectedTheme = ref('system');

const themeOptions = [
    { label: 'Light', value: 'light' },
    { label: 'Dark', value: 'dark' },
    { label: 'System', value: 'system' }
];

onMounted(async () => {
    if (!authStore.user) {
        await authStore.init();
    }
    
    if (!authStore.user) {
        router.push('/login');
        return;
    }

    // Populate user form
    userForm.name = authStore.user.displayName || '';
    userForm.email = authStore.user.email || '';

    // Load settings from store
    await settingsStore.fetchSettings();
    const settings = settingsStore.userSettings;
    if (settings) {
        userForm.currency = settings.currency || 'TRY';
        userForm.timezone = settings.time_zone || userForm.timezone;
        userForm.monthly_income_estimate = settings.monthly_income_estimate || 0;
        anomalyDetection.enabled = settings.anomaly_detection_enabled || false;
        anomalyDetection.sensitivity = settings.anomaly_detection_sensitivity || 3;
    }

    selectedTheme.value = settingsStore.theme;
});

const handleThemeChange = () => {
    settingsStore.setTheme(selectedTheme.value);
    trackEvent('change_theme', { theme: selectedTheme.value });
};

const clearDemoData = async () => {
    clearingDemo.value = true;
    try {
        const response = await api.clearDemoData();
        toast.add({ severity: 'success', summary: 'Sample data removed', detail: response.message, life: 3000 });
    } catch (error) {
        toast.add({ severity: 'error', summary: 'Error', detail: error.message || 'Could not remove sample data', life: 3000 });
    } finally {
        clearingDemo.value = false;
    }
};

const restartOnboarding = async () => {
    restarting.value = true;
    try {
        await settingsStore.updateSettings({ onboarding_completed: false });
        settingsStore.hasCompletedOnboarding = false;
        router.push('/dashboard');
        toast.add({ severity: 'success', summary: 'Setup restarted', detail: 'Follow the walkthrough to update your preferences.', life: 3000 });
    } catch {
        toast.add({ severity: 'error', summary: 'Error', detail: 'Could not restart setup', life: 3000 });
    } finally {
        restarting.value = false;
    }
};

const saveAllSettings = async () => {
    saving.value = true;
    try {
        // Update profile
        if (userForm.name !== authStore.user.displayName) {
            await authStore.updateProfile({ displayName: userForm.name });
        }
        
        // Update backend settings
        await settingsStore.updateSettings({
            currency: userForm.currency,
            time_zone: userForm.timezone,
            anomaly_detection_enabled: anomalyDetection.enabled,
            anomaly_detection_sensitivity: anomalyDetection.sensitivity
        });
        
        toast.add({ severity: 'success', summary: 'Success', detail: 'All settings saved', life: 3000 });
    } catch {
        toast.add({ severity: 'error', summary: 'Error', detail: 'Failed to save settings', life: 3000 });
    } finally {
        saving.value = false;
    }
};
</script>