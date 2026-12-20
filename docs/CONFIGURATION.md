# Configuration & Development Setup

This guide covers prerequisites, environment configuration, database setup, running the app locally, production deployment, and troubleshooting. See [../README.md](../README.md) for the project overview.

## Prerequisites

- Node.js **20.19+** or **22.12+** (CI runs 20.x and 22.x; Vite 7 requires one of these)
- pnpm **10.32.1** (required package manager, matches `packageManager` in `package.json`)
- Docker & Docker Compose (for PostgreSQL + NocoDB; optional Redis `cache` profile for shared caching)
- A Firebase Project (for Auth & Analytics)

## Environment Variables

Configuration lives in `.env` (copy `.env.example` for the full annotated list). Required values are Firebase and NocoDB; everything else is optional:

| Group | Variables | Description |
| --- | --- | --- |
| Core | `PORT`, `FRONTEND_URL`, `NODE_ENV`, `LOG_LEVEL`, `DEFAULT_CURRENCY`, `TRUST_PROXY` | Server and defaults. Set `TRUST_PROXY=1` when running behind one reverse-proxy hop so rate limiting sees real client IPs; leave empty when exposed directly. |
| NocoDB | `NOCODB_API_URL`, `NOCODB_API_TOKEN`, `NOCODB_PROJECT_ID`, `*_TABLE_ID` (9 tables), `SALARY_CATEGORY_ID`, `SPENDING_CATEGORY_TYPE` | Base URL only (e.g. `http://localhost:8080`; the app appends `/api/v2/...`). `db:setup` requires `NOCODB_PROJECT_ID`. Table IDs are printed by `pnpm run db:setup`. |
| Performance & caching (optional) | `NOCODB_TIMEOUT_MS`, `NOCODB_RESOLVE_IP`, `RESPONSE_CACHE_TTL_MS`, `CACHE_BACKEND`, `REDIS_URL`, `CACHE_KEY_PREFIX` | Optional tuning. `NOCODB_TIMEOUT_MS` default 15000 (GET requests retry once on timeout/network/5xx). `NOCODB_RESOLVE_IP` empty = normal DNS; set only for a broken DNS resolver (leave empty for standard/cloud setups). `RESPONSE_CACHE_TTL_MS` default 45000; 0 disables response caching. `CACHE_BACKEND` selects `memory` (default, per-process), `redis` (shared across instances via versioned keys and Redis-backed rate limiting), or `none` (disable caching). `REDIS_URL` is required for `redis` (e.g. `redis://localhost:6379` or `rediss://…`); `CACHE_KEY_PREFIX` defaults to `fintrack:`. If Redis is unreachable the app degrades gracefully to in-memory/uncached behavior. |
| PostgreSQL (Docker) | `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `NC_AUTH_JWT_SECRET` | Used by `infrastructure/docker/docker-compose.yml`. |
| Firebase | `FIREBASE_SERVICE_ACCOUNT_KEY_JSON`, `REACT_APP_FIREBASE_*` | Service account JSON (single-line JSON or base64 contents) and frontend client config served by `/api/firebase-config`. |
| Email (optional) | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Welcome emails and password resets; Ethereal is used in development when SMTP credentials are unset. |
| Cloud AI (optional) | `AI_API_KEY`, `AI_BASE_URL`, `AI_MODEL`, `AI_CHEAP_MODEL`, `AI_MONTHLY_CALL_LIMIT`, `AI_FEATURES_ENABLED`, `AI_TIMEOUT_MS` | OpenAI-compatible API. Empty `AI_API_KEY` disables AI with rule-based fallbacks; defaults: `gpt-4o-mini`, 200 calls/user/month, 20 s timeout. |
| Telegram (optional) | `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`, `TELEGRAM_WEBHOOK_SECRET`, `TELEGRAM_POLLING`, `TELEGRAM_STORE_PATH` | Webhook or long polling (`TELEGRAM_POLLING=true` for local dev); default store `backend/data/telegram-links.json`. |

## Installation

### 1. Clone the repository

```bash
git clone https://github.com/niyazmft/financial_tracker.git
cd financial_tracker
pnpm install
```

### 2. Configure the environment

```bash
cp .env.example .env
```

- Fill in your **Firebase** credentials and **NocoDB** connection settings (`NOCODB_API_URL`, `NOCODB_API_TOKEN`, `NOCODB_PROJECT_ID`; table IDs come from `db:setup`).
- Set `FIREBASE_SERVICE_ACCOUNT_KEY_JSON` to the service account JSON contents on a single line, or its base64 encoding. You can keep `service-account.json` in the repo root (gitignored) to generate the value, but the app does **not** read a file path from this variable.
- Associate your Firebase project if needed:

  ```bash
  firebase use --add
  ```

- Optional services (email, cloud AI, Telegram, reverse-proxy trust, shared Redis cache) can be left unset; see [INTEGRATIONS.md](INTEGRATIONS.md) and the table above.

### 3. Start infrastructure

Postgres and NocoDB run in Docker; the FinTrack app runs locally for rapid development.

```bash
cd infrastructure/docker
docker compose --env-file ../../.env up -d
cd ../..
```

`--env-file ../../.env` makes Compose read the Postgres credentials from the repository-root `.env`.

- **NocoDB Dashboard:** [http://localhost:8080](http://localhost:8080)
- **Optional Redis (shared cache / multi-instance):** `docker compose --env-file ../../.env --profile cache up -d` starts Redis on `127.0.0.1:6379`; then set `CACHE_BACKEND=redis` and `REDIS_URL=redis://localhost:6379` in `.env`. Leave `CACHE_BACKEND=memory` (default) for single-process deployments.

### 4. Set up the database

The automated setup script creates all tables, columns, and relationships in NocoDB:

1. Log in to NocoDB and create a new **Project/Base** (e.g., "FinTrack").
2. Get your **API Token** (My Settings → API Tokens) and **Base ID** (Project Settings).
3. Update `.env` with `NOCODB_API_TOKEN` and `NOCODB_PROJECT_ID`.
4. Run the setup script from the repository root:

   ```bash
   pnpm run db:setup
   ```

   *Note: If the script detects existing tables, it aborts to prevent data loss. Use `pnpm run db:setup -- --force` to override this safeguard.*

5. Copy the **Table IDs** printed by the script into `.env`.

See [DATABASE.md](DATABASE.md) for the full schema, seed scripts, and data diagnostics.

### 5. Start the application

Run the API and Vite dev server in two terminals from the repository root:

```bash
# Install dependencies (once)
pnpm install

# Terminal 1 — API on port 3000 (nodemon)
pnpm run dev

# Terminal 2 — Vite dev server with hot reload on port 5173 (proxies /api to :3000)
pnpm vite
```

- **FinTrack App (dev):** [http://localhost:5173](http://localhost:5173)
- **Production build:** `pnpm run build` writes to `dist/`; the API serves it at [http://localhost:3000](http://localhost:3000).

> **Note:** Ensure `.env` has the correct `NOCODB_API_TOKEN` after setting up your NocoDB account.

### Production deployment

For production, the app is configured for process management via **PM2** (`infrastructure/ecosystem.config.js`):

```bash
pnpm run pm2:start
pnpm run pm2:logs
```

PM2 provides process monitoring, automatic restart on crashes/reboots, background execution, centralized logs, and zero-downtime reload (`pm2 reload`).

For multiple app instances sharing cache and rate-limit state, set `CACHE_BACKEND=redis` with `REDIS_URL` (use `rediss://` with credentials for remote/TLS Redis); the default `memory` backend is per process. Set `RESPONSE_CACHE_TTL_MS=0` (or `CACHE_BACKEND=none`) to disable response caching; category caching falls back to direct reads when `CACHE_BACKEND=none`.

## Troubleshooting

- **NocoDB Connection Failed:** Ensure the `nocodb-app` container is healthy (`docker ps`) and that `.env` `NOCODB_API_URL` matches the Docker port as a base URL (default `http://localhost:8080` — the app appends `/api/v2/...`; do not include `/api/v1`). `db:setup` also needs `NOCODB_PROJECT_ID`.
- **Docker Paths:** All infrastructure files are located in `infrastructure/docker`. Commands should be run from that directory or use the absolute path.
- **Firebase Errors:** `FIREBASE_SERVICE_ACCOUNT_KEY_JSON` must contain the service account JSON itself (single-line JSON or base64-encoded JSON), not a file path. `service-account.json` in the repo root is gitignored and can be used to generate that value.
- **Port Conflicts:** If port 3000, 5173, or 5432 is taken, update `infrastructure/docker/docker-compose.yml`, your local env, or the Vite server config.
- **429 Too Many Requests:** Set `TRUST_PROXY=1` (or the proxy hop count) when the app runs behind a reverse proxy. By default counters are in-memory per process and reset on restart; set `CACHE_BACKEND=redis` + `REDIS_URL` to share the rate-limit store across instances.
- **Redis Connection Issues:** If `CACHE_BACKEND=redis` is set but Redis is unreachable, the app logs a warning and degrades to in-memory/uncached behavior instead of failing requests. Check `REDIS_URL`, credentials/TLS (`rediss://`) and network reachability; use `memory` or `none` when Redis is not desired.
- **Cached Responses / Freshness:** API GETs use versioned per-user caches and send `Cache-Control: private, no-cache`; the frontend fetches with `cache: 'no-store'` and clears its own cache after mutations. Any successful API mutation (including Telegram webhook writes) bumps the affected cache version, so stale responses are not served after writes. Direct out-of-band database edits are bounded by `RESPONSE_CACHE_TTL_MS` / the category cache TTL.
- **AI Features Unavailable:** `GET /api/ai/status` returns `enabled: false` when `AI_API_KEY` is empty or `AI_FEATURES_ENABLED=false`. AI is optional; the app falls back to rule-based behavior. For non-default providers set `AI_BASE_URL` and `AI_MODEL`.
- **Telegram Bot Not Responding:** Set `TELEGRAM_BOT_TOKEN` and `TELEGRAM_BOT_USERNAME`. For local development use `TELEGRAM_POLLING=true`; in production register `POST /api/telegram/webhook` and set `TELEGRAM_WEBHOOK_SECRET`. Link codes expire after 5 minutes.
