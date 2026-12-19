import { mount, flushPromises } from '@vue/test-utils';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import FinanceAssistant from '@/components/Ai/FinanceAssistant.vue';

const aiAsk = vi.fn();
vi.mock('@/services/apiInstance', () => ({
    useApi: () => ({ aiAsk })
}));

describe('FinanceAssistant.vue', () => {
    let wrapper;

    beforeEach(() => {
        aiAsk.mockReset();
        localStorage.clear();
    });

    afterEach(() => {
        wrapper?.unmount();
        wrapper = null;
    });

    it('renders a floating launcher bubble and opens an anchored chat panel', async () => {
        wrapper = mount(FinanceAssistant);

        expect(wrapper.find('.ask-panel').exists()).toBe(false);
        expect(wrapper.find('.ask-launcher').exists()).toBe(true);
        expect(wrapper.find('.ask-launcher').attributes('aria-label')).toBe('Open Finance Assistant');
        expect(wrapper.find('.ask-launcher').text()).toContain('Finance Assistant');

        await wrapper.find('.ask-launcher').trigger('click');
        await flushPromises();

        const panel = wrapper.find('.ask-panel');
        expect(panel.exists()).toBe(true);
        expect(panel.attributes('role')).toBe('dialog');
        expect(panel.attributes('aria-modal')).toBe('false');
        expect(wrapper.find('.ask-launcher').exists()).toBe(false);
        expect(wrapper.text()).toContain('Finance Assistant');
        expect(wrapper.text()).not.toContain('Ask FinTrack');
        expect(wrapper.text()).toContain('Before we start');
        expect(wrapper.text()).toContain('Allow AI answers');
    });

    it('closes from "Not now" and returns to the bubble', async () => {
        wrapper = mount(FinanceAssistant);

        await wrapper.find('.ask-launcher').trigger('click');
        await flushPromises();
        await wrapper.find('.ask-btn-ghost').trigger('click');
        await flushPromises();

        expect(wrapper.find('.ask-panel').exists()).toBe(false);
        expect(wrapper.find('.ask-launcher').exists()).toBe(true);
    });

    it('gives consent, shows suggestions, and sends a question', async () => {
        aiAsk.mockResolvedValue({ success: true, answer: 'You spent 2,400 on food last month.' });
        wrapper = mount(FinanceAssistant);

        await wrapper.find('.ask-launcher').trigger('click');
        await flushPromises();
        await wrapper.find('.ask-btn-primary').trigger('click');
        await flushPromises();

        expect(localStorage.getItem('fintrackAiConsent')).toBe('true');
        expect(wrapper.text()).toContain('Ask about your money');
        const suggestions = wrapper.findAll('.ask-suggestion');
        expect(suggestions.length).toBeGreaterThan(0);

        await suggestions[0].trigger('click');
        await flushPromises();

        expect(aiAsk).toHaveBeenCalledWith('How much did I spend on food last month?');
        expect(wrapper.text()).toContain('You spent 2,400 on food last month.');
        expect(wrapper.findAll('.ask-message-user').length).toBe(1);
        expect(wrapper.findAll('.ask-message-assistant').length).toBe(1);
    });

    it('submits a typed question and displays assistant errors', async () => {
        aiAsk.mockRejectedValue(new Error('AI features are not configured on this server.'));
        wrapper = mount(FinanceAssistant);

        await wrapper.find('.ask-launcher').trigger('click');
        await flushPromises();
        await wrapper.find('.ask-btn-primary').trigger('click');
        await flushPromises();

        const input = wrapper.find('.ask-input');
        await input.setValue('How much did I spend?');
        await wrapper.find('.ask-send-btn').trigger('click');
        await flushPromises();

        expect(aiAsk).toHaveBeenCalledWith('How much did I spend?');
        expect(wrapper.find('.ask-error').exists()).toBe(true);
        expect(wrapper.text()).toContain("AI isn't configured on this server yet");
    });

    it('closes the panel with Escape', async () => {
        wrapper = mount(FinanceAssistant, { attachTo: document.body });

        await wrapper.find('.ask-launcher').trigger('click');
        await flushPromises();
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
        await flushPromises();

        expect(wrapper.find('.ask-panel').exists()).toBe(false);
        expect(wrapper.find('.ask-launcher').exists()).toBe(true);
    });
});
