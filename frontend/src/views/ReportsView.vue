<template>
  <div class="mx-auto w-full max-w-7xl px-4 pb-10 pt-6 md:px-8 md:pb-14 md:pt-8">
    <PageHeader
      eyebrow="Insights"
      title="Reports"
      subtitle="A plain-language look at your earnings and spending over time."
    >
      <template #actions>
        <Button
          icon="pi pi-refresh"
          aria-label="Refresh data"
          severity="secondary"
          outlined
          :loading="loading"
          @click="loadAll"
        />
        <Button
          label="Export CSV"
          icon="pi pi-download"
          severity="secondary"
          outlined
          @click="exportCsv"
        />
        <Button
          label="Print"
          icon="pi pi-print"
          severity="secondary"
          outlined
          @click="printReport"
        />
      </template>
    </PageHeader>

    <div
      v-if="error"
      class="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-base bg-danger-subtle px-4 py-3 text-sm text-danger"
      role="alert"
    >
      <span>{{ error }}</span>
      <Button
        label="Retry"
        icon="pi pi-refresh"
        size="small"
        severity="secondary"
        outlined
        @click="loadAll"
      />
    </div>

    <!-- Earnings summary -->
    <div class="mb-6 grid grid-cols-1 gap-4 md:mb-8 md:grid-cols-3 md:gap-6">
      <StatCard
        :label="salary.lastMonthName || 'Last month earnings'"
        :value="formatCurrency(salary.lastMonthEarnings)"
        icon="pi pi-arrow-up"
        delta-tone="positive"
        :loading="loading"
      />
      <StatCard
        :label="salary.previousMonthName || 'Previous month earnings'"
        :value="formatCurrency(salary.previousMonthEarnings)"
        icon="pi pi-calendar"
        :loading="loading"
      />
      <StatCard
        label="Month-over-month"
        :value="formatPercentage(salary.percentageChange)"
        icon="pi pi-chart-line"
        :delta="formatPercentage(salary.percentageChange)"
        :delta-tone="salary.percentageChange >= 0 ? 'positive' : 'negative'"
        :loading="loading"
      />
    </div>

    <div class="grid grid-cols-1 gap-4 lg:grid-cols-2 md:gap-6">
      <!-- Monthly spending trend -->
      <Card>
        <template #title>
          Monthly Spending
        </template>
        <template #subtitle>
          Last 12 months
        </template>
        <template #content>
          <div class="mb-4 flex items-baseline gap-2">
            <p class="text-3xl font-bold">
              {{ formatCurrency(spending?.statistics?.totalSpending) }}
            </p>
            <Tag
              v-if="spending?.statistics?.monthOverMonthChange !== undefined"
              :value="formatPercentage(spending?.statistics?.monthOverMonthChange)"
              :severity="spending?.statistics?.monthOverMonthChange >= 0 ? 'danger' : 'success'"
            />
          </div>
          <div class="h-64 relative">
            <AppChart
              type="SpendingLine"
              :data="spending"
              :loading="loading"
              label="Monthly spending trend"
            />
          </div>
        </template>
      </Card>

      <!-- Category breakdown -->
      <Card>
        <template #title>
          Spending by Category
        </template>
        <template #subtitle>
          Where your money goes
        </template>
        <template #content>
          <div class="mb-4">
            <p class="text-3xl font-bold">
              {{ formatCurrency(categories?.statistics?.totalSpending) }}
            </p>
          </div>
          <div class="h-64 relative">
            <AppChart
              type="SpendingBar"
              :data="categories"
              :loading="loading"
              label="Spending by category"
            />
          </div>
        </template>
      </Card>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '../stores/auth';
import { useApi } from '../services/apiInstance';
import { useFinance } from '../composables/useFinance';
import * as utils from '../utils/utils';
import AppChart from '../components/Shared/AppChart.vue';
import PageHeader from '../components/Shared/PageHeader.vue';
import StatCard from '../components/Shared/StatCard.vue';

// PrimeVue components
import Card from 'primevue/card';
import Button from 'primevue/button';
import Tag from 'primevue/tag';

const router = useRouter();
const authStore = useAuthStore();
const api = useApi();
const { formatCurrency } = useFinance();
const formatPercentage = utils.formatPercentage;

const loading = ref(false);
const error = ref('');
const salary = reactive({
    lastMonthEarnings: 0,
    previousMonthEarnings: 0,
    percentageChange: 0,
    lastMonthName: '',
    previousMonthName: ''
});
const spending = ref(null);
const categories = ref(null);

const loadAll = async () => {
    loading.value = true;
    error.value = '';
    try {
        const now = new Date();
        const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        const end = new Date(now.getFullYear(), now.getMonth(), 0);
        const startStr = utils.formatDateForInput(start);
        const endStr = utils.formatDateForInput(end);

        const [salaryData, spendingData, categoryData] = await Promise.all([
            api.fetchSalaryData(),
            api.fetchMonthlySpendingData(startStr, endStr),
            api.fetchCategorySpendingData(startStr, endStr)
        ]);

        Object.assign(salary, salaryData);
        spending.value = spendingData;
        categories.value = categoryData;
    } catch (err) {
        console.error('Error loading reports:', err);
        error.value = 'Could not load reports. Please try again.';
    } finally {
        loading.value = false;
    }
};

onMounted(() => {
    if (!authStore.user) {
        router.push('/login');
        return;
    }
    loadAll();
});

const csvCell = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`;

const exportCsv = () => {
    const rows = [
        ['Metric', 'Value'],
        ['Generated', new Date().toISOString().slice(0, 10)],
        [salary.lastMonthName || 'Last month earnings', salary.lastMonthEarnings],
        [salary.previousMonthName || 'Previous month earnings', salary.previousMonthEarnings],
        ['Month-over-month change (%)', salary.percentageChange],
        ['Total spending', spending.value?.statistics?.totalSpending ?? ''],
    ];

    const monthly = spending.value?.monthlyData || spending.value?.data || [];
    for (const entry of monthly) {
        const label = entry.month || entry.name || entry.label;
        const value = entry.total ?? entry.amount ?? entry.spending;
        if (label !== undefined) rows.push([`Spending ${label}`, value ?? '']);
    }

    const categoryRows = categories.value?.categories || categories.value?.categoryData || categories.value?.data || [];
    for (const entry of categoryRows) {
        const label = entry.category || entry.category_name || entry.name || entry.label;
        const value = entry.total ?? entry.amount ?? entry.spending;
        if (label !== undefined) rows.push([`Category ${label}`, value ?? '']);
    }

    const csv = rows.map(row => row.map(csvCell).join(',')).join('\n');
    utils.downloadFile(csv, `fintrack-report-${new Date().toISOString().slice(0, 10)}.csv`);
};

const printReport = () => {
    window.print();
};
</script>
