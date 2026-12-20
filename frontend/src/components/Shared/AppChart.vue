<template>
  <div class="w-full h-full relative">
    <canvas
      ref="canvasRef"
      role="img"
      :aria-label="ariaLabel"
    />
    <div
      v-if="loading"
      class="absolute inset-0 flex items-center justify-center bg-card-bg/80 backdrop-blur-sm z-10"
    >
      <ProgressSpinner style="width: 40px; height: 40px" />
    </div>
    <div
      v-else-if="!hasData"
      class="absolute inset-0 flex items-center justify-center rounded-xl border border-dashed border-border-base bg-hover-bg/30 px-4 text-center text-sm text-text-sub"
    >
      No data available for this period.
    </div>
  </div>
</template>

<script setup>
import { computed, ref, onMounted, onUnmounted, watch, nextTick } from 'vue';
import * as charts from '../../utils/charts';
import ProgressSpinner from 'primevue/progressspinner';

const props = defineProps({
  type: {
    type: String,
    required: true
  },
  data: {
    type: [Object, Array],
    default: () => ({})
  },
  options: {
    type: Object,
    default: () => ({})
  },
  loading: {
    type: Boolean,
    default: false
  },
  label: {
    type: String,
    default: ''
  }
});

const canvasRef = ref(null);
let chartId = `chart-${Math.random().toString(36).substr(2, 9)}`;

const ariaLabel = computed(() => props.label || `${props.type} chart`);
const hasData = computed(() => {
  if (Array.isArray(props.data)) return props.data.length > 0;
  if (!props.data || typeof props.data !== 'object') return false;
  return [props.data.monthlyData, props.data.dailyBalances, props.data.categoryData, props.data.data]
    .some((series) => Array.isArray(series) && series.length > 0);
});

const renderChart = () => {
  if (!canvasRef.value || !props.data) return;

  const functionName = `create${props.type}Chart`;
  const renderFn = charts[functionName];

  if (typeof renderFn === 'function') {
    renderFn(canvasRef.value, props.data, props.options.warningThreshold);
  } else {
    console.warn(`AppChart: Chart type "${props.type}" (function ${functionName}) not found in charts.js`);
  }
};

watch(() => props.data, () => {
  nextTick(renderChart);
}, { deep: true });

onMounted(() => {
  if (canvasRef.value) {
    canvasRef.value.id = chartId;
  }
  renderChart();
});

onUnmounted(() => {
  charts.destroyChart(chartId);
});
</script>
