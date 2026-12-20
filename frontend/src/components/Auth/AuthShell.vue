<template>
  <div class="relative flex min-h-screen items-center justify-center overflow-hidden bg-app-bg px-4 py-10">
    <div
      class="pointer-events-none absolute -top-40 left-1/2 h-[28rem] w-[44rem] -translate-x-1/2 rounded-full bg-primary-subtle/70 blur-3xl"
      aria-hidden="true"
    />
    <div class="relative w-full max-w-md">
      <div class="mb-6 flex flex-col items-center gap-2 text-center">
        <router-link
          to="/dashboard"
          class="flex items-center gap-2.5"
          aria-label="FinTrack dashboard"
        >
          <span class="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary text-on-primary shadow-soft">
            <i
              class="pi pi-chart-line text-lg"
              aria-hidden="true"
            />
          </span>
          <span class="text-xl font-bold tracking-tight text-text-main">FinTrack</span>
        </router-link>
        <h1 class="mt-2 text-2xl font-semibold tracking-tight text-text-main">
          {{ title }}
        </h1>
        <p
          v-if="subtitle"
          class="max-w-sm text-sm leading-relaxed text-text-sub"
        >
          {{ subtitle }}
        </p>
      </div>

      <div class="rounded-2xl border border-border-base bg-card-bg p-6 shadow-[var(--shadow-card)] md:p-8">
        <slot />
      </div>

      <slot name="footer" />
    </div>
  </div>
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
  }
});
</script>
