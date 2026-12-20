<template>
  <AuthShell
    title="Welcome Back"
    subtitle="Log in to FinTrack to see your money at a glance."
  >
    <form
      class="flex flex-col gap-4"
      @submit.prevent="handleEmailSignIn"
    >
      <Message
        v-if="errorMessage"
        severity="error"
        class="mb-2"
      >
        {{ errorMessage }}
      </Message>
          
      <div class="flex flex-col gap-2">
        <label
          for="email"
          class="form-label"
        >Email Address</label>
        <InputText
          id="email"
          v-model="email"
          name="email"
          type="email"
          placeholder="you@example.com"
          autocomplete="email"
          :disabled="loading"
          required
          class="w-full"
        />
      </div>

      <div class="flex flex-col gap-2">
        <label
          for="password"
          class="form-label"
        >Password</label>
        <Password
          v-model="password"
          input-id="password"
          input-class="w-full"
          name="password"
          :feedback="false"
          toggle-mask
          placeholder="Enter your password"
          autocomplete="current-password"
          :disabled="loading"
          required
          class="w-full"
        />
      </div>

      <div class="flex justify-end">
        <router-link
          to="/forgot-password"
          class="text-primary text-sm font-medium hover:underline"
        >
          Forgot your password?
        </router-link>
      </div>

      <div class="flex flex-col gap-3 mt-4">
        <Button
          type="submit"
          label="Login"
          :loading="loading"
          class="w-full"
        />
        <Button
          type="button"
          label="Sign in with Google"
          icon="pi pi-google"
          severity="secondary"
          class="w-full"
          @click="handleGoogleSignIn"
        />
      </div>

      <p class="text-text-mute text-sm text-center mt-6">
        Don't have an account? 
        <button
          type="button"
          class="text-primary font-medium underline hover:opacity-80"
          @click="handleSignUp"
        >
          Sign Up
        </button>
      </p>

      <div class="mt-8 pt-4 border-t border-border-base flex justify-center gap-4 text-xs text-text-mute">
        <router-link
          to="/terms"
          class="hover:underline"
        >
          Terms of Service
        </router-link>
        <span>•</span>
        <router-link
          to="/privacy"
          class="hover:underline"
        >
          Privacy Policy
        </router-link>
      </div>
    </form>
  </AuthShell>
</template>

<script setup>
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '../stores/auth';
import { useAnalytics } from '../composables/useAnalytics';
import AuthShell from '../components/Auth/AuthShell.vue';
import InputText from 'primevue/inputtext';
import Password from 'primevue/password';
import Button from 'primevue/button';
import Message from 'primevue/message';

const router = useRouter();
const authStore = useAuthStore();
const { trackEvent } = useAnalytics();

const email = ref('');
const password = ref('');
const errorMessage = ref('');
const loading = ref(false);

const handleEmailSignIn = async () => {
  errorMessage.value = '';
  loading.value = true;
  try {
    await authStore.login(email.value, password.value);
    trackEvent('login', { method: 'email' });
    router.push('/dashboard');
  } catch (error) {
    errorMessage.value = error.message;
  } finally {
    loading.value = false;
  }
};

const handleSignUp = async () => {
  errorMessage.value = '';
  loading.value = true;
  try {
    await authStore.register(email.value, password.value);
    trackEvent('sign_up', { method: 'email' });
    router.push('/dashboard');
  } catch (error) {
    errorMessage.value = error.message;
  } finally {
    loading.value = false;
  }
};

const handleGoogleSignIn = async () => {
  errorMessage.value = '';
  try {
    await authStore.loginWithGoogle();
    trackEvent('login', { method: 'google' });
    router.push('/dashboard');
  } catch (error) {
    errorMessage.value = error.message;
  }
};
</script>

<style scoped>
:deep(.p-password input) {
    width: 100%;
}
</style>