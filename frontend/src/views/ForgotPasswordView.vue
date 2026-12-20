<template>
  <AuthShell
    title="Reset Password"
    subtitle="Enter your email to receive instructions on how to reset your password."
  >
    <form
      class="flex flex-col gap-4"
      @submit.prevent="handleForgotPassword"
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
          required
          class="w-full"
        />
      </div>

      <div class="flex flex-col gap-3 mt-4">
        <Button
          type="submit"
          label="Send Reset Link"
          :loading="isLoading"
          class="w-full"
        />
      </div>

      <p class="text-text-mute text-sm text-center mt-6">
        Remember your password? 
        <router-link
          to="/login"
          class="text-primary font-medium underline hover:opacity-80"
        >
          Back to Login
        </router-link>
      </p>
    </form>
  </AuthShell>
</template>

<script setup>
import { ref } from 'vue';
import { useApi } from '../services/apiInstance';
import AuthShell from '../components/Auth/AuthShell.vue';
import InputText from 'primevue/inputtext';
import Button from 'primevue/button';
import Message from 'primevue/message';

const api = useApi();
const email = ref('');
const message = ref('');
const messageType = ref('info'); // 'success', 'error', 'info'
const isLoading = ref(false);

const handleForgotPassword = async () => {
  if (!email.value) {
    message.value = 'Please enter your email address.';
    messageType.value = 'error';
    return;
  }
  
  isLoading.value = true;
  message.value = '';
  
  try {
    await api.requestPasswordReset(email.value);
    message.value = `If an account exists for ${email.value}, an email has been sent. Please check your inbox and spam folder.`;
    messageType.value = 'success';
  } catch (error) {
    message.value = error.message || 'Failed to send reset link.';
    messageType.value = 'error';
  } finally {
    isLoading.value = false;
  }
};
</script>