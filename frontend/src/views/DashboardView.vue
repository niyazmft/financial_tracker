<template>
  <PageShell>
    <PageHeader
      eyebrow="Overview"
      title="Dashboard"
      subtitle="Your financial activity at a glance — forecast, history, and savings goals."
    />

    <div class="flex flex-col gap-4 md:gap-6">
      <AdvisoryInsight />
      <AnomalyAlerts />

      <Tabs v-model:value="activeTab">
        <TabList>
          <Tab value="forecast">
            <i class="pi pi-chart-line mr-2" />
            <span>Cash Flow Forecast</span>
          </Tab>
          <Tab value="history">
            <i class="pi pi-history mr-2" />
            <span>Cash Flow History</span>
          </Tab>
          <Tab value="savings">
            <i class="pi pi-save mr-2" />
            <span>Savings Goals</span>
          </Tab>
        </TabList>
        <TabPanels class="bg-transparent px-0 py-5">
          <TabPanel value="forecast">
            <ForecastPanel v-if="activeTab === 'forecast'" />
          </TabPanel>

          <TabPanel value="history">
            <HistoryPanel v-if="activeTab === 'history'" />
          </TabPanel>

          <TabPanel value="savings">
            <SavingsGoalsPanel v-if="activeTab === 'savings'" />
          </TabPanel>
        </TabPanels>
      </Tabs>
    </div>
  </PageShell>
</template>

<script setup>
import { ref } from 'vue';
import PageShell from '../components/Shared/PageShell.vue';
import PageHeader from '../components/Shared/PageHeader.vue';
import AnomalyAlerts from '../components/AnomalyAlerts/AnomalyAlerts.vue';
import AdvisoryInsight from '../components/Dashboard/AdvisoryInsight.vue';
import ForecastPanel from '../components/Dashboard/ForecastPanel.vue';
import HistoryPanel from '../components/Dashboard/HistoryPanel.vue';
import SavingsGoalsPanel from '../components/Dashboard/SavingsGoalsPanel.vue';

// PrimeVue components
import Tabs from 'primevue/tabs';
import TabList from 'primevue/tablist';
import Tab from 'primevue/tab';
import TabPanels from 'primevue/tabpanels';
import TabPanel from 'primevue/tabpanel';

const activeTab = ref('forecast');
</script>
