<template>
  <div class="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border-base bg-card-bg/60 px-6 py-10 text-center">
    <span
      v-if="icon"
      class="flex h-12 w-12 items-center justify-center rounded-full bg-primary-subtle text-primary"
      aria-hidden="true"
    >
      <i :class="icon" />
    </span>
    <div>
      <p class="text-base font-semibold text-text-main">
        {{ title }}
      </p>
      <p
        v-if="description"
        class="mx-auto mt-1 max-w-md text-sm leading-relaxed text-text-sub"
      >
        {{ description }}
      </p>
    </div>
    <slot />
  </div>
</template>

<script setup>
defineProps({
  title: { type: String, required: true },
  description: { type: String, default: '' },
  icon: { type: String, default: 'pi pi-inbox' }
});
</script>
