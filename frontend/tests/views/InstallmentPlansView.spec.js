import { mount, flushPromises } from '@vue/test-utils';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import InstallmentPlansView from '@/views/InstallmentPlansView.vue';
import PrimeVue from 'primevue/config';
import { useApi } from '@/services/apiInstance';
import { useAuthStore } from '@/stores/auth';
import { useFinanceStore } from '@/stores/finance';
import { useSettingsStore } from '@/stores/settings';

vi.mock('@/services/apiInstance', () => ({
    useApi: vi.fn()
}));

vi.mock('@/stores/auth', () => ({
    useAuthStore: vi.fn()
}));

vi.mock('@/stores/finance', () => ({
    useFinanceStore: vi.fn()
}));

vi.mock('@/stores/settings', () => ({
    useSettingsStore: vi.fn()
}));

vi.mock('@/composables/useFinance', () => ({
    useFinance: () => ({
        formatCurrency: (value) => `₺${Number(value).toFixed(2)}`
    })
}));

vi.mock('vue-router', () => ({
    useRouter: vi.fn(() => ({ push: vi.fn() }))
}));

vi.mock('primevue/useconfirm', () => ({
    useConfirm: vi.fn(() => ({ require: vi.fn() }))
}));

vi.mock('primevue/usetoast', () => ({
    useToast: vi.fn(() => ({ add: vi.fn() }))
}));

const stubs = {
    PageHeader: { template: '<div><slot name="actions" /></div>' },
    CategoryPicker: { template: '<div></div>' },
    Tabs: { template: '<div><slot /></div>' },
    TabList: { template: '<div><slot /></div>' },
    Tab: { template: '<div><slot /></div>' },
    TabPanels: { template: '<div><slot /></div>' },
    TabPanel: { template: '<div class="tab-panel"><slot /></div>' },
    Card: { template: '<div class="stub-card"><slot name="title" /><slot name="content" /></div>' },
    Button: {
        inheritAttrs: false,
        template: '<button v-bind="$attrs"><slot /></button>'
    },
    Tag: { template: '<span><slot /></span>' },
    Dialog: { template: '<div><slot /></div>' },
    InputText: { template: '<input>' },
    InputNumber: { template: '<input>' },
    Select: { template: '<select></select>' },
    ProgressBar: { template: '<div></div>' },
    ProgressSpinner: { template: '<div></div>' },
    DataTable: { template: '<div><slot /></div>' },
    Column: { template: '<div><slot /></div>' },
    Checkbox: { template: '<input type="checkbox">' },
    DatePicker: { template: '<input>', inheritAttrs: false }
};

const mockInstallments = [
    {
        Id: 1,
        paid: false,
        start_date: '2027-01-15T00:00:00Z',
        installment_payment: 100,
        items: { item_name: 'Laptop' },
        categories: { category_name: 'Electronics' },
        items_id: 1,
        categories_id: 1
    },
    {
        Id: 2,
        paid: false,
        start_date: '2027-01-20T00:00:00Z',
        installment_payment: 200,
        items: { item_name: 'Tablet' },
        categories: { category_name: 'Electronics' },
        items_id: 2,
        categories_id: 1
    },
    {
        Id: 3,
        paid: false,
        start_date: '2027-02-15T00:00:00Z',
        installment_payment: 50,
        items: { item_name: 'Phone' },
        categories: { category_name: 'Electronics' },
        items_id: 3,
        categories_id: 1
    }
];

const mountView = async () => {
    const wrapper = mount(InstallmentPlansView, {
        global: {
            plugins: [PrimeVue],
            stubs,
            directives: { tooltip: () => {} }
        }
    });
    await flushPromises();
    return wrapper;
};

describe('InstallmentPlansView.vue', () => {
    let mockApi;

    beforeEach(() => {
        setActivePinia(createPinia());

        mockApi = {
            fetchInstallments: vi.fn().mockResolvedValue({ success: true, installments: mockInstallments }),
            markInstallmentAsPaid: vi.fn().mockResolvedValue({ success: true })
        };
        useApi.mockReturnValue(mockApi);

        useAuthStore.mockReturnValue({ user: { uid: 'test-user' } });
        useFinanceStore.mockReturnValue({
            categories: [],
            fetchCategories: vi.fn().mockResolvedValue()
        });
        useSettingsStore.mockReturnValue({ currency: 'TRY' });
    });

    it('expands the first month group and collapses later months by default', async () => {
        const wrapper = await mountView();
        const upcoming = wrapper.findAll('.tab-panel')[0];

        expect(upcoming.text()).toContain('January 2027');
        expect(upcoming.text()).toContain('₺300.00');
        expect(upcoming.text()).toContain('February 2027');
        expect(upcoming.text()).toContain('₺50.00');

        expect(upcoming.text()).toContain('Laptop');
        expect(upcoming.text()).toContain('Tablet');
        expect(upcoming.text()).not.toContain('Phone');

        expect(wrapper.find('button[aria-label="Collapse January 2027"]').exists()).toBe(true);
        expect(wrapper.find('button[aria-label="Expand February 2027"]').exists()).toBe(true);
    });

    it('toggles a month group when its chevron button is clicked', async () => {
        const wrapper = await mountView();
        const upcoming = () => wrapper.findAll('.tab-panel')[0];

        await wrapper.find('button[aria-label="Expand February 2027"]').trigger('click');

        expect(upcoming().text()).toContain('Phone');
        expect(wrapper.find('button[aria-label="Collapse February 2027"]').exists()).toBe(true);

        await wrapper.find('button[aria-label="Collapse January 2027"]').trigger('click');

        expect(upcoming().text()).not.toContain('Laptop');
        expect(wrapper.find('button[aria-label="Expand January 2027"]').exists()).toBe(true);
    });
});
