# FinTrack Agent Guide

Repo-specific guidance for AI coding agents and contributors. When in doubt, trust executable config over this doc.

## Package Manager & Install

- **Use pnpm only** (v10.32.1). Never npm/yarn.
- `pnpm install` from root.
- Lockfile: `pnpm-lock.yaml`. Use `--frozen-lockfile` in CI.

## Repo Structure

Single-package layout:

```text
backend/            # Express API
  server.js         # Entry point
  app.js            # Express middleware/routes setup
  config/           # env, logger, firebase, defaultCategories
  routes/           # API route definitions
  controllers/      # camelCase.js (request handlers)
  services/         # Business logic layer (REQUIRED for complex ops)
  middleware/       # auth, upload, error handling
  utils/            # AppError, catchAsync, date/validation helpers
  scripts/          # NocoDB setup, seed, check utils
  templates/        # welcome/reset email Handlebars templates
  tests/            # mirrors config/routes/controllers/services/utils
frontend/           # Vue 3 SPA
  src/
    views/          # PascalCaseView.vue (page components)
    components/     # PascalCase feature dirs (Ai, Auth, Dashboard, Onboarding, Settings, Shared, Transactions)
    services/       # API + Firebase client ONLY: api.js, apiInstance.js, firebase.js
    utils/          # Shared helpers (formatting, CSV import, charts, logging, onboardingDraft)
    stores/         # Pinia stores (camelCase.js)
    composables/    # Vue logic (camelCase.js, useXxx)
    router/         # Vue Router config
    theme/          # PrimeVue preset (preset.js)
    styles/         # Global CSS tokens + PrimeVue overrides (main.css)
  tests/            # mirrors components/composables/stores/utils/views
docs/               # Configuration, database, API and integration guides
infrastructure/
  docker/           # Postgres + NocoDB containers (+ optional Redis cache profile)
  ecosystem.config.js  # PM2 production config
dist/               # Vite build output (gitignored)
```

## Stack & Toolchain

- **Frontend**: Vue 3 (Composition API, `<script setup>`), Vite 7, PrimeVue 4, Pinia, Tailwind CSS 4, Chart.js
- **Backend**: Node.js 20.19+/22.12+ (CI 20.x/22.x), Express, Winston logging, express-rate-limit
- **Database**: NocoDB (REST API over Postgres) - NOT a traditional ORM
- **Auth**: Firebase Admin SDK (backend), Firebase Client SDK (frontend)
- **Test**: Mocha + Sinon (backend), Vitest + Vue Test Utils (frontend)
- **Lint**: ESLint (JS/Vue/JSON), Stylelint (CSS), Markdownlint
- **Deep Clean**: Knip (unused exports/files), Depcheck (unused dependencies)
- **Hooks**: Husky pre-commit runs `lint-staged`

## Critical Commands

```bash
# Dev (requires Docker infrastructure running)
pnpm run dev                    # Backend with nodemon
pnpm vite                       # Frontend dev server (port 5173)

# Testing
pnpm test                       # Backend (Mocha)
pnpm run test:ui                # Frontend (Vitest)

# Build & Quality
pnpm run build                  # Vite build (outputs to dist/)
pnpm run lint:all               # All linters (JS/Vue/CSS/MD/JSON)
pnpm run lint:js                # ESLint only
pnpm run lint:css               # Stylelint only
pnpm run lint:md                # Markdownlint only
pnpm run lint:json              # JSON lint only
pnpm exec eslint '**/*.{js,mjs,vue}' --fix      # Auto-fix JS
pnpm exec stylelint 'frontend/src/**/*.css' --fix  # Auto-fix CSS
pnpm run lint:unused            # Find unused exports/files (Knip)
pnpm run lint:deps              # Find unused dependencies (depcheck)
pnpm run analyze                # Run both Knip + depcheck

# Database (bundled Docker stack; or point .env at an existing NocoDB/Postgres)
cd infrastructure/docker && docker compose --env-file ../../.env up -d  # Start Postgres+NocoDB
pnpm run db:setup               # Create tables in NocoDB
pnpm run db:seed -- <USER_ID>   # Seed dummy data
pnpm run db:check -- <USER_ID>  # Diagnostic check

# Production
pnpm run pm2:start              # Start with PM2
pnpm run pm2:logs               # View logs
```

## Mandatory Code Conventions

- **Backend files**: `camelCase.js`
- **Vue components**: `PascalCase.vue`, directories `PascalCase/`
- **Views**: Suffix `View` (e.g., `DashboardView.vue`)
- **Composables**: Prefix `use` (e.g., `useFinance.js`)
- **Global constants**: `SCREAMING_SNAKE_CASE`
- **Functions**: Arrow functions (`=>`) preferred
- **Async**: `async/await` ONLY. Never `.then()` chaining
- **Vue**: `<script setup>` syntax mandatory for new components
- **Semicolons**: Match surrounding code (repo JS/Vue files predominantly use semicolons)
- **Vars**: `const` > `let`, never `var`

## Architecture Rules

1. **Service Layer REQUIRED**: Complex logic goes in `backend/services/`, not controllers. Controllers handle HTTP only.
2. **No Direct API Calls**: Frontend MUST use `frontend/src/services/api.js` abstractions. Never `fetch` or `axios` directly.
3. **Request Cancellation**: Use `AbortController` for cancellable requests (rapid UI interactions like filters/search). Pass `controller.signal` via api.js.
4. **Error Handling**: Wrap backend controllers in `catchAsync` utility. Use `AppError` class for operational errors.
5. **NocoDB Pattern**: All DB access via `backend/services/nocodbService.js` (low-level adapter). Domain services import it.
6. **Auth**: Use `authMiddleware.authenticateToken` in route definitions. Never manual token verification in controllers.
7. **Theme changes**: Route all theme updates through `settingsStore.setTheme()`; use theme tokens/preset for styling. See the UI & Design System section below.

## UI & Design System

- **Warm theme tokens**: Colors come from CSS custom properties in `frontend/src/styles/main.css`, mirrored by `FinTrackPreset` in `frontend/src/theme/preset.js`. Never hardcode slate/blue palettes or raw hex colors in components or charts.
- **Theme lifecycle**: `frontend/src/stores/settings.js` persists `themePreference` in `localStorage` (`light` / `dark` / `system`), toggles `.dark` on `<html>`, and listens for OS changes in `system` mode. `frontend/index.html` applies the stored theme before Vue mounts to avoid a flash. The top-nav button toggles explicit light/dark; Settings retains System.
- **Shared UI & a11y**: Prefer `components/Shared/` (`PageShell`, `PageHeader`, `StatCard`, `EmptyState`, `AppChart`). Dialogs use `min(<size>, calc(100vw - 2rem))`; mobile touch targets are at least 44px; icon buttons need `aria-label` and focus-visible styles; charts expose accessible labels and empty states.
- **Charts**: `utils/charts.js` reads `--chart-*` CSS tokens and `utils/ChartComponent.js` observes `.dark` mutations to re-render on theme changes.

## Environment & Secrets

- Copy `.env.example` → `.env` and fill values
- **Required (backend)**: `FIREBASE_SERVICE_ACCOUNT_KEY_JSON` (service account JSON contents or base64 encoding; no file-path support) and NocoDB connection: `NOCODB_API_URL` (base URL only, no `/api/v1` suffix), `NOCODB_API_TOKEN`, `NOCODB_PROJECT_ID`, and the 9 `*_TABLE_ID` values printed by `db:setup`
- **Frontend Firebase**: `REACT_APP_FIREBASE_*` client config (API key, auth domain, project ID, app ID; optional measurement ID) is read by the backend and served through `/api/firebase-config`
- **NocoDB defaults**: `SALARY_CATEGORY_ID` (default `10`) and `SPENDING_CATEGORY_TYPE` (default `spending`) can be overridden if your schema differs
- **Bundled Docker stack only**: `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `NC_AUTH_JWT_SECRET` are read by `infrastructure/docker/docker-compose.yml`, not by the app at runtime. An optional Redis service is available under the `cache` Compose profile.
- **Optional**: cloud AI (`AI_*`), Telegram (`TELEGRAM_*`, including `TELEGRAM_POLLING` and `TELEGRAM_STORE_PATH`), SMTP (`SMTP_*`), and performance/caching tuning (`NOCODB_TIMEOUT_MS`, `NOCODB_RESOLVE_IP`, `RESPONSE_CACHE_TTL_MS`, `CACHE_BACKEND` (`memory` default / `redis` / `none`), `REDIS_URL`, `CACHE_KEY_PREFIX`); documented in `.env.example` and `docs/CONFIGURATION.md`; the app degrades gracefully when unset.
- **Reverse proxy**: set `TRUST_PROXY` only when deployed behind a trusted proxy so rate limiting sees real client IPs
- **NEVER commit**: `.env`, `.env.backup-*`, service account JSON, API keys, Telegram bot token/webhook secret, SMTP password, and any local certificate/path overrides
- Firebase project association: `firebase use --add`

## Testing & Verification Protocol

After ANY code change, run:

```bash
pnpm test                       # Backend tests (Mocha)
pnpm run test:ui                # Frontend tests (Vitest)
pnpm run lint:all               # All linters
```

If frontend modified, also verify:

```bash
pnpm run build                  # Must exit 0
```

**Auto-fix before manual fixes**: Always run `eslint --fix` and `stylelint --fix` before addressing lint errors manually.

### Backend Health Check (if backend modified)

Run `pm2 logs --nostream`. Success: no "Error", "failed", "crashed", or "unhandledRejection" in output.

**Failure protocol**: Fix, retry up to 3 times total. After 3 failures, **revert all changes** and report.

## TDD Workflow (Mandatory for New Features)

1. **Red**: Write failing test defining desired behavior
2. **Green**: Write minimum code to make test pass
3. **Refactor**: Improve code while keeping tests green

**Backend tests**: Mocha + Sinon in `backend/tests/`. Use Node.js `assert`.
**Frontend tests**: Vitest + Vue Test Utils.

**Test Setup**: Global mocks in `frontend/tests/setup.js`:

- `localStorage` - Required because `settings.js` store accesses it on import
- `matchMedia` - Required for theme detection tests

New backend features in `controllers/` or `services/` MUST have corresponding tests. New frontend behavior in `components/`, `stores/`, `composables/`, or `utils/` should add/update Vitest specs under `frontend/tests/` (mirrored path where practical).

## Key File Locations

- API base: `frontend/src/services/api.js`; state-aware instance (`useApi`): `frontend/src/services/apiInstance.js`; Firebase client: `frontend/src/services/firebase.js`
- CSV import parser: `frontend/src/utils/csvImport.js`
- NocoDB adapter: `backend/services/nocodbService.js`
- Cache store (memory/redis/none, versioned keys): `backend/services/cacheStore.js`; response cache middleware: `backend/middleware/responseCache.js`; rate limiter wrapper: `backend/middleware/rateLimiter.js`
- Advisory/anomaly pipeline: `backend/services/intelligenceService.js`, `backend/services/anomalyService.js`, `backend/services/cashFlowService.js`
- AI layer: `backend/services/aiService.js` (+ context helpers in `backend/services/aiContextService.js`; optional cloud AI, graceful fallback)
- Finance Assistant: `frontend/src/components/Ai/FinanceAssistant.vue` (floating chat widget + consent gate)
- Telegram bot: `backend/services/telegramService.js` (+ link store `backend/services/telegramStore.js`)
- Auth middleware: `backend/middleware/authMiddleware.js`
- Error classes: `backend/utils/AppError.js`, `catchAsync` in `backend/utils/catchAsync.js`
- Logger config: `backend/config/logger.js`
- Env config: `backend/config/env.js`
- Theme preset: `frontend/src/theme/preset.js`; global tokens/overrides: `frontend/src/styles/main.css`
- Shared UI components: `frontend/src/components/Shared/` (`PageShell`, `PageHeader`, `StatCard`, `EmptyState`, `AppChart`)
- Theme store: `frontend/src/stores/settings.js` (`themePreference`, `applyTheme`, `setTheme`)
- Onboarding draft helper: `frontend/src/utils/onboardingDraft.js` (`fintrack:onboardingDraft`)
- Starter categories: `frontend/src/components/Onboarding/starterCategories.js` + `backend/config/defaultCategories.js` (keep in sync, 11 entries each)
- Chart helpers: `frontend/src/utils/charts.js`, `frontend/src/utils/ChartComponent.js`
- Frontend entry: `frontend/src/main.js`
- Router: `frontend/src/router/index.js`

## CI/CD Constraints (from `.github/workflows/ci.yml`)

- Node versions: 20.x, 22.x (Vite 7 requires 20.19+/22.12+)
- Uses `pnpm install --frozen-lockfile`
- Required env vars mocked in CI (Firebase service account + client config, NocoDB table IDs, SMTP)
- Pipeline order: install → lint:all → test → test:ui → build

## Known Design Choices & Intentional Trade-offs

The following are deliberate architectural decisions. If a future audit flags them as bugs, verify against this section before treating them as defects.

### PrimeVue Vendor Chunking (P2-14)

`vite.config.mjs` bundles all PrimeVue dependencies (`primevue`, `@primevue`, `primeicons`) into a single `vendor-primevue` chunk via `manualChunks`. This is an **intentional bundling strategy** — not a bug or performance defect. Per-component tree-shaking is already applied at import level (each view imports from `primevue/xxx`). The ~980 kB ungzipped chunk (≈200 kB gzip) is accepted as a trade-off for simpler caching and fewer HTTP requests.

### Token Refresh (P2-13)

`frontend/src/stores/auth.js` uses the cached Firebase token (`getIdToken(false)`) for normal API calls. `authenticatedRequest` in `frontend/src/services/api.js` retries once with a forced refresh (`getIdToken(true)`) when a request returns 401. This replaces the previous per-call forced refresh: it keeps stale-token recovery while avoiding a Firebase network round-trip on every request.

### Knip False Positives (P2-20)

Knip (`pnpm run lint:unused`) flags some exports that are **internally-used utilities**, not dead code. For example, `getFirebaseApp` in `firebase.js` is consumed by `getFirebaseAuth` and `getFirebaseAnalytics` (both exported). Before deleting any Knip-reported unused export, verify internal references within the same module. Do not blindly delete exports flagged by automated tools.

### Response Caching & Shared Redis Backend

Read-heavy authenticated GET endpoints are cached per user through `backend/services/cacheStore.js` (`CACHE_BACKEND=memory` default, `redis` shared across instances, `none` disables). Cache keys include global + per-user version counters bumped by `invalidateUserCache` after any successful mutation (authenticated → user version, unauthenticated webhooks → global version); category caches use the same store with a category version. The Redis backend uses `redis` + `rate-limit-redis` and falls back to in-memory/uncached behavior if unavailable. API responses send `Cache-Control: private, no-cache`; the frontend fetch layer uses `cache: 'no-store'`, a 30 s per-token GET cache with in-flight dedupe, and clears on mutations/BroadcastChannel/focus. NocoDB reads should use `getAllRecords()` (a single NocoDB page is capped at 1 000 rows) with `fields` projections for hot paths; the advisory endpoint fetches transactions once and reuses them for anomalies, missing entries, and forecast, and the Dashboard lazy-loads inactive tabs.

### Rate Limiting (express-rate-limit)

Every router uses `express-rate-limit` rather than custom middleware because GitHub CodeQL's `js/missing-rate-limiting` query only recognizes supported libraries. Keep the library and per-route-group limits when adding routes. Trust proxy is opt-in via `TRUST_PROXY` (`backend/app.js`); leave it empty when exposed directly. Limiter and API/category caches use in-memory stores per process by default; set `CACHE_BACKEND=redis` + `REDIS_URL` to share versioned caches and the rate-limit store across instances (fallback to memory/`none` when unavailable).

### Cloud AI Only (Optional)

AI features are cloud-only (OpenAI-compatible `/chat/completions` via built-in `fetch`; no local model tier) and require `AI_API_KEY` plus `AI_FEATURES_ENABLED` not set to `false`. When AI is disabled or a call fails, features fall back to deterministic rules or return `503`. Keep the key server-side, keep PII redaction (`aiService.redactSensitive`), the per-user monthly cap (`AI_MONTHLY_CALL_LIMIT`, default 200), and the frontend consent gate in `FinanceAssistant.vue`. Do not add AI SDK dependencies unless needed.

### Theme & Design System (Warm Stone/Terracotta)

The UI uses a warm stone/sand + terracotta palette shared by `frontend/src/theme/preset.js` (PrimeVue preset) and `frontend/src/styles/main.css` (CSS custom properties), switched via the `.dark` class on `<html>`. `frontend/index.html` applies the stored `themePreference` before Vue mounts to avoid a flash; the nav bar has a quick light/dark toggle next to Settings/profile (44px touch target on mobile), while Settings keeps the Light/Dark/System selector. Keep preset colors and CSS tokens in sync, and use `--chart-*` tokens for charts (`ChartComponent.js` observes theme changes). Do not reintroduce hardcoded slate/blue colors.

### Finance Assistant Floating Widget

`FinanceAssistant.vue` is a floating launcher + anchored chat panel (not a modal), usable on desktop and mobile. The display name lives in the `ASSISTANT_NAME` constant and is mirrored by the backend prompt; AI use is gated by an explicit consent card and requests go through `useApi()`. The old "Ask FinTrack" name and modal were intentionally replaced—avoid reintroducing them.

### Onboarding Draft Persistence

The onboarding wizard persists `{ uid, step, currency, monthlyIncome }` to `sessionStorage` under `fintrack:onboardingDraft` via `frontend/src/utils/onboardingDraft.js`, scoped to the signed-in user and cleared on completion. It is intentionally client-only (no NocoDB/API record) so mid-wizard refresh works. `frontend/src/components/Onboarding/starterCategories.js` (11 starter categories) mirrors `backend/config/defaultCategories.js`; update both together.

## Common Gotchas

1. **Vite root is `frontend/`** - paths in vite.config.mjs are relative to this
2. **Build output goes to `dist/`** at root, not frontend/dist
3. **NocoDB**: The bundled stack runs in Docker on 8080, but the app connects to `NOCODB_API_URL` (base URL only; no `/api/v1` suffix) and requires NocoDB to be healthy before startup. NocoDB 2026.12+ compatibility is intentional: read columns from table metadata `.columns` (the old `/columns` GET was removed), create relations with `POST /api/v2/meta/tables/:id/columns` (`uidt: 'LinkToAnotherRecord'`), use `Decimal` (not bigint `Number`) for money columns, and use `(field,is,null)` for null filters. Table name `bank_statments` is spelled that way in the live schema—do not "fix" it. NocoDB caps a single records page at 1 000 rows; use `getAllRecords()` (paginated) and the `fields` query parameter for complete or hot result sets.
4. **Lint-staged runs on pre-commit** - but don't rely on it; lint before committing
5. **Financial calculations**: Use net sum (pos + neg), not absolute values. Use `frontend/src/utils/installmentCalculator.js` for precision.
6. **AbortController**: Required for rapid-fire requests (filters, search) to prevent race conditions.
7. **Rate limiting**: all routers use `express-rate-limit` (CodeQL requires a recognized library). Stores are in-memory per process by default; set `CACHE_BACKEND=redis` + `REDIS_URL` for the shared Redis rate-limit store, and set `TRUST_PROXY` behind proxies.
8. **Uploads**: CSV uploads are limited to 10 MB in `backend/middleware/uploadMiddleware.js` (matches the import dialog UI).
9. **Theme tokens**: avoid raw hex/slate/blue colors; keep `styles/main.css` tokens and `theme/preset.js` in sync, and use `settingsStore.setTheme()` for theme changes.
10. **Markdown lint hang**: `pnpm run lint:md` can hang on the quoted `'**/*.md'` glob in some local environments; lint changed files directly with `pnpm exec markdownlint <files>`. CI still runs `pnpm run lint:all`.
