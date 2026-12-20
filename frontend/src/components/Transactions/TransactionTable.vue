<template>
  <DataTable 
    v-model:filters="filters" 
    :value="transactions" 
    :loading="loading" 
    paginator
    :rows="10"
    :rows-per-page-options="[10, 20, 50, 100]"
    sort-field="date"
    :sort-order="-1"
    removable-sort 
    filter-display="menu"
    :global-filter-fields="['description', 'bank', 'category']"
    class="p-datatable-sm"
  >
    <template #header>
      <div class="flex justify-end items-center gap-4">
        <IconField icon-position="left">
          <InputIcon class="pi pi-search" />
          <InputText
            id="transaction-search"
            v-model="filters['global'].value"
            placeholder="Search..."
            name="transaction-search"
          />
        </IconField>
      </div>
    </template>

    <template #empty>
      <div class="py-8 flex flex-col items-center gap-3">
        <p class="text-text-sub">
          No transactions found. Add your first one to start building your financial picture.
        </p>
        <Button
          label="Add transactions"
          icon="pi pi-upload"
          size="small"
          @click="$emit('import')"
        />
      </div>
    </template>
    <template #loading>
      Loading transactions data. Please wait.
    </template>

    <Column
      field="date"
      header="Date"
      sortable
      style="min-width: 10rem"
    >
      <template #body="{ data }">
        {{ formatDate(data.date) }}
      </template>
      <template #filter="{ filterModel }">
        <DatePicker
          v-model="filterModel.value"
          date-format="yy-mm-dd"
          placeholder="yyyy-mm-dd"
        />
      </template>
    </Column>

    <Column
      field="bank"
      header="Bank"
      sortable
      filter
      style="min-width: 10rem"
      :show-filter-match-modes="false"
    >
      <template #body="{ data }">
        <Tag
          :value="data.bank"
          :style="getBankBadgeStyle(data.bank)"
        />
      </template>
      <template #filter="{ filterModel }">
        <Select
          v-model="filterModel.value"
          :options="uniqueBanks"
          placeholder="Select Bank"
          show-clear
          class="p-column-filter"
        />
      </template>
    </Column>

    <Column
      field="category"
      header="Category"
      sortable
      filter
      style="min-width: 10rem"
      :show-filter-match-modes="false"
    >
      <template #body="{ data }">
        <span class="capitalize">{{ data.category }}</span>
      </template>
      <template #filter="{ filterModel }">
        <Select
          v-model="filterModel.value"
          :options="categories"
          option-label="category_name"
          option-value="category_name"
          placeholder="Select Category"
          show-clear
          class="p-column-filter"
        />
      </template>
    </Column>

    <Column
      field="amount"
      header="Amount"
      sortable
      filter
      style="min-width: 8rem"
    >
      <template #body="{ data }">
        <span :class="['font-bold', data.amount >= 0 ? 'text-success' : 'text-danger']">
          {{ formatCurrency(data.amount) }}
        </span>
      </template>
      <template #filter="{ filterModel }">
        <InputNumber
          v-model="filterModel.value"
          mode="currency"
          :currency="currency"
          :locale="currencyLocale"
          placeholder="Amount"
          class="p-column-filter"
        />
      </template>
    </Column>

    <Column
      field="description"
      header="Description"
      style="min-width: 15rem"
    >
      <template #body="{ data }">
        <span
          v-tooltip="data.description"
          class="text-text-sub truncate block max-w-xs"
        >{{ data.description || '-' }}</span>
      </template>
    </Column>

    <Column
      header="Actions"
      :exportable="false"
      style="min-width: 8rem"
    >
      <template #body="slotProps">
        <div class="flex gap-2">
          <Button
            icon="pi pi-pencil"
            :aria-label="'Edit ' + slotProps.data.description + ' transaction'"
            text
            class="text-text-sub hover:text-primary transition-colors"
            @click="$emit('edit', slotProps.data)"
          />
          <Button
            icon="pi pi-trash"
            :aria-label="'Delete ' + slotProps.data.description + ' transaction'"
            text
            class="text-text-sub hover:text-danger transition-colors"
            @click="$emit('delete', slotProps.data)"
          />
        </div>
      </template>
    </Column>
  </DataTable>
</template>

<script setup>
import { computed } from 'vue';
import { useFinance } from '../../composables/useFinance';
import { useSettingsStore } from '../../stores/settings';
import * as utils from '../../utils/utils';

// Components are auto-imported by PrimeVue resolver usually, 
// but we assume environment is set up.

const props = defineProps({
    transactions: {
        type: Array,
        required: true
    },
    loading: {
        type: Boolean,
        default: false
    },
    categories: {
        type: Array,
        default: () => []
    },
    uniqueBanks: {
        type: Array,
        default: () => []
    },
    filters: {
        type: Object,
        required: true
    }
});

const emit = defineEmits(['update:filters', 'edit', 'delete', 'import']);

const settingsStore = useSettingsStore();
const { formatCurrency } = useFinance();

const currency = computed(() => settingsStore.currency);
const currencyLocale = computed(() => utils.getCurrencyLocale(currency.value));

const filters = computed({
    get: () => props.filters,
    set: (value) => emit('update:filters', value)
});

const formatDate = (date) => {
    if (!date) return '-';
    return new Date(date).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
};

const getBankColor = (bank) => {
    const bankMap = {
        'Akbank': '--bank-akbank',
        'Garanti': '--bank-garanti',
        'Isbank': '--bank-isbank',
        'Denizbank': '--bank-denizbank',
        'Vakifbank': '--bank-vakifbank',
        'Ziraat': '--bank-ziraat',
        'YapıKredi': '--bank-yapikredi',
        'QNB': '--bank-qnb'
    };
    
    const variableName = bankMap[bank];
    if (variableName) {
        return utils.getCssVariableValue(variableName);
    }
    return utils.getCssVariableValue('--color-text-mute');
};

const getBankBadgeStyle = (bank) => {
    const color = getBankColor(bank);
    return { 
        backgroundColor: `color-mix(in srgb, ${color}, transparent 85%)`, 
        color: color, 
        border: `1px solid color-mix(in srgb, ${color}, transparent 70%)` 
    };
};
</script>