<template>
  <div class="min-h-screen">
    <a
      href="#main-content"
      class="skip-link"
    >Skip to content</a>
    <!-- Startup: auth (Firebase config + session) must resolve before the app renders -->
    <div
      v-if="!authStore.authReady"
      class="flex min-h-screen items-center justify-center"
    >
      <div class="flex flex-col items-center gap-3 text-text-sub">
        <i class="pi pi-spin pi-spinner text-3xl text-primary" />
        <span>Loading FinTrack…</span>
      </div>
    </div>

    <template v-else>
      <!-- The new Vue Navigation Component -->
      <Navigation v-if="!route.meta.hideNavbar" />

      <main
        id="main-content"
        class="min-h-[calc(100vh-4rem)]"
      >
        <!-- Router View for page components like Dashboard, Transactions, etc. -->
        <router-view />
      </main>

      <!-- PrimeVue Global Components -->
      <Toast />
      <ConfirmDialog />
      <DynamicDialog />

      <!-- Global Notification Modal (Legacy) -->
      <NotificationModal />
      <OnboardingWalkthrough v-if="authStore.user" />
      <FinanceAssistant v-if="authStore.user && !route.meta.hideNavbar" />
    </template>
  </div>
</template>

<script setup>
import { onMounted, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useAuthStore } from './stores/auth';
import { useSettingsStore } from './stores/settings';
import { useFinanceStore } from './stores/finance';
import Navigation from './components/Navigation.vue';
import NotificationModal from './components/NotificationModal.vue';
import OnboardingWalkthrough from './components/Onboarding/OnboardingWalkthrough.vue';
import FinanceAssistant from './components/Ai/FinanceAssistant.vue';
import Toast from 'primevue/toast';
import ConfirmDialog from 'primevue/confirmdialog';
import DynamicDialog from 'primevue/dynamicdialog';

const route = useRoute();
const authStore = useAuthStore();
const settingsStore = useSettingsStore();
const financeStore = useFinanceStore();

onMounted(async () => {
  settingsStore.initTheme();
  try {
    await authStore.init();
  } catch (error) {
    console.error('Startup failed:', error);
  }
});

// Load settings for the active account and reset them on logout so a new user
// never inherits the previous account's onboarding/settings state.
watch(
  () => authStore.user?.uid ?? null,
  async (uid) => {
    financeStore.$reset();
    if (uid) {
      await settingsStore.fetchSettings();
    } else {
      settingsStore.resetSettings();
    }
  },
  { immediate: true }
);
</script>

<style>
/* Global styles can go here */
</style>

<style scoped>
/* No specific layout styles needed here anymore, handled by Tailwind classes */
</style>
