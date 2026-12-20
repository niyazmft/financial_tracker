import './styles/main.css';
import 'primeicons/primeicons.css'
import { createApp } from 'vue';
import { createPinia } from 'pinia';
import PrimeVue from 'primevue/config';
import ToastService from 'primevue/toastservice';
import ConfirmationService from 'primevue/confirmationservice';
import DialogService from 'primevue/dialogservice';
import App from './App.vue';
import router from './router';
import { logger } from './utils/logger';
import { FinTrackPreset } from './theme/preset';

// Mount the Vue App
const appContainer = document.querySelector('#app');
if (appContainer) {
    const app = createApp(App);

    // Plugins
    app.use(createPinia());
    app.use(router);
    app.use(PrimeVue, {
        theme: {
            preset: FinTrackPreset,
            options: {
                darkModeSelector: '.dark',
            }
        }
    });
    app.use(ToastService);
    app.use(ConfirmationService);
    app.use(DialogService);

    app.mount('#app');
} else {
    logger.error("Root element '#app' not found. Vue app could not be mounted.");
}
