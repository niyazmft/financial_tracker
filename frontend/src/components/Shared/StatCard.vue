<template>
  <div class="rounded-2xl border border-border-base bg-card-bg p-4 shadow-soft md:p-5">
    <div class="flex items-start justify-between gap-3">
      <p class="text-[11px] font-semibold uppercase tracking-[0.08em] text-text-sub">
        {{ label }}
      </p>
      <span
        v-if="icon"
        class="flex h-8 w-8 items-center justify-center rounded-full bg-primary-subtle text-primary"
        aria-hidden="true"
      >
        <i :class="icon" />
      </span>
    </div>
    <div
      v-if="loading"
      class="mt-2.5 h-8 w-28 animate-pulse rounded-lg bg-hover-bg"
      role="status"
      :aria-label="`Loading ${label}`"
    />
    <p
      v-else
      class="mt-2 text-2xl font-semibold tracking-tight text-text-main tabular-nums md:text-[1.75rem]"
    >
      {{ value }}
    </p>
    <div
      v-if="!loading && (hint || delta)"
      class="mt-1.5 flex flex-wrap items-center gap-2 text-xs"
    >
      <span
        v-if="delta"
        class="font-medium"
        :class="deltaClass"
      >
        {{ delta }}
      </span>
      <span
        v-if="hint"
        class="text-text-mute"
      >
        {{ hint }}
      </span>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue';

const props = defineProps({
  label: { type: String, required: true },
  value: { type: [String, Number], default: '—' },
  hint: { type: String, default: '' },
  delta: { type: String, default: '' },
  deltaTone: { type: String, default: 'neutral' },
  icon: { type: String, default: '' },
  loading: { type: Boolean, default: false }
});

const deltaClass = computed(() => {
  if (props.deltaTone === 'positive') return 'text-success';
  if (props.deltaTone === 'negative') return 'text-danger';
  return 'text-text-sub';
});
</script>
