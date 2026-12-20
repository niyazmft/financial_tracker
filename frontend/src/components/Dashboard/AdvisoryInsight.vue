<template>
  <div class="mb-6">
    <!-- Empty data: teach, don't reassure -->
    <Message
      v-if="hasData === false"
      severity="info"
      icon="pi pi-info-circle"
      :closable="false"
    >
      <div class="flex flex-col gap-2">
        <p class="font-bold">
          Welcome! Your money story starts with your data.
        </p>
        <p>
          Add your first transactions (or upload a bank CSV) to unlock your cash-flow forecast, risk warnings, and personal insights.
          Head to the <span class="font-semibold">Transactions</span> page to get started.
        </p>
        <div class="flex flex-wrap gap-2 mt-1">
          <router-link :to="{ path: '/transactions', query: { import: '1' } }">
            <Button
              label="Add transactions"
              icon="pi pi-plus"
              size="small"
            />
          </router-link>
          <Button
            label="Try sample data"
            icon="pi pi-sparkles"
            size="small"
            outlined
            :loading="seeding"
            @click="loadSampleData"
          />
        </div>
        <p
          v-if="seedError"
          class="text-xs text-danger"
        >
          {{ seedError }}
        </p>
      </div>
    </Message>

    <!-- Loading -->
    <Message
      v-else-if="isLoading"
      severity="secondary"
      :closable="false"
    >
      <div class="flex items-center gap-2">
        <i class="pi pi-spin pi-spinner" />
        <span>Reading your financial health…</span>
      </div>
    </Message>

    <!-- Failure: say so and offer a retry instead of hiding the widget -->
    <Message
      v-else-if="loadError"
      severity="warn"
      icon="pi pi-exclamation-triangle"
      :closable="false"
    >
      <div class="flex flex-wrap items-center gap-2">
        <span>Couldn't load your insight right now.</span>
        <Button
          label="Retry"
          size="small"
          text
          @click="loadAdvisory"
        />
      </div>
    </Message>

    <!-- Data present: one unified insight card, with freshness note integrated when data is stale -->
    <template v-else>
      <Card
        v-if="advisoryStatement"
        class="advisory-card"
      >
        <template #header>
          <div class="advisory-header">
            <div class="flex items-center gap-3">
              <span
                class="advisory-icon"
                aria-hidden="true"
              >
                <i class="pi pi-comment" />
              </span>
              <div>
                <h3 class="text-base font-semibold tracking-tight text-text-main">
                  Money at a glance
                </h3>
                <p class="mt-0.5 text-xs text-text-sub">
                  Your financial outlook for the next 30 days
                </p>
              </div>
            </div>
            <span
              v-if="isStale"
              class="advisory-stale-pill"
            >
              <i
                class="pi pi-clock"
                aria-hidden="true"
              />
              {{ staleDays }} day{{ staleDays === 1 ? '' : 's' }} old
            </span>
          </div>
        </template>
        <template #content>
          <p class="text-sm leading-relaxed text-text-main md:text-[0.95rem]">
            {{ advisoryStatement }}
          </p>
          <div
            v-if="isStale"
            class="advisory-stale-note"
            role="status"
          >
            <i
              class="pi pi-exclamation-triangle"
              aria-hidden="true"
            />
            <span>Your latest recorded transaction is {{ staleDays }} day{{ staleDays === 1 ? '' : 's' }} old. Insights are most useful with fresh data.</span>
          </div>
        </template>
      </Card>
    </template>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue';
import { useApi } from '../../services/apiInstance';
import Message from 'primevue/message';
import Card from 'primevue/card';
import Button from 'primevue/button';

const api = useApi();

const isLoading = ref(true);
const hasData = ref(null);
const staleDays = ref(null);
const advisoryStatement = ref('');
const loadError = ref(false);
const seeding = ref(false);
const seedError = ref('');
const isStale = computed(() => staleDays.value !== null && staleDays.value > 3);

const loadAdvisory = async () => {
  isLoading.value = true;
  loadError.value = false;
  try {
    const response = await api.fetchAdvisory();
    if (response.success) {
      advisoryStatement.value = response.advisoryStatement || '';
      staleDays.value = response.dataFreshness?.staleDays ?? null;
      // No history when the latest recorded date is absent
      hasData.value = Boolean(response.dataFreshness?.latestRecordDate);
    }
  } catch (error) {
    console.error('Error fetching advisory:', error);
    loadError.value = true;
    hasData.value = null;
    advisoryStatement.value = '';
  } finally {
    isLoading.value = false;
  }
};

const loadSampleData = async () => {
  seeding.value = true;
  seedError.value = '';
  try {
    await api.seedDemoData();
    window.location.reload();
  } catch (error) {
    seedError.value = error.message || 'Could not add sample data.';
  } finally {
    seeding.value = false;
  }
};

loadAdvisory();
</script>

<style scoped>
.advisory-card :deep(.p-card-header) {
  padding: 0;
  border-bottom: 1px solid var(--border-base);
}

.advisory-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 1rem 1.25rem;
}

.advisory-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2.25rem;
  height: 2.25rem;
  border-radius: 9999px;
  background: var(--primary-subtle);
  color: var(--primary);
  font-size: 0.95rem;
}

.advisory-stale-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.25rem 0.625rem;
  border-radius: 9999px;
  background: var(--warning-subtle);
  color: var(--warning);
  font-size: 0.75rem;
  font-weight: 600;
  white-space: nowrap;
}

.advisory-stale-note {
  display: flex;
  align-items: flex-start;
  gap: 0.5rem;
  margin-top: 0.875rem;
  padding: 0.625rem 0.75rem;
  border-radius: 0.75rem;
  background: var(--warning-subtle);
  color: var(--warning);
  font-size: 0.8125rem;
  line-height: 1.45;
}
</style>
