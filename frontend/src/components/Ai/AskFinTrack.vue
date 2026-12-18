<template>
  <div class="ask-fintrack fixed bottom-6 right-6 z-40">
    <Button
      label="Ask FinTrack"
      icon="pi pi-sparkles"
      rounded
      severity="primary"
      aria-label="Ask FinTrack"
      @click="openDialog"
    />

    <Dialog
      v-model:visible="visible"
      header="Ask FinTrack"
      modal
      :style="{ width: '32rem' }"
      :breakpoints="{ '641px': '95vw' }"
    >
      <div class="flex flex-col gap-3">
        <!-- Consent before the first cloud-AI request -->
        <div
          v-if="!consentGiven"
          class="flex flex-col gap-3"
        >
          <Message
            severity="info"
            :closable="false"
          >
            FinTrack can send a short summary of your recent transactions to an AI provider to answer your questions.
            Account numbers, reference codes and emails are removed before sending. You can turn this off any time.
          </Message>
          <div class="flex justify-end gap-2">
            <Button
              label="Not now"
              text
              severity="secondary"
              @click="visible = false"
            />
            <Button
              label="Allow AI answers"
              icon="pi pi-check"
              @click="giveConsent"
            />
          </div>
        </div>

        <template v-else>
          <div
            v-if="messages.length === 0"
            class="text-sm text-text-sub"
          >
            Ask about your money — for example:<br>
            “How much did I spend on food last month?”<br>
            “Can I afford 5,000 next week?”
          </div>

          <div class="flex flex-col gap-2 max-h-80 overflow-y-auto pr-1">
            <div
              v-for="(message, index) in messages"
              :key="index"
              class="p-2 rounded-lg text-sm whitespace-pre-wrap"
              :class="message.role === 'user' ? 'bg-primary text-white self-end max-w-[85%]' : 'bg-hover-bg text-text-main self-start max-w-[95%]'"
            >
              {{ message.content }}
            </div>
            <div
              v-if="loading"
              class="text-sm text-text-mute self-start"
            >
              <i class="pi pi-spin pi-spinner mr-2" />Thinking…
            </div>
          </div>

          <div
            v-if="errorMessage"
            class="text-sm text-danger"
          >
            {{ errorMessage }}
          </div>

          <div class="flex gap-2">
            <InputText
              v-model="question"
              class="flex-grow"
              placeholder="Ask about your spending…"
              :disabled="loading"
              @keyup.enter="sendQuestion"
            />
            <Button
              icon="pi pi-send"
              aria-label="Send question"
              :loading="loading"
              :disabled="!question.trim()"
              @click="sendQuestion"
            />
          </div>
        </template>
      </div>
    </Dialog>
  </div>
</template>

<script setup>
import { ref } from 'vue';
import { useApi } from '../../services/apiInstance';
import Button from 'primevue/button';
import Dialog from 'primevue/dialog';
import Message from 'primevue/message';
import InputText from 'primevue/inputtext';

const CONSENT_KEY = 'fintrackAiConsent';
const api = useApi();

const visible = ref(false);
const consentGiven = ref(localStorage.getItem(CONSENT_KEY) === 'true');
const question = ref('');
const messages = ref([]);
const loading = ref(false);
const errorMessage = ref('');

const openDialog = () => {
  errorMessage.value = '';
  visible.value = true;
};

const giveConsent = () => {
  consentGiven.value = true;
  localStorage.setItem(CONSENT_KEY, 'true');
};

const sendQuestion = async () => {
  const text = question.value.trim();
  if (!text || loading.value) return;

  errorMessage.value = '';
  messages.value.push({ role: 'user', content: text });
  question.value = '';
  loading.value = true;

  try {
    const response = await api.aiAsk(text);
    messages.value.push({ role: 'assistant', content: response.answer || 'No answer returned.' });
  } catch (error) {
    const message = error.message || '';
    if (message.includes('not configured') || message.includes('503')) {
      errorMessage.value = "AI isn't configured on this server yet. Ask an admin to set AI_API_KEY.";
    } else {
      errorMessage.value = message || 'Could not get an answer right now.';
    }
  } finally {
    loading.value = false;
  }
};
</script>
