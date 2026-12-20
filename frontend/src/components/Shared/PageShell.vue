<template>
  <div
    class="mx-auto w-full px-4 pb-10 pt-6 md:px-8 md:pb-14 md:pt-8"
    :class="maxWidthClass"
  >
    <slot />
  </div>
</template>

<script setup>
import { computed } from 'vue';

const props = defineProps({
  width: {
    type: String,
    default: 'wide'
  }
});

const maxWidthClass = computed(() => (
  props.width === 'narrow' ? 'max-w-5xl' : 'max-w-7xl'
));
</script>
