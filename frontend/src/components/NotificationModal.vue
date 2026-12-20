<template>
  <div
    v-if="isVisible"
    id="notification-modal"
    class="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm dark:bg-black/70"
    role="dialog"
    aria-modal="true"
    aria-labelledby="notification-modal-title"
    @click.self="hide"
  >
    <div
      id="notification-modal-content"
      :class="['relative m-4 w-full max-w-lg transform overflow-hidden rounded-2xl border border-border-base bg-card-bg text-text-main shadow-[var(--shadow-overlay)] transition-all duration-150', isAnimating ? 'scale-95 opacity-0' : 'scale-100 opacity-100']"
    >
      <!-- Modal Header -->
      <div
        id="notification-modal-header"
        class="flex items-start justify-between gap-4 border-b border-border-base p-4 md:p-6"
      >
        <div class="flex items-center gap-3">
          <div :class="['flex h-10 w-10 items-center justify-center rounded-full', iconConfig.color]">
            <span
              v-if="type !== 'loading'"
              class="material-symbols-outlined text-2xl"
              aria-hidden="true"
            >{{ iconConfig.icon }}</span>
            <div
              v-else
              class="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent"
            />
          </div>
          <div>
            <h3
              id="notification-modal-title"
              class="text-lg font-semibold text-text-main"
            >
              {{ title }}
            </h3>
          </div>
        </div>
        <button
          type="button"
          class="inline-flex items-center rounded-lg p-1.5 text-text-sub hover:bg-hover-bg hover:text-text-main"
          aria-label="Close modal"
          @click="hide"
        >
          <span
            class="material-symbols-outlined"
            aria-hidden="true"
          >close</span>
        </button>
      </div>

      <!-- Modal Body -->
      <div class="max-h-[60vh] overflow-y-auto p-4 md:p-6">
        <div
          v-if="showWarningsList"
          id="notification-modal-warnings-list"
          class="space-y-3"
        >
          <div
            v-for="(warning, index) in warnings"
            :key="index"
            class="flex items-start gap-4 rounded-xl bg-hover-bg p-4"
          >
            <div>
              <p class="font-semibold text-text-main">
                {{ warning.message }}
              </p>
              <a
                v-if="warning.call_to_action_link"
                :href="warning.call_to_action_link"
                class="text-sm font-medium text-primary hover:underline"
              >Review Now</a>
            </div>
          </div>
        </div>
        <p
          v-else
          class="whitespace-pre-wrap text-sm font-normal leading-relaxed text-text-sub"
        >
          {{ message }}
        </p>
      </div>

      <!-- Modal Footer -->
      <div
        id="notification-modal-footer"
        class="flex flex-wrap items-center justify-end gap-2 border-t border-border-base p-4 md:p-6"
      >
        <template v-if="type === 'confirm' || type === 'loading'">
          <button
            :disabled="type === 'loading'"
            class="rounded-lg border border-border-base bg-card-bg px-4 py-2 text-sm font-medium text-text-main transition-colors hover:bg-hover-bg disabled:opacity-50"
            @click="handleCancel"
          >
            {{ cancelText }}
          </button>
          <button
            :disabled="type === 'loading'"
            class="flex items-center rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-hover disabled:opacity-50"
            @click="handleConfirm"
          >
            <div
              v-if="type === 'loading'"
              class="mr-2 h-5 w-5 animate-spin rounded-full border-2 border-on-primary border-t-transparent"
            />
            {{ type === 'loading' ? 'Processing...' : confirmText }}
          </button>
        </template>
        <button
          v-else
          class="rounded-lg bg-primary px-6 py-2 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-hover"
          @click="hide"
        >
          OK
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue';

const isVisible = ref(false);
const isAnimating = ref(false);
const type = ref('info');
const title = ref('');
const message = ref('');
const confirmText = ref('Confirm');
const cancelText = ref('Cancel');
const onConfirm = ref(null);
const onCancel = ref(null);
const warnings = ref([]);
const showWarningsList = ref(false);

const iconMap = {
  success: { icon: 'check_circle', color: 'bg-success-subtle text-success' },
  error: { icon: 'error', color: 'bg-danger-subtle text-danger' },
  warning: { icon: 'warning', color: 'bg-warning-subtle text-warning' },
  info: { icon: 'info', color: 'bg-info-subtle text-info' },
  confirm: { icon: 'help', color: 'bg-hover-bg text-text-sub' },
  loading: { icon: '', color: '' }
};

const iconConfig = computed(() => iconMap[type.value] || iconMap.info);

const show = (options) => {
  type.value = options.type || 'info';
  title.value = options.title || '';
  message.value = options.message || '';
  confirmText.value = options.confirmText || 'Confirm';
  cancelText.value = options.cancelText || 'Cancel';
  onConfirm.value = options.onConfirm || null;
  onCancel.value = options.onCancel || null;
  warnings.value = options.warnings || [];
  showWarningsList.value = !!(options.warnings && options.warnings.length > 0);

  isVisible.value = true;
  isAnimating.value = true;
  setTimeout(() => {
    isAnimating.value = false;
  }, 10);
};

const hide = () => {
  isAnimating.value = true;
  setTimeout(() => {
    isVisible.value = false;
    isAnimating.value = false;
  }, 150);
};

const handleConfirm = () => {
  if (typeof onConfirm.value === 'function') {
    onConfirm.value();
  }
};

const handleCancel = () => {
  if (typeof onCancel.value === 'function') {
    onCancel.value();
  }
  hide();
};

const showCashFlowWarnings = async () => {
  show({ type: 'loading', title: 'Cash Flow Warnings', message: 'Fetching warnings...' });
  try {
    const data = await window.App.api.fetchCashFlowWarnings();
    if (data && data.length > 0) {
      show({
        type: 'warning',
        title: 'Cash Flow Warnings',
        warnings: data
      });
    } else {
      show({
        type: 'info',
        title: 'Cash Flow Status',
        message: 'No cash flow warnings at the moment.'
      });
    }
  } catch {
    show({ type: 'error', title: 'Error', message: 'Could not fetch cash flow warnings.' });
  }
};

const handleKeydown = (event) => {
  if (event.key === 'Escape' && isVisible.value) {
    hide();
  }
};

// Expose methods globally for compatibility
onMounted(() => {
  window.addEventListener('keydown', handleKeydown);
  window.App = window.App || {};
  window.App.notificationModal = {
    show,
    hide,
    update: (options) => show(options),
    success: (title, message) => show({ type: 'success', title, message }),
    error: (title, message) => show({ type: 'error', title, message }),
    warning: (title, message) => show({ type: 'warning', title, message }),
    info: (title, message) => show({ type: 'info', title, message }),
    confirm: (options) => show({ type: 'confirm', ...options }),
    loading: (title, message) => show({ type: 'loading', title, message }),
    showCashFlowWarnings
  };
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeydown);
});
</script>
