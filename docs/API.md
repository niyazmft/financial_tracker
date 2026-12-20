# API Endpoints

The FinTrack backend provides a RESTful JSON API. Full route definitions live under `backend/routes/`; this page summarizes the route groups, authentication, and rate limits. For server configuration see [CONFIGURATION.md](CONFIGURATION.md) and for integration setup see [INTEGRATIONS.md](INTEGRATIONS.md).

All endpoints require a Firebase ID token (`Authorization: Bearer <token>`) unless marked public.

## Transactions & Imports

- `GET /api/transactions` — list transactions with filtering.
- `GET /api/transactions/stats`, `GET /api/transactions/:id` — statistics and single transaction.
- `POST /api/transactions`, `PUT /api/transactions/:id`, `DELETE /api/transactions/:id` — create, update, delete.
- `POST /api/transactions/import` — upload a CSV (`multipart/form-data`, field `csvFile`, up to 10 MB). Non-atomic: valid rows are imported; invalid rows are returned in `validationErrors`/`importErrors`.
- `POST /api/transactions/import-json` — JSON import (applies tagging rules).

## Budgets, Forecast, Anomalies & Reports

- `GET /api/budgets/active` — active budgets; `POST /api/proxy/budgets`, `PATCH`/`DELETE /api/proxy/budgets/:id` — manage budgets.
- `GET /api/cash-flow-forecast` — 30-day balance projection with confidence bands; `GET /api/proxy/cash-flow-warnings` — forecast warnings.
- `GET /api/anomalies` — detected spending anomalies; `GET /api/anomalies/advisory` — plain-language financial health advisory (AI-refined when configured).
- `GET /api/salary/last-month`, `GET /api/salary/custom-range` — earnings summaries.
- `GET /api/spending/monthly-data`, `GET /api/spending/categories` — spending trends and category breakdown.

## Categories, Items, Installments & Goals

- `GET /api/nocodb/categories`, `GET /api/nocodb/categories/types`, `POST /api/nocodb/categories`, `PATCH`/`DELETE /api/nocodb/categories/:id`.
- `POST /api/nocodb/items`, `PATCH`/`DELETE /api/nocodb/items/:id`, `POST /api/nocodb/installments`.
- `GET /api/installments`, `PATCH /api/installments`, `PATCH /api/installments/batch`, `DELETE /api/installments/:id`, `POST /api/installment-plans`.
- `GET`/`POST /api/subscriptions`, `PATCH`/`DELETE /api/subscriptions/:id`.
- `GET`/`POST /api/savings-goals`, `PATCH`/`DELETE /api/savings-goals/:id`.
- `GET`/`POST /api/tagging-rules`, `PATCH`/`DELETE /api/tagging-rules/:id`.

## User, Settings & Utilities

- `GET /api/firebase-config` (public), `GET /api/user-settings`, `PUT /api/user-settings`.
- `POST /api/send-welcome-email`, `POST /api/request-password-reset` (public), `GET /api/proxy/monthly-income-estimate/recalculate`.
- `GET /api/proxy/image?url=...` (public; allowlisted Google user-content domains only).
- `POST /api/log-error` — client error logging.

## Cloud AI (Optional)

Requires `AI_API_KEY`; `/api/ai/ask` and `/api/ai/csv-mapping` return `503` when AI is not configured, while the other helpers fall back to deterministic rules. Rate-limited to 60 requests per 15 minutes.

- `GET /api/ai/status` — `{ enabled, model, usage }` with the caller's monthly usage.
- `POST /api/ai/ask` — `{ question }` → answer based on a redacted spending context.
- `POST /api/ai/csv-mapping` — suggest a CSV header → field mapping.
- `POST /api/ai/suggest-categories` — suggest categories for transaction descriptions (falls back to tagging rules with `method: "rules"`).
- `POST /api/ai/budget-draft` — suggest monthly budgets from recent spending (falls back to calculated values with `method: "calculated"`).
- `POST /api/ai/parse-expense` — parse free text into `{ amount, date, description, categoryName }`.

## Telegram Bot (Optional)

- `POST /api/telegram/webhook` (public) — Telegram update endpoint; validated with `X-Telegram-Bot-Api-Secret-Token` when `TELEGRAM_WEBHOOK_SECRET` is set.
- `GET /api/telegram/status`, `POST /api/telegram/link-code`, `DELETE /api/telegram/link` — authenticated link management.

## Demo Data

- `POST /api/demo-data` — seed sample transactions.
- `DELETE /api/demo-data` — remove only demo transactions.

## Response Caching

Read-heavy authenticated GET endpoints are cached per user in the shared cache store (`CACHE_BACKEND=memory` by default, `redis` shared across instances, `none` disables caching) with a configurable TTL (`RESPONSE_CACHE_TTL_MS`, default 45 s). Cached responses include `X-Cache: HIT|MISS` and `Cache-Control: private, no-cache`; the browser fetch layer also uses `cache: 'no-store'`. Any successful mutation bumps a per-user (or global, for unauthenticated webhooks such as Telegram) version key, invalidating affected responses across all instances when Redis is enabled. `/api/anomalies/advisory` already includes the anomaly list, so clients can reuse it instead of calling `/api/anomalies` separately.

## Rate Limits

All route groups are rate-limited per client IP with `express-rate-limit` over a 15-minute window; excess requests receive HTTP `429` with `{ "status": "error", "message": "Too many requests, please try again later." }`. Each group has its own counter; counters are in-memory per process by default and use a shared Redis store (`rate-limit-redis`) when `CACHE_BACKEND=redis` and `REDIS_URL` are configured (with automatic fallback to memory):

| Scope | Limit (requests / 15 min) |
| --- | ---: |
| General API route groups | 300 |
| Transaction imports (`/import`, `/import-json`) | 10 |
| Password reset requests | 5 |
| Cloud AI endpoints | 60 |
| Demo data seed/clear | 30 |
| Installment plan creation | 60 |
| Client error logging (`/api/log-error`) | 50 |
| Telegram routes (webhook + link management) | 300 |
| SPA fallback / unmatched routes | 600 |

Set `TRUST_PROXY=1` (or the hop count) when deployed behind a reverse proxy so limits key on the real client IP; see [CONFIGURATION.md](CONFIGURATION.md#environment-variables).
