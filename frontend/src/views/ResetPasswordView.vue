<template>
  <AuthShell
    title="Set New Password"
    :subtitle="email ? `Resetting password for ${email}` : 'Choose a new password for your account.'"
  >
    <!-- Loading State -->
    <div
      v-if="isVerifying"
      class="flex flex-col items-center justify-center p-8 gap-4"
    >
      <i class="pi pi-spinner pi-spin text-primary text-4xl" />
      <span class="text-text-sub">Verifying security link...</span>
    </div>

    <!-- Error State -->
    <div
      v-else-if="!isValidCode"
      class="flex flex-col items-center gap-4"
    >
      <Message
        severity="error"
        :closable="false"
        class="w-full"
      >
        <div class="flex flex-col gap-1">
          <span class="font-bold">Invalid Link</span>
          <span class="text-sm">{{ errorMessage }}</span>
        </div>
      </Message>
      <Button
        label="Request New Link"
        class="w-full"
        outlined
        @click="router.push('/forgot-password')"
      />
    </div>

    <!-- Success Form State -->
    <form
      v-else
      class="flex flex-col gap-4"
      @submit.prevent="handleResetPassword"
    >
      <Message
        v-if="message"
        :severity="messageType"
        class="mb-2"
      >
        {{ message }}
      </Message>
          
      <div class="flex flex-col gap-2">
        <label
          for="password"
          class="form-label"
        >New Password</label>
        <Password
          v-model="password"
          input-id="password"
          :feedback="true"
          toggle-mask
          class="w-full"
          input-class="w-full"
          autocomplete="new-password"
          required
        />
      </div>

      <div class="flex flex-col gap-2">
        <label
          for="confirmPassword"
          class="form-label"
        >Confirm Password</label>
        <Password
          v-model="confirmPassword"
          input-id="confirmPassword"
          :feedback="false"
          toggle-mask
          class="w-full"
          input-class="w-full"
          autocomplete="new-password"
          required
        />
      </div>

      <div class="flex flex-col gap-3 mt-4">
        <Button
          type="submit"
          label="Reset Password"
          :loading="isLoading"
          class="w-full"
        />
      </div>
    </form>
  </AuthShell>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuthStore } from '../stores/auth';
import AuthShell from '../components/Auth/AuthShell.vue';
import Button from 'primevue/button';
import Message from 'primevue/message';
import Password from 'primevue/password';

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();

const password = ref('');
const confirmPassword = ref('');
const message = ref('');
const messageType = ref('info');
const isLoading = ref(false);
const isVerifying = ref(true);
const isValidCode = ref(false);
const errorMessage = ref('');
const email = ref('');
const oobCode = route.query.oobCode;

onMounted(async () => {
    // 1. Ensure Auth Initialized
    if (!authStore.authReady) {
        try {
            await authStore.init();
        } catch (e) {
            console.error('Auth init error:', e);
        }
    }

    // 2. Check for Code
    if (!oobCode) {
        errorMessage.value = 'No reset code provided in URL.';
        isVerifying.value = false;
        isValidCode.value = false;
        return;
    }

    // 3. Verify Code
    try {
        email.value = await authStore.verifyResetCode(oobCode);
        isValidCode.value = true;
    } catch (error) {
        console.error('Verification failed:', error);
        isValidCode.value = false;
        // detailed error mapping
        if (error.code === 'auth/invalid-action-code') {
            errorMessage.value = 'This link has already been used or is malformed.';
        } else if (error.code === 'auth/expired-action-code') {
            errorMessage.value = 'This link has expired.';
        } else {
            errorMessage.value = error.message || 'Unknown verification error.';
        }
    } finally {
        isVerifying.value = false;
    }
});

const handleResetPassword = async () => {
    if (password.value !== confirmPassword.value) {
        message.value = 'Passwords do not match.';
        messageType.value = 'error';
        return;
    }

    if (password.value.length < 6) {
        message.value = 'Password must be at least 6 characters.';
        messageType.value = 'error';
        return;
    }

    isLoading.value = true;
    message.value = '';

    try {
        await authStore.confirmReset(oobCode, password.value);
        message.value = 'Password reset successfully! Redirecting to login...';
        messageType.value = 'success';
        
        setTimeout(() => {
            router.push('/login');
        }, 3000);
    } catch (error) {
        console.error('Reset failed:', error);
        message.value = error.message || 'Failed to reset password.';
        messageType.value = 'error';
        isLoading.value = false;
    }
};
</script>
