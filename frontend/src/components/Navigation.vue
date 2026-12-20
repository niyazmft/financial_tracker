<template>
  <header class="app-header sticky top-0 z-40 border-b border-border-base">
    <div class="mx-auto flex h-16 w-full max-w-7xl items-center gap-2 px-4 md:px-8">
      <router-link
        to="/dashboard"
        class="brand"
        aria-label="FinTrack dashboard"
      >
        <svg
          class="brand-mark"
          viewBox="0 0 48 48"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <path
            d="M39.5563 34.1455V13.8546C39.5563 15.708 36.8773 17.3437 32.7927 18.3189C30.2914 18.916 27.263 19.2655 24 19.2655C20.737 19.2655 17.7086 18.916 15.2073 18.3189C11.1227 17.3437 8.44365 15.708 8.44365 13.8546V34.1455C8.44365 35.9988 11.1227 37.6346 15.2073 38.6098C17.7086 39.2069 20.737 39.5564 24 39.5564C27.263 39.5564 30.2914 39.2069 32.7927 38.6098C36.8773 37.6346 39.5563 35.9988 39.5563 34.1455Z"
            fill="currentColor"
          />
          <path
            clip-rule="evenodd"
            d="M10.4485 13.8519C10.4749 13.9271 10.6203 14.246 11.379 14.7361C12.298 15.3298 13.7492 15.9145 15.6717 16.3735C18.0007 16.9296 20.8712 17.2655 24 17.2655C27.1288 17.2655 29.9993 16.9296 32.3283 16.3735C34.2508 15.9145 35.702 15.3298 36.621 14.7361C37.3796 14.246 37.5251 13.9271 37.5515 13.8519C37.5287 13.7876 37.4333 13.5973 37.0635 13.2931C36.5266 12.8516 35.6288 12.3647 34.343 11.9175C31.79 11.0295 28.1333 11.0295 24 11.0295C19.8667 11.0295 16.2099 11.0295 13.657 11.9175C12.3712 12.3647 11.4734 12.8516 10.9365 13.2931C10.5667 13.5973 10.4713 13.7876 10.4485 13.8519ZM37.5563 18.7877C36.3176 19.3925 34.8502 19.8839 33.2571 20.2642C30.5836 20.9025 27.3973 21.2655 24 21.2655C20.6027 21.2655 17.4164 20.9025 14.7429 20.2642C13.1498 19.8839 11.6824 19.3925 10.4436 18.7877V34.1275C10.4515 34.1545 10.5427 34.4867 11.379 35.027C12.298 35.6207 13.7492 36.2054 15.6717 36.6644C18.0007 37.2205 20.8712 37.5564 24 37.5564C27.1288 37.5564 29.9993 37.5564 32.3283 36.6644C34.2508 36.2054 35.702 35.6207 36.621 35.027C37.4573 34.4867 37.5485 34.1546 37.5563 34.1275V18.7877ZM41.5563 13.8546V34.1455C41.5563 36.1078 40.158 37.5042 38.7915 38.3869C37.3498 39.3182 35.4192 40.0389 33.2571 40.5551C30.5836 41.1934 27.3973 41.5564 24 41.5564C20.6027 41.5564 17.4164 41.1934 14.7429 40.5551C12.5808 40.0389 10.6502 39.3182 9.20848 38.3869C7.84205 37.5042 6.44365 36.1078 6.44365 34.1455L6.44365 13.8546C6.44365 12.2684 7.37223 11.0454 8.39581 10.2036C9.43325 9.3505 10.8137 8.67141 12.343 8.13948C15.4203 7.06909 19.5418 6.44366 24 6.44366C28.4582 6.44366 32.5797 7.06909 35.657 8.13948C37.1863 8.67141 38.5667 9.3505 39.6042 10.2036C40.6278 11.0454 41.5563 12.2684 41.5563 13.8546Z"
            fill="currentColor"
            fill-rule="evenodd"
          />
        </svg>
        <span class="brand-wordmark">FinTrack</span>
      </router-link>

      <nav
        class="ml-6 hidden items-center gap-1 lg:flex"
        aria-label="Primary navigation"
      >
        <router-link
          v-for="item in allItems"
          :key="item.route"
          v-slot="{ href, navigate, isActive }"
          :to="item.route"
          custom
        >
          <a
            :href="href"
            class="nav-link"
            :class="{ 'is-active': isActive }"
            :aria-current="isActive ? 'page' : undefined"
            @click="navigate"
          >
            <i
              :class="item.icon"
              aria-hidden="true"
            />
            <span>{{ item.label }}</span>
          </a>
        </router-link>
      </nav>

      <div class="ml-auto flex items-center gap-1.5">
        <button
          v-if="authStore.user"
          type="button"
          class="icon-btn"
          :aria-label="isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'"
          :title="isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'"
          @click="toggleTheme"
        >
          <i
            :class="isDarkMode ? 'pi pi-sun' : 'pi pi-moon'"
            aria-hidden="true"
          />
        </button>

        <button
          v-if="authStore.user"
          type="button"
          class="icon-btn"
          aria-label="Open settings"
          title="Settings"
          @click="router.push('/settings')"
        >
          <i
            class="pi pi-cog"
            aria-hidden="true"
          />
        </button>

        <button
          v-if="authStore.user"
          type="button"
          class="avatar-btn"
          aria-label="User profile menu"
          aria-haspopup="true"
          :aria-expanded="userMenuOpen ? 'true' : 'false'"
          @click="toggleUserMenu"
        >
          <Avatar
            :label="userInitials"
            shape="circle"
            class="avatar-badge"
          />
        </button>

        <Menu
          ref="userMenu"
          :model="userMenuItems"
          popup
          @show="userMenuOpen = true"
          @hide="userMenuOpen = false"
        />

        <button
          type="button"
          class="icon-btn lg:hidden"
          :aria-label="mobileOpen ? 'Close navigation menu' : 'Open navigation menu'"
          :aria-expanded="mobileOpen ? 'true' : 'false'"
          aria-controls="mobile-nav"
          @click="mobileOpen = !mobileOpen"
        >
          <i
            :class="mobileOpen ? 'pi pi-times' : 'pi pi-bars'"
            aria-hidden="true"
          />
        </button>
      </div>
    </div>

    <Transition name="nav-mobile">
      <nav
        v-if="mobileOpen"
        id="mobile-nav"
        class="border-t border-border-base bg-card-bg px-4 py-3 lg:hidden"
        aria-label="Mobile navigation"
      >
        <div class="mx-auto grid max-w-7xl gap-1">
          <router-link
            v-for="item in allItems"
            :key="item.route"
            v-slot="{ href, navigate, isActive }"
            :to="item.route"
            custom
          >
            <a
              :href="href"
              class="mobile-link"
              :class="{ 'is-active': isActive }"
              :aria-current="isActive ? 'page' : undefined"
              @click="navigate($event); mobileOpen = false"
            >
              <i
                :class="item.icon"
                aria-hidden="true"
              />
              <span>{{ item.label }}</span>
            </a>
          </router-link>
          <router-link
            to="/settings"
            class="mobile-link"
            :class="{ 'is-active': route.path === '/settings' }"
            @click="mobileOpen = false"
          >
            <i
              class="pi pi-cog"
              aria-hidden="true"
            />
            <span>Settings</span>
          </router-link>
          <button
            v-if="authStore.user"
            type="button"
            class="mobile-link mobile-link-danger"
            @click="handleLogout"
          >
            <i
              class="pi pi-sign-out"
              aria-hidden="true"
            />
            <span>Logout</span>
          </button>
        </div>
      </nav>
    </Transition>
  </header>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuthStore } from '../stores/auth';
import { useSettingsStore } from '../stores/settings';
import Avatar from 'primevue/avatar';
import Menu from 'primevue/menu';

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();
const settingsStore = useSettingsStore();

const userMenu = ref(null);
const userMenuOpen = ref(false);
const mobileOpen = ref(false);
const isDarkMode = ref(document.documentElement.classList.contains('dark'));
let mediaQuery = null;

const syncThemeState = () => {
    isDarkMode.value = document.documentElement.classList.contains('dark');
};

const toggleTheme = () => {
    const nextTheme = isDarkMode.value ? 'light' : 'dark';
    settingsStore.setTheme(nextTheme);
    isDarkMode.value = nextTheme === 'dark';
};

watch(() => settingsStore.theme, syncThemeState);

onMounted(() => {
    syncThemeState();
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
        mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
        mediaQuery?.addEventListener?.('change', syncThemeState);
    }
});

onBeforeUnmount(() => {
    mediaQuery?.removeEventListener?.('change', syncThemeState);
});

const allItems = [
    { label: 'Dashboard', icon: 'pi pi-home', route: '/dashboard' },
    { label: 'Transactions', icon: 'pi pi-list', route: '/transactions' },
    { label: 'Installments', icon: 'pi pi-calendar-plus', route: '/installment_plans' },
    { label: 'Spending', icon: 'pi pi-chart-pie', route: '/spending_analysis' },
    { label: 'Budgets', icon: 'pi pi-wallet', route: '/budget_manager' },
    { label: 'Subscriptions', icon: 'pi pi-sync', route: '/subscriptions' },
    { label: 'Reports', icon: 'pi pi-file-pdf', route: '/reports' }
];

const userMenuItems = ref([
    {
        label: 'Profile',
        items: [
            { label: 'Settings', icon: 'pi pi-cog', command: () => router.push('/settings') },
            { label: 'Logout', icon: 'pi pi-sign-out', command: () => handleLogout() }
        ]
    }
]);

const userInitials = computed(() => {
    const name = authStore.user?.displayName || authStore.user?.email || 'User';
    const parts = name.trim().split(/[\s@._-]+/).filter(Boolean);
    return ((parts[0]?.[0] || 'U') + (parts[1]?.[0] || '')).toUpperCase();
});

const toggleUserMenu = (event) => {
    userMenu.value?.toggle(event);
};

const handleLogout = async () => {
    mobileOpen.value = false;
    await authStore.logout();
    router.push('/login');
};

watch(() => route.fullPath, () => {
    mobileOpen.value = false;
});
</script>

<style scoped>
.app-header {
  background: color-mix(in srgb, var(--bg-card) 90%, transparent);
  backdrop-filter: blur(12px);
}

.brand {
  display: inline-flex;
  align-items: center;
  gap: 0.55rem;
  flex: 0 0 auto;
  color: var(--text-main);
  text-decoration: none;
}

.brand:focus-visible {
  border-radius: 0.5rem;
  outline: 2px solid var(--focus-ring);
  outline-offset: 4px;
}

.brand-mark {
  width: 2rem;
  height: 2rem;
  color: var(--primary);
}

.brand-wordmark {
  display: none;
  font-size: 1.2rem;
  font-weight: 700;
  letter-spacing: -0.025em;
}

@media (min-width: 640px) {
  .brand-wordmark {
    display: inline;
  }
}

.nav-link {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.45rem 0.7rem;
  border-radius: 9999px;
  color: var(--text-sub);
  font-size: 0.8125rem;
  font-weight: 500;
  white-space: nowrap;
  text-decoration: none;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.nav-link i {
  font-size: 0.78rem;
  opacity: 0.85;
}

.nav-link:hover {
  background: var(--bg-hover);
  color: var(--text-main);
}

.nav-link.is-active {
  background: var(--primary-subtle);
  color: var(--primary);
  font-weight: 600;
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--primary) 22%, transparent);
}

.icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2.75rem;
  height: 2.75rem;
  border: 0;
  border-radius: 9999px;
  background: transparent;
  color: var(--text-sub);
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease;
}

@media (min-width: 768px) {
  .icon-btn {
    width: 2.25rem;
    height: 2.25rem;
  }
}

.icon-btn:hover {
  background: var(--bg-hover);
  color: var(--text-main);
}

.icon-btn:focus-visible,
.avatar-btn:focus-visible {
  outline: 2px solid var(--focus-ring);
  outline-offset: 2px;
}

.avatar-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
  border-radius: 9999px;
  background: transparent;
  cursor: pointer;
}

.avatar-btn :deep(.avatar-badge) {
  background: var(--primary-subtle);
  color: var(--primary);
  font-size: 0.8rem;
  font-weight: 600;
}

.mobile-link {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  width: 100%;
  padding: 0.65rem 0.75rem;
  border: 0;
  border-radius: 0.75rem;
  background: transparent;
  color: var(--text-sub);
  font-size: 0.9rem;
  font-weight: 500;
  text-align: left;
  text-decoration: none;
  cursor: pointer;
}

.mobile-link i {
  font-size: 0.9rem;
}

.mobile-link:hover {
  background: var(--bg-hover);
  color: var(--text-main);
}

.mobile-link.is-active {
  background: var(--primary-subtle);
  color: var(--primary);
  font-weight: 600;
}

.mobile-link-danger:hover {
  background: var(--danger-subtle);
  color: var(--danger);
}

.nav-mobile-enter-active,
.nav-mobile-leave-active {
  transition: opacity 0.16s ease, transform 0.16s ease;
}

.nav-mobile-enter-from,
.nav-mobile-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}

@media (prefers-reduced-motion: reduce) {
  .nav-mobile-enter-active,
  .nav-mobile-leave-active {
    transition: none;
  }
}
</style>
