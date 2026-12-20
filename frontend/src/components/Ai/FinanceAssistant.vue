<template>
  <div class="ask-assistant">
    <Transition name="ask-launcher">
      <button
        v-if="!open"
        ref="launcherRef"
        type="button"
        class="ask-launcher"
        aria-label="Open Finance Assistant"
        aria-haspopup="dialog"
        @click="openChat"
      >
        <span
          class="ask-launcher-orb"
          aria-hidden="true"
        >
          <i class="pi pi-sparkles" />
        </span>
        <span class="ask-launcher-label">{{ ASSISTANT_NAME }}</span>
      </button>
    </Transition>

    <Transition name="ask-panel">
      <section
        v-if="open"
        class="ask-panel"
        role="dialog"
        aria-modal="false"
        aria-labelledby="assistant-title"
      >
        <header class="ask-header">
          <div class="ask-header-main">
            <span
              class="ask-header-avatar"
              aria-hidden="true"
            >
              <i class="pi pi-sparkles" />
            </span>
            <div class="ask-header-text">
              <h2
                id="assistant-title"
                class="ask-title"
              >
                {{ ASSISTANT_NAME }}
              </h2>
              <p class="ask-subtitle">
                Your money, in plain language
              </p>
            </div>
          </div>
          <button
            type="button"
            class="ask-icon-btn"
            aria-label="Close Finance Assistant"
            @click="closeChat"
          >
            <i class="pi pi-times" />
          </button>
        </header>

        <div
          ref="messagesRef"
          class="ask-body"
        >
          <!-- Consent before the first cloud-AI request -->
          <div
            v-if="!consentGiven"
            class="ask-consent"
          >
            <span
              class="ask-consent-icon"
              aria-hidden="true"
            >
              <i class="pi pi-shield" />
            </span>
            <h3 class="ask-consent-title">
              Before we start
            </h3>
            <p class="ask-consent-text">
              {{ ASSISTANT_NAME }} can send a short summary of your recent transactions to an AI provider to answer your questions.
              Account numbers, reference codes and emails are removed before sending. You can stop using it at any time.
            </p>
            <div class="ask-consent-actions">
              <button
                type="button"
                class="ask-btn ask-btn-ghost"
                @click="closeChat"
              >
                Not now
              </button>
              <button
                type="button"
                class="ask-btn ask-btn-primary"
                @click="giveConsent"
              >
                <i
                  class="pi pi-check"
                  aria-hidden="true"
                />
                Allow AI answers
              </button>
            </div>
          </div>

          <template v-else>
            <div
              v-if="messages.length === 0 && !loading && !errorMessage"
              class="ask-empty"
            >
              <span
                class="ask-empty-icon"
                aria-hidden="true"
              >
                <i class="pi pi-comments" />
              </span>
              <p class="ask-empty-title">
                Ask about your money
              </p>
              <p class="ask-empty-text">
                Try one of these:
              </p>
              <div class="ask-suggestions">
                <button
                  v-for="suggestion in suggestions"
                  :key="suggestion"
                  type="button"
                  class="ask-suggestion"
                  @click="askSuggestion(suggestion)"
                >
                  {{ suggestion }}
                </button>
              </div>
            </div>

            <div
              v-else
              class="ask-messages"
              aria-live="polite"
            >
              <div
                v-for="(message, index) in messages"
                :key="index"
                class="ask-message-row"
                :class="message.role === 'user' ? 'is-user' : 'is-assistant'"
              >
                <span
                  v-if="message.role === 'assistant'"
                  class="ask-msg-avatar"
                  aria-hidden="true"
                >
                  <i class="pi pi-sparkles" />
                </span>
                <div
                  class="ask-message"
                  :class="message.role === 'user' ? 'ask-message-user' : 'ask-message-assistant'"
                >
                  {{ message.content }}
                </div>
              </div>
              <div
                v-if="loading"
                class="ask-message-row is-assistant"
              >
                <span
                  class="ask-msg-avatar"
                  aria-hidden="true"
                >
                  <i class="pi pi-sparkles" />
                </span>
                <div
                  class="ask-message ask-message-assistant ask-typing"
                  role="status"
                  :aria-label="ASSISTANT_NAME + ' is thinking'"
                >
                  <span class="ask-typing-dot" />
                  <span class="ask-typing-dot" />
                  <span class="ask-typing-dot" />
                </div>
              </div>
            </div>

            <div
              v-if="errorMessage"
              class="ask-error"
              role="alert"
            >
              <i
                class="pi pi-exclamation-circle"
                aria-hidden="true"
              />
              <span>{{ errorMessage }}</span>
            </div>
          </template>
        </div>

        <footer
          v-if="consentGiven"
          class="ask-footer"
        >
          <div class="ask-composer">
            <input
              ref="inputRef"
              v-model="question"
              type="text"
              class="ask-input"
              placeholder="Ask about your spending…"
              aria-label="Ask a question about your spending"
              autocomplete="off"
              :disabled="loading"
              @keydown.enter.prevent="sendQuestion"
            >
            <button
              type="button"
              class="ask-send-btn"
              aria-label="Send question"
              :disabled="loading || !question.trim()"
              @click="sendQuestion"
            >
              <i
                :class="loading ? 'pi pi-spin pi-spinner' : 'pi pi-send'"
                aria-hidden="true"
              />
            </button>
          </div>
          <p class="ask-disclaimer">
            Answers are based on your recent transaction data and may be approximate.
          </p>
        </footer>
      </section>
    </Transition>
  </div>
</template>

<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import { useApi } from '../../services/apiInstance';

const CONSENT_KEY = 'fintrackAiConsent';
const ASSISTANT_NAME = 'Finance Assistant';
const suggestions = [
  'How much did I spend on food last month?',
  'Can I afford 5,000 next week?',
  'Where is most of my money going?',
  'How are my budgets doing?'
];
const api = useApi();

const open = ref(false);
const consentGiven = ref(localStorage.getItem(CONSENT_KEY) === 'true');
const question = ref('');
const messages = ref([]);
const loading = ref(false);
const errorMessage = ref('');
const launcherRef = ref(null);
const inputRef = ref(null);
const messagesRef = ref(null);

const scrollToBottom = async () => {
  await nextTick();
  if (messagesRef.value) {
    messagesRef.value.scrollTop = messagesRef.value.scrollHeight;
  }
};

const focusInput = async () => {
  await nextTick();
  inputRef.value?.focus();
};

const openChat = async () => {
  errorMessage.value = '';
  open.value = true;
  await scrollToBottom();
  if (consentGiven.value) {
    await focusInput();
  }
};

const closeChat = async () => {
  open.value = false;
  await nextTick();
  launcherRef.value?.focus();
};

const giveConsent = async () => {
  consentGiven.value = true;
  localStorage.setItem(CONSENT_KEY, 'true');
  await scrollToBottom();
  await focusInput();
};

const askSuggestion = async (suggestion) => {
  question.value = suggestion;
  await sendQuestion();
};

const sendQuestion = async () => {
  const text = question.value.trim();
  if (!text || loading.value) return;

  errorMessage.value = '';
  messages.value.push({ role: 'user', content: text });
  question.value = '';
  loading.value = true;
  await scrollToBottom();

  try {
    const response = await api.aiAsk(text);
    messages.value.push({ role: 'assistant', content: response?.answer || 'No answer returned.' });
  } catch (error) {
    const message = error?.message || '';
    if (message.includes('not configured') || message.includes('503')) {
      errorMessage.value = "AI isn't configured on this server yet. Ask an admin to set AI_API_KEY.";
    } else {
      errorMessage.value = message || 'Could not get an answer right now.';
    }
  } finally {
    loading.value = false;
    await scrollToBottom();
    await focusInput();
  }
};

const handleEscape = (event) => {
  if (event.key === 'Escape' && open.value) {
    closeChat();
  }
};

onMounted(() => window.addEventListener('keydown', handleEscape));
onBeforeUnmount(() => window.removeEventListener('keydown', handleEscape));
</script>

<style scoped>
.ask-assistant {
  font-family: inherit;
}

/* Floating launcher bubble */
.ask-launcher {
  position: fixed;
  right: 1.5rem;
  bottom: 1.5rem;
  z-index: 40;
  display: inline-flex;
  align-items: center;
  gap: 0.625rem;
  padding: 0.375rem 1rem 0.375rem 0.375rem;
  border: 0;
  border-radius: 9999px;
  background: var(--primary);
  color: var(--on-primary);
  box-shadow: 0 10px 28px color-mix(in srgb, var(--primary) 28%, transparent), 0 4px 12px rgb(0 0 0 / 0.14);
  cursor: pointer;
  transition: transform 0.18s ease, box-shadow 0.18s ease, background-color 0.18s ease;
}

.ask-launcher:hover {
  transform: translateY(-2px);
  box-shadow: 0 14px 32px color-mix(in srgb, var(--primary) 34%, transparent), 0 6px 16px rgb(0 0 0 / 0.16);
}

.ask-launcher:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 3px;
}

.ask-launcher-orb {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 2.5rem;
  height: 2.5rem;
  border-radius: 9999px;
  background: rgb(255 255 255 / 0.18);
  font-size: 1.1rem;
}

.ask-launcher-label {
  font-size: 0.9rem;
  font-weight: 600;
  letter-spacing: -0.01em;
  white-space: nowrap;
}

/* Anchored chat panel (not a modal popup) */
.ask-panel {
  position: fixed;
  right: 1.5rem;
  bottom: 1.5rem;
  z-index: 40;
  display: flex;
  flex-direction: column;
  width: min(24rem, calc(100vw - 2rem));
  height: min(34rem, calc(100dvh - 2rem));
  max-height: calc(100dvh - 2rem);
  overflow: hidden;
  border: 1px solid var(--border-base);
  border-radius: var(--radius-overlay);
  background: var(--bg-card);
  color: var(--text-main);
  box-shadow: var(--shadow-overlay);
}

.ask-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.875rem 1rem;
  border-bottom: 1px solid var(--border-base);
  background: var(--bg-card);
}

.ask-header-main {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  min-width: 0;
}

.ask-header-avatar {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  width: 2.25rem;
  height: 2.25rem;
  border-radius: 9999px;
  background: var(--bg-hover);
  color: var(--color-primary);
  font-size: 1rem;
}

.ask-header-text {
  min-width: 0;
}

.ask-title {
  margin: 0;
  font-size: 0.95rem;
  font-weight: 700;
  line-height: 1.2;
}

.ask-subtitle {
  margin: 0.125rem 0 0;
  font-size: 0.8125rem;
  line-height: 1.3;
  color: var(--text-sub);
}

.ask-icon-btn {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  width: 2rem;
  height: 2rem;
  border: 0;
  border-radius: 9999px;
  background: transparent;
  color: var(--text-sub);
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.ask-icon-btn:hover {
  background: var(--bg-hover);
  color: var(--text-main);
}

.ask-icon-btn:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.ask-body {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 0.75rem;
  min-height: 0;
  overflow-y: auto;
  padding: 1rem;
  background: var(--bg-app);
}

/* Consent gate */
.ask-consent {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.5rem;
  margin: auto 0;
}

.ask-consent-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 2.5rem;
  height: 2.5rem;
  border-radius: 9999px;
  background: var(--bg-hover);
  color: var(--color-primary);
  font-size: 1.1rem;
}

.ask-consent-title {
  margin: 0.25rem 0 0;
  font-size: 0.95rem;
  font-weight: 700;
}

.ask-consent-text {
  margin: 0;
  font-size: 0.875rem;
  line-height: 1.5;
  color: var(--text-sub);
}

.ask-consent-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 0.5rem;
  width: 100%;
  margin-top: 0.5rem;
}

/* Empty state + suggestions */
.ask-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.375rem;
  margin: auto 0;
  text-align: center;
}

.ask-empty-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 2.75rem;
  height: 2.75rem;
  margin-bottom: 0.25rem;
  border-radius: 9999px;
  background: var(--bg-hover);
  color: var(--color-primary);
  font-size: 1.2rem;
}

.ask-empty-title {
  margin: 0;
  font-size: 0.95rem;
  font-weight: 700;
}

.ask-empty-text {
  margin: 0 0 0.5rem;
  font-size: 0.8125rem;
  color: var(--text-sub);
}

.ask-suggestions {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  width: 100%;
}

.ask-suggestion {
  width: 100%;
  padding: 0.625rem 0.875rem;
  border: 1px solid var(--border-base);
  border-radius: 0.75rem;
  background: var(--bg-card);
  color: var(--text-main);
  font-size: 0.875rem;
  line-height: 1.35;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.15s ease, background-color 0.15s ease, transform 0.15s ease;
}

.ask-suggestion:hover {
  border-color: var(--color-primary);
  background: var(--bg-hover);
  transform: translateY(-1px);
}

.ask-suggestion:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

/* Conversation */
.ask-messages {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.ask-message-row {
  display: flex;
  align-items: flex-end;
  gap: 0.5rem;
}

.ask-message-row.is-user {
  justify-content: flex-end;
}

.ask-msg-avatar {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  width: 1.5rem;
  height: 1.5rem;
  border-radius: 9999px;
  background: var(--bg-hover);
  color: var(--color-primary);
  font-size: 0.7rem;
}

.ask-message {
  max-width: 85%;
  padding: 0.65rem 0.85rem;
  border-radius: 1rem;
  font-size: 0.9375rem;
  line-height: 1.55;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.ask-message-user {
  border-bottom-right-radius: 0.25rem;
  background: var(--primary);
  color: var(--on-primary);
}

.ask-message-assistant {
  border-bottom-left-radius: 0.25rem;
  background: var(--bg-hover);
  color: var(--text-main);
}

.ask-typing {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.7rem 0.85rem;
}

.ask-typing-dot {
  width: 0.35rem;
  height: 0.35rem;
  border-radius: 9999px;
  background: var(--text-sub);
  animation: ask-bounce 1.2s infinite ease-in-out;
}

.ask-typing-dot:nth-child(2) {
  animation-delay: 0.15s;
}

.ask-typing-dot:nth-child(3) {
  animation-delay: 0.3s;
}

@keyframes ask-bounce {
  0%,
  60%,
  100% {
    opacity: 0.45;
    transform: translateY(0);
  }

  30% {
    opacity: 1;
    transform: translateY(-3px);
  }
}

.ask-error {
  display: flex;
  align-items: flex-start;
  gap: 0.5rem;
  padding: 0.6rem 0.75rem;
  border-radius: 0.75rem;
  background: var(--danger-subtle);
  color: var(--danger);
  font-size: 0.875rem;
  line-height: 1.4;
}

/* Composer */
.ask-footer {
  padding: 0.75rem 0.875rem;
  border-top: 1px solid var(--border-base);
  background: var(--bg-card);
}

.ask-composer {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.ask-input {
  flex: 1;
  min-width: 0;
  height: 2.5rem;
  padding: 0 0.875rem;
  border: 1px solid var(--border-input);
  border-radius: 9999px;
  background: var(--bg-input);
  color: var(--text-main);
  font-size: 0.875rem;
  outline: none;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.ask-input::placeholder {
  color: var(--text-mute);
}

.ask-input:focus {
  border-color: var(--primary);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--focus-ring) 25%, transparent);
}

.ask-input:disabled {
  cursor: not-allowed;
  opacity: 0.6;
}

.ask-send-btn {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  width: 2.5rem;
  height: 2.5rem;
  border: 0;
  border-radius: 9999px;
  background: var(--primary);
  color: var(--on-primary);
  cursor: pointer;
  transition: transform 0.15s ease, opacity 0.15s ease, box-shadow 0.15s ease;
}

.ask-send-btn:not(:disabled):hover {
  transform: translateY(-1px);
  box-shadow: 0 6px 16px color-mix(in srgb, var(--primary) 30%, transparent);
}

.ask-send-btn:disabled {
  cursor: not-allowed;
  opacity: 0.45;
}

.ask-send-btn:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 3px;
}

.ask-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  padding: 0.6rem 1rem;
  border: 0;
  border-radius: 9999px;
  font-size: 0.8125rem;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.15s ease, transform 0.15s ease;
}

.ask-btn:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.ask-btn-primary {
  background: var(--primary);
  color: var(--on-primary);
}

.ask-btn-primary:hover {
  transform: translateY(-1px);
}

.ask-btn-ghost {
  background: transparent;
  color: var(--text-sub);
}

.ask-btn-ghost:hover {
  background: var(--bg-hover);
  color: var(--text-main);
}

.ask-disclaimer {
  margin: 0.5rem 0 0;
  font-size: 0.75rem;
  line-height: 1.35;
  text-align: center;
  color: var(--text-sub);
}

/* Transitions */
.ask-launcher-enter-active,
.ask-launcher-leave-active {
  transition: opacity 0.18s ease, transform 0.18s ease;
}

.ask-launcher-enter-from,
.ask-launcher-leave-to {
  opacity: 0;
  transform: translateY(8px) scale(0.94);
}

.ask-panel-enter-active,
.ask-panel-leave-active {
  transform-origin: bottom right;
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.ask-panel-enter-from,
.ask-panel-leave-to {
  opacity: 0;
  transform: translateY(10px) scale(0.97);
}

/* Mobile: compact circular bubble + edge-to-edge sheet-ish panel */
@media (max-width: 640px) {
  .ask-launcher {
    right: calc(1rem + env(safe-area-inset-right));
    bottom: calc(1rem + env(safe-area-inset-bottom));
    padding: 0.25rem;
  }

  .ask-launcher-label {
    display: none;
  }

  .ask-launcher-orb {
    width: 3rem;
    height: 3rem;
    font-size: 1.2rem;
  }

  .ask-panel {
    right: 0.75rem;
    bottom: calc(0.75rem + env(safe-area-inset-bottom));
    left: 0.75rem;
    width: auto;
    height: min(80dvh, 40rem);
    max-height: calc(100dvh - 1.5rem);
  }

  .ask-panel-enter-active,
  .ask-panel-leave-active {
    transform-origin: bottom center;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ask-launcher,
  .ask-suggestion,
  .ask-btn,
  .ask-send-btn,
  .ask-launcher-enter-active,
  .ask-launcher-leave-active,
  .ask-panel-enter-active,
  .ask-panel-leave-active,
  .ask-typing-dot {
    animation: none;
    transition: none;
  }
}
</style>
