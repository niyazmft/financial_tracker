<template>
  <header class="mb-6 flex flex-col gap-4 md:mb-8 md:flex-row md:items-end md:justify-between">
    <div class="min-w-0">
      <p
        v-if="eyebrow"
        class="mb-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-primary"
      >
        {{ eyebrow }}
      </p>
      <h1 class="text-2xl font-semibold tracking-tight text-text-main md:text-[2rem] md:leading-tight">
        {{ title }}
      </h1>
      <p
        v-if="subtitle"
        class="mt-1.5 max-w-2xl text-sm leading-relaxed text-text-sub md:text-[0.95rem]"
      >
        {{ subtitle }}
      </p>
    </div>
    <div
      v-if="$slots.actions"
      class="flex flex-wrap items-center gap-2 sm:gap-3"
    >
      <slot name="actions" />
    </div>
  </header>
</template>

<script setup>
defineProps({
  title: {
    type: String,
    required: true
  },
  subtitle: {
    type: String,
    default: ''
  },
  eyebrow: {
    type: String,
    default: ''
  }
});
</script>
