<template>
  <div
    v-if="anomalies.length > 0 || loadError"
    class="mb-6"
  >
    <Message
      v-if="loadError"
      severity="warn"
      icon="pi pi-exclamation-triangle"
      :closable="false"
    >
      <div class="flex flex-wrap items-center gap-2">
        <span>Couldn't load spending alerts.</span>
        <Button
          label="Retry"
          size="small"
          text
          @click="loadAnomalies"
        />
      </div>
    </Message>

    <Message
      v-if="anomalies.length > 0"
      severity="warn"
      icon="pi pi-exclamation-triangle"
    >
      <div class="flex flex-col gap-2">
        <p class="font-bold">
          Unusual spending activity detected:
        </p>
        <ul class="list-disc pl-5 space-y-2">
          <li
            v-for="anomaly in anomalies"
            :key="anomaly.id"
          >
            <span class="font-semibold">{{ anomaly.description }}</span> on {{ anomaly.date }} for {{ formatCurrency(anomaly.amount) }} in category '{{ anomaly.categoryName }}'.
            <p class="text-xs opacity-80">
              {{ anomaly.reason }}
            </p>
            <div class="flex flex-wrap gap-2 mt-2">
              <Button
                label="Review this category"
                icon="pi pi-search"
                size="small"
                outlined
                @click="goToCategory(anomaly.categoryName)"
              />
              <Button
                label="Set a budget"
                icon="pi pi-wallet"
                size="small"
                text
                @click="goToBudgets"
              />
            </div>
          </li>
        </ul>
      </div>
    </Message>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { useFinance } from '@/composables/useFinance';
import { useApi } from '@/services/apiInstance';
import Message from 'primevue/message';
import Button from 'primevue/button';

const api = useApi();
const router = useRouter();
const anomalies = ref([]);
const loadError = ref(false);
const { formatCurrency } = useFinance();

const goToCategory = (categoryName) => {
  router.push({ path: '/transactions', query: { category: categoryName } });
};

const goToBudgets = () => {
  router.push('/budget_manager');
};

const loadAnomalies = async () => {
  loadError.value = false;
  try {
    // Dashboard's advisory already includes the anomaly list; reuse it to avoid a second full scan.
    const response = await api.fetchAdvisory();
    if (response.success) {
      anomalies.value = response.anomalies || [];
    }
  } catch (error) {
    console.error('Error fetching anomalies:', error);
    loadError.value = true;
  }
};

onMounted(loadAnomalies);
</script>
