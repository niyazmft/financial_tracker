<template>
  <Dialog
    v-model:visible="visible"
    header="Add Transactions"
    modal
    :style="{ width: '60rem' }"
    :breakpoints="{ '960px': '85vw', '641px': '100vw' }"
  >
    <Tabs value="0">
      <TabList>
        <Tab value="0">
          Single Transaction
        </Tab>
        <Tab value="1">
          CSV Import
        </Tab>
      </TabList>
      <TabPanels>
        <TabPanel value="0">
          <div class="flex flex-col gap-4 py-4">
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div class="flex flex-col gap-2">
                <label for="date">Date</label>
                <DatePicker
                  id="date"
                  v-model="singleForm.date"
                  date-format="yy-mm-dd"
                  show-icon
                />
              </div>
              <div class="flex flex-col gap-2">
                <label for="amount">Amount</label>
                <InputNumber
                  id="amount"
                  v-model="singleForm.amount"
                  mode="currency"
                  :currency="currency"
                  :locale="currencyLocale"
                />
              </div>
              <div class="flex flex-col gap-2">
                <label for="bank">Bank</label>
                <InputText
                  id="bank"
                  v-model="singleForm.bank"
                  placeholder="e.g. My Bank"
                />
              </div>
              <div class="flex flex-col gap-2">
                <label for="category">Category</label>
                <CategoryPicker
                  v-model="singleForm.categories_id"
                  placeholder="Select Category"
                />
              </div>
            </div>
            <div class="flex flex-col gap-2">
              <label for="desc">Description</label>
              <InputText
                id="desc"
                v-model="singleForm.description"
              />
            </div>
            <p
              v-if="categories.length === 0"
              class="text-sm text-text-mute"
            >
              No categories yet — open the Category dropdown and choose "Manage Categories..." to add one.
            </p>
            <div class="flex justify-end gap-2 mt-4">
              <Button
                label="Cancel"
                text
                severity="secondary"
                @click="closeModal"
              />
              <Button
                label="Save Transaction"
                :loading="singleLoading"
                @click="saveSingleTransaction"
              />
            </div>
          </div>
        </TabPanel>
        <TabPanel value="1">
          <div class="flex flex-col gap-4 py-4">
            <div
              v-if="!importResult && rows.length === 0"
              class="flex flex-wrap justify-between items-center gap-2 mb-2"
            >
              <span class="text-sm text-gray-500 italic">Any bank CSV works — we auto-detect columns, number formats and dates.</span>
              <Button
                label="Download Template"
                icon="pi pi-download"
                text
                severity="info"
                class="p-button-sm"
                @click="downloadTemplate"
              />
            </div>

            <FileUpload
              v-if="!importResult && rows.length === 0"
              mode="advanced"
              name="demo[]"
              accept=".csv,text/csv"
              :max-file-size="10000000"
              custom-upload
              choose-label="Select CSV File"
              class="w-full"
              @uploader="onCsvUpload"
            >
              <template #empty>
                <p>Drag and drop CSV files here to upload (up to 10 MB).</p>
              </template>
            </FileUpload>

            <Message
              v-if="csvParseError"
              severity="error"
              icon="pi pi-exclamation-triangle"
              :closable="false"
              class="mt-2"
            >
              {{ csvParseError }}
            </Message>

            <div
              v-if="importResult"
              class="mt-4 p-4 border rounded-lg bg-gray-50"
            >
              <h3 class="font-bold mb-2 flex items-center gap-2">
                <i :class="importResult.failed === 0 ? 'pi pi-check-circle text-green-500' : 'pi pi-exclamation-triangle text-orange-500'" />
                Import Summary
              </h3>
              <div class="grid grid-cols-2 gap-4 mb-4">
                <div class="p-2 bg-white rounded border flex flex-col items-center">
                  <span class="text-2xl font-bold text-green-600">{{ importResult.successful }}</span>
                  <span class="text-xs uppercase text-gray-500">Successful</span>
                </div>
                <div class="p-2 bg-white rounded border flex flex-col items-center">
                  <span class="text-2xl font-bold text-red-600">{{ importResult.failed }}</span>
                  <span class="text-xs uppercase text-gray-500">Failed</span>
                </div>
              </div>

              <div
                v-if="importResult.errors && importResult.errors.length > 0"
                class="mt-2"
              >
                <p class="text-sm font-bold text-red-600 mb-1">
                  Rows that need attention:
                </p>
                <div class="max-h-40 overflow-y-auto border rounded p-2 bg-red-50 text-xs font-mono">
                  <div
                    v-for="(err, idx) in importResult.errors"
                    :key="idx"
                    class="mb-1 pb-1 border-b last:border-0 border-red-100 text-red-800"
                  >
                    Row {{ err.row }}: {{ formatErrorDetail(err) }}
                  </div>
                </div>
              </div>

              <div class="flex justify-end mt-4">
                <Button
                  label="Close"
                  text
                  @click="clearImportResult"
                />
              </div>
            </div>

            <template v-else-if="rows.length > 0">
              <div class="flex flex-wrap items-end gap-3 p-3 border border-border-base rounded-lg bg-hover-bg/40">
                <div
                  v-for="field in mappingFields"
                  :key="field.key"
                  class="flex flex-col gap-1 min-w-[9rem] flex-1"
                >
                  <label
                    :for="'map-' + field.key"
                    class="text-xs font-medium text-text-sub"
                  >{{ field.label }}</label>
                  <Select
                    :id="'map-' + field.key"
                    v-model="mapping[field.key]"
                    :options="headerOptions"
                    option-label="label"
                    option-value="value"
                    placeholder="Not in file"
                    show-clear
                    class="w-full"
                    @change="rebuildRows"
                  />
                </div>
                <Button
                  label="Map with AI"
                  icon="pi pi-sparkles"
                  size="small"
                  outlined
                  :loading="aiMappingLoading"
                  @click="mapColumnsWithAi"
                />
              </div>

              <div class="flex flex-wrap items-center gap-2">
                <span class="text-sm text-text-sub">
                  {{ rows.length }} row{{ rows.length === 1 ? '' : 's' }} · delimiter "{{ delimiterLabel }}"
                </span>
                <span
                  v-if="rowErrorCount > 0"
                  class="text-sm text-danger"
                >
                  {{ rowErrorCount }} row{{ rowErrorCount === 1 ? '' : 's' }} have problems
                </span>
                <Button
                  label="Suggest categories with AI"
                  icon="pi pi-tags"
                  size="small"
                  text
                  :loading="suggestingCategories"
                  @click="suggestCategoriesWithAi"
                />
              </div>

              <h3 class="font-bold">
                Preview ({{ rows.length }} rows)
              </h3>
              <DataTable
                :value="rows"
                scrollable
                scroll-height="300px"
                class="p-datatable-xs"
              >
                <Column
                  field="date"
                  header="Date"
                />
                <Column
                  field="amount"
                  header="Amount"
                />
                <Column
                  field="bank"
                  header="Bank"
                />
                <Column
                  field="category"
                  header="Category"
                />
                <Column
                  field="description"
                  header="Description"
                />
                <Column header="Status">
                  <template #body="{ data }">
                    <span
                      v-if="data.errors.length === 0"
                      class="text-green-600 text-xs"
                    >Ready</span>
                    <span
                      v-else
                      class="text-red-600 text-xs"
                    >{{ data.errors.join('; ') }}</span>
                  </template>
                </Column>
              </DataTable>

              <div class="flex justify-end gap-2 mt-2">
                <Button
                  label="Choose another file"
                  text
                  severity="secondary"
                  @click="resetFile"
                />
                <Button
                  label="Import valid rows"
                  icon="pi pi-upload"
                  :loading="importLoading"
                  :disabled="validRows.length === 0"
                  @click="submitCsvImport"
                />
              </div>
            </template>
          </div>
        </TabPanel>
      </TabPanels>
    </Tabs>
  </Dialog>
</template>

<script setup>
import { ref, reactive, computed } from 'vue';
import { useSettingsStore } from '../../stores/settings';
import { useFinanceStore } from '../../stores/finance';
import { useAnalytics } from '../../composables/useAnalytics';
import * as utils from '../../services/utils';
import {
    CANONICAL_FIELDS,
    detectDelimiter,
    autoDetectMapping,
    decodeCsvBuffer,
    mapRows,
} from '../../services/csvImport';
import { useApi } from '../../services/apiInstance';
import { useToast } from 'primevue/usetoast';
import CategoryPicker from '../Shared/CategoryPicker.vue';

// PrimeVue components auto-imported
import Tabs from 'primevue/tabs';
import TabList from 'primevue/tablist';
import Tab from 'primevue/tab';
import TabPanels from 'primevue/tabpanels';
import TabPanel from 'primevue/tabpanel';
import FileUpload from 'primevue/fileupload';
import Dialog from 'primevue/dialog';
import Message from 'primevue/message';
import Select from 'primevue/select';
import DataTable from 'primevue/datatable';
import Column from 'primevue/column';

const props = defineProps({
    modelValue: {
        type: Boolean,
        required: true
    },
    categories: {
        type: Array,
        default: () => []
    }
});

const emit = defineEmits(['update:modelValue', 'saved']);

const settingsStore = useSettingsStore();
const financeStore = useFinanceStore();
const api = useApi();
const { trackEvent } = useAnalytics();
const toast = useToast();

const currency = computed(() => settingsStore.currency);
const currencyLocale = computed(() => utils.getCurrencyLocale(currency.value));
const visible = computed({
    get: () => props.modelValue,
    set: (val) => emit('update:modelValue', val)
});

const singleLoading = ref(false);
const importLoading = ref(false);
const csvPreviewData = ref([]);
const csvParseError = ref('');
const importResult = ref(null);

// CSV parsing state
const csvText = ref('');
const delimiter = ref(',');
const headers = ref([]);
const rawRows = ref([]);
const rows = ref([]);
const mapping = reactive({ date: -1, amount: -1, bank: -1, category: -1, description: -1, ref_no: -1 });
const aiMappingLoading = ref(false);
const suggestingCategories = ref(false);

const singleForm = reactive({
    date: new Date(),
    amount: 0,
    bank: '',
    categories_id: null,
    description: ''
});

const mappingFields = [
    { key: 'date', label: 'Date *' },
    { key: 'amount', label: 'Amount *' },
    { key: 'bank', label: 'Bank' },
    { key: 'category', label: 'Category' },
    { key: 'description', label: 'Description' },
    { key: 'ref_no', label: 'Reference' },
];

const headerOptions = computed(() =>
    headers.value.map((header, index) => ({ label: header || `Column ${index + 1}`, value: index }))
);

const delimiterLabel = computed(() => {
    if (delimiter.value === '\t') return 'tab';
    return delimiter.value;
});

const validRows = computed(() => rows.value.filter(r => r.errors.length === 0));
const rowErrorCount = computed(() => rows.value.length - validRows.value.length);

const formatErrorDetail = (err) => {
    if (Array.isArray(err?.errors)) return err.errors.join('; ');
    return err?.error || err?.message || 'Unknown error';
};

const closeModal = () => {
    visible.value = false;
    resetFile();
    importResult.value = null;
};

const clearImportResult = () => {
    importResult.value = null;
    resetFile();
};

const resetFile = () => {
    csvPreviewData.value = [];
    csvParseError.value = '';
    csvText.value = '';
    headers.value = [];
    rawRows.value = [];
    rows.value = [];
    Object.assign(mapping, { date: -1, amount: -1, bank: -1, category: -1, description: -1, ref_no: -1 });
};

const rebuildRows = () => {
    if (!rawRows.value.length) {
        rows.value = [];
        return;
    }
    rows.value = mapRows(rawRows.value, mapping);
    csvPreviewData.value = rows.value.map(r => ({
        date: r.date,
        amount: r.amount,
        bank: r.bank,
        category: r.category,
        description: r.description,
    }));
};

const saveSingleTransaction = async () => {
    singleLoading.value = true;
    try {
        const data = {
            ...singleForm,
            date: utils.formatDateForInput(singleForm.date)
        };
        await financeStore.addTransaction(data);
        trackEvent('add_transaction', { type: 'single' });
        toast.add({ severity: 'success', summary: 'Success', detail: 'Transaction added', life: 3000 });

        // Reset form
        singleForm.amount = 0;
        singleForm.description = '';

        emit('saved');
        closeModal();
    } catch (error) {
        toast.add({ severity: 'error', summary: 'Error', detail: error.message || 'Failed to add transaction', life: 4000 });
    } finally {
        singleLoading.value = false;
    }
};

const onCsvUpload = async (event) => {
    const file = event.files?.[0];
    if (!file) return;

    resetFile();
    csvParseError.value = '';

    try {
        const buffer = await file.arrayBuffer();
        const text = decodeCsvBuffer(buffer);
        csvText.value = text;

        const detected = detectDelimiter(text);
        delimiter.value = detected;

        const parsed = utils.parseCsv(text, detected);
        if (parsed === null) {
            csvParseError.value = 'This file has unbalanced quotes and could not be read. Please check the file and try again.';
            return;
        }

        const lines = parsed.filter(line => line.some(cell => String(cell).trim() !== ''));
        if (lines.length < 2) {
            csvParseError.value = 'This CSV needs a header row and at least one data row.';
            return;
        }

        headers.value = lines[0].map(h => String(h ?? '').trim());
        rawRows.value = lines.slice(1);

        const detectedMapping = autoDetectMapping(headers.value);
        Object.assign(mapping, detectedMapping);
        rebuildRows();
    } catch (error) {
        csvParseError.value = `Could not read this file: ${error.message}`;
    }
};

const mapColumnsWithAi = async () => {
    if (!headers.value.length) return;
    aiMappingLoading.value = true;
    try {
        const sampleRows = rawRows.value.slice(0, 5).map(cells => {
            const obj = {};
            headers.value.forEach((header, i) => { obj[header] = cells[i] ?? ''; });
            return obj;
        });

        const response = await api.aiCsvMapping(headers.value, sampleRows);
        const aiMapping = response?.mapping || {};

        let mappedCount = 0;
        for (const field of CANONICAL_FIELDS) {
            const headerName = aiMapping[field];
            const index = headerName ? headers.value.indexOf(headerName) : -1;
            if (index >= 0) mappedCount += 1;
            if (index >= 0 || mapping[field] < 0) {
                mapping[field] = index;
            }
        }
        rebuildRows();

        if (mappedCount > 0) {
            toast.add({ severity: 'success', summary: 'AI mapped your columns', detail: `${mappedCount} column(s) mapped. Review before importing.`, life: 3000 });
        } else {
            toast.add({ severity: 'info', summary: 'No mapping found', detail: 'AI could not map these headers. Set them manually above.', life: 3000 });
        }
    } catch (error) {
        toast.add({ severity: 'warn', summary: 'AI mapping unavailable', detail: error.message || 'Map the columns manually.', life: 4000 });
    } finally {
        aiMappingLoading.value = false;
    }
};

const suggestCategoriesWithAi = async () => {
    if (rows.value.length === 0) return;
    suggestingCategories.value = true;
    try {
        const transactions = rows.value.map(r => ({
            description: r.description,
            amount: r.amount,
        }));
        const response = await api.aiSuggestCategories(transactions);

        let applied = 0;
        for (const suggestion of (response?.suggestions || [])) {
            const row = rows.value[suggestion.index - 1];
            if (row && !row.category && suggestion.category) {
                row.category = suggestion.category;
                if (row.category) applied += 1;
            }
        }
        rebuildRows();

        toast.add({
            severity: applied > 0 ? 'success' : 'info',
            summary: applied > 0 ? 'Categories suggested' : 'No suggestions',
            detail: applied > 0 ? `${applied} row(s) categorized. Review before importing.` : 'No rules or AI suggestions matched these descriptions.',
            life: 3000,
        });
    } catch (error) {
        toast.add({ severity: 'warn', summary: 'Suggestion unavailable', detail: error.message || 'Could not suggest categories.', life: 4000 });
    } finally {
        suggestingCategories.value = false;
    }
};

const submitCsvImport = async () => {
    if (validRows.value.length === 0) return;
    importLoading.value = true;
    try {
        const rowsToImport = validRows.value.map(r => ({
            date: r.date,
            amount: r.amount,
            bank: r.bank,
            category: r.category,
            description: r.description,
            ref_no: r.ref_no,
        }));

        const summary = await financeStore.importTransactions(rowsToImport);
        trackEvent('add_transaction', { type: 'csv', count: rowsToImport.length });

        // Include client-side validation errors (rows that could not be parsed
        // and therefore were not sent) in the failed count shown to the user.
        const importSummary = {
            ...summary,
            total: rows.value.length,
            failed: summary.failed + rowErrorCount.value,
            errors: [
                ...summary.errors,
                ...rows.value.filter(r => r.errors.length > 0).map(r => ({ row: r.rowNumber, errors: r.errors })),
            ],
        };

        importResult.value = importSummary;

        if (importSummary.failed === 0) {
            toast.add({
                severity: 'success',
                summary: 'Import Successful',
                detail: `All ${importSummary.successful} transactions imported correctly.`,
                life: 5000
            });
            setTimeout(() => {
                if (importResult.value === importSummary) {
                    closeModal();
                }
            }, 2000);
        } else {
            toast.add({
                severity: 'warn',
                summary: 'Import Completed with Issues',
                detail: `${importSummary.successful} successful, ${importSummary.failed} failed.`,
                life: 5000
            });
        }
    } catch (error) {
        toast.add({ severity: 'error', summary: 'Error', detail: 'Failed to import transactions: ' + error.message, life: 5000 });
    } finally {
        importLoading.value = false;
    }
};

const downloadTemplate = () => {
    const headersList = ['date', 'amount', 'bank', 'category', 'description', 'ref_no'];
    const exampleRow = ['2026-03-18', '-150.00', 'My Bank', 'Groceries & Food', 'Lunch at Cafe', 'TXN123456'];

    const content = utils.generateCsvTemplate(headersList, exampleRow);
    utils.downloadFile(content, 'fintrack_template.csv');

    trackEvent('download_csv_template', { format: 'csv' });
};
</script>
