<template>
  <Card>
    <template #title>
      Telegram Bot
    </template>
    <template #subtitle>
      Log expenses and ask questions from Telegram
    </template>
    <template #content>
      <div class="flex flex-col gap-3">
        <div
          v-if="loading"
          class="text-sm text-text-mute"
        >
          <i class="pi pi-spin pi-spinner mr-2" />Checking connection…
        </div>

        <template v-else>
          <p
            v-if="!status.configured"
            class="text-sm text-text-mute"
          >
            Telegram bot is not configured on this server. Set TELEGRAM_BOT_TOKEN to enable it.
          </p>

          <template v-else>
            <div
              v-if="status.linked"
              class="flex flex-wrap items-center justify-between gap-2"
            >
              <span class="text-sm text-success">
                <i class="pi pi-check-circle mr-1" />
                Connected{{ status.linkedAt ? ` since ${String(status.linkedAt).slice(0, 10)}` : '' }}
              </span>
              <Button
                label="Disconnect"
                icon="pi pi-times"
                text
                severity="danger"
                :loading="loading"
                @click="unlink"
              />
            </div>

            <div
              v-else-if="linkCode"
              class="flex flex-col gap-2"
            >
              <p class="text-sm">
                Open <strong>{{ status.botUsername ? '@' + status.botUsername : 'the bot' }}</strong> in Telegram and send:
              </p>
              <code class="block p-3 rounded bg-hover-bg text-base font-semibold">/link {{ linkCode }}</code>
              <p class="text-xs text-text-mute">
                The code expires in {{ expiresInMinutes }} minute{{ expiresInMinutes === 1 ? '' : 's' }}.
              </p>
              <div class="flex gap-2">
                <Button
                  label="New code"
                  text
                  size="small"
                  :loading="loading"
                  @click="generateCode"
                />
              </div>
            </div>

            <div v-else>
              <Button
                label="Connect Telegram"
                icon="pi pi-send"
                :loading="loading"
                @click="generateCode"
              />
            </div>
          </template>
        </template>
      </div>
    </template>
  </Card>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import { useApi } from '../../services/apiInstance';
import { useToast } from 'primevue/usetoast';
import Card from 'primevue/card';
import Button from 'primevue/button';

const api = useApi();
const toast = useToast();

const loading = ref(false);
const status = ref({ configured: false, linked: false });
const linkCode = ref('');
const expiresInMinutes = ref(5);

const loadStatus = async () => {
  loading.value = true;
  try {
    const response = await api.getTelegramStatus();
    status.value = {
      configured: Boolean(response.configured),
      linked: Boolean(response.linked),
      linkedAt: response.linkedAt,
      botUsername: response.botUsername,
    };
    if (status.value.linked) linkCode.value = '';
  } catch (error) {
    toast.add({ severity: 'error', summary: 'Telegram', detail: error.message || 'Could not load Telegram status', life: 3000 });
  } finally {
    loading.value = false;
  }
};

const generateCode = async () => {
  loading.value = true;
  try {
    const response = await api.createTelegramLinkCode();
    linkCode.value = response.code;
    expiresInMinutes.value = response.expiresInMinutes || 5;
    if (response.botUsername) {
      status.value.botUsername = response.botUsername;
    }
  } catch (error) {
    toast.add({ severity: 'error', summary: 'Telegram', detail: error.message || 'Could not create a link code', life: 3500 });
  } finally {
    loading.value = false;
  }
};

const unlink = async () => {
  loading.value = true;
  try {
    await api.unlinkTelegram();
    linkCode.value = '';
    await loadStatus();
    toast.add({ severity: 'success', summary: 'Telegram disconnected', life: 3000 });
  } catch (error) {
    toast.add({ severity: 'error', summary: 'Telegram', detail: error.message || 'Could not disconnect', life: 3000 });
  } finally {
    loading.value = false;
  }
};

onMounted(loadStatus);
</script>
