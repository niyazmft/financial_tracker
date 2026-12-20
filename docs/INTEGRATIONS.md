# Optional Integrations

FinTrack works without any of these integrations. Each is enabled through environment variables documented in `.env.example` and [CONFIGURATION.md](CONFIGURATION.md); endpoint details are in [API.md](API.md).

## Cloud AI (OpenAI-compatible)

AI features are **opt-in and cloud-only** (no local model tier). Set `AI_API_KEY` to any OpenAI-compatible chat-completions endpoint; when it is empty (or `AI_FEATURES_ENABLED=false`), AI helpers fall back to deterministic rules or report `enabled: false` from `GET /api/ai/status`.

### Configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `AI_API_KEY` | empty | API key; leaving it empty disables cloud AI. |
| `AI_BASE_URL` | `https://api.openai.com/v1` | OpenAI-compatible base URL (the app calls `/chat/completions`). |
| `AI_MODEL` | `gpt-4o-mini` | Model for richer tasks (answers, advisory, category suggestions). |
| `AI_CHEAP_MODEL` | `AI_MODEL` | Model for lighter tasks (CSV mapping, expense parsing, budget drafts). |
| `AI_MONTHLY_CALL_LIMIT` | `200` | Per-user monthly call cap. |
| `AI_FEATURES_ENABLED` | `true` | Set to `false` to keep AI disabled even if a key is present. |
| `AI_TIMEOUT_MS` | `20000` | Request timeout in milliseconds. |

### Features

- **Finance Assistant**: floating chat assistant available on authenticated pages; consent is requested before the first cloud request.
- **Budget suggestions**: "Suggest budgets from my spending" uses the last 3 months of spending, refined by AI when configured (calculated fallback otherwise).
- **Expense parsing**: free-text expenses (Telegram `/add` or plain text) use AI when available and fall back to a deterministic parser.
- **Dashboard advisory**: `intelligenceService` optionally rewrites the template advisory with AI, always falling back to the template if the call fails.
- **CSV helpers**: "Map with AI" and "Suggest categories with AI" in the import dialog; category suggestions fall back to local tagging rules.

### Guardrails

- The API key stays server-side only.
- Emails, IBAN/account strings, and long digit sequences are redacted before sending.
- Per-user monthly call cap via `AI_MONTHLY_CALL_LIMIT` (default 200), tracked in memory per process.
- Requests time out after `AI_TIMEOUT_MS` (default 20 s).
- `/api/ai/ask` and `/api/ai/csv-mapping` return `503` when AI is unconfigured; other helpers fall back to deterministic logic.

## Telegram Bot

Link a Telegram chat to a FinTrack account to log expenses and ask questions from chat. See [API.md](API.md#telegram-bot-optional) for endpoints.

### Setup

1. Create a bot with @BotFather and set `TELEGRAM_BOT_TOKEN` and `TELEGRAM_BOT_USERNAME`.
2. Expose the webhook at `POST /api/telegram/webhook` (recommended; set `TELEGRAM_WEBHOOK_SECRET` so Telegram sends the `X-Telegram-Bot-Api-Secret-Token` header), or set `TELEGRAM_POLLING=true` for local development.
3. In **Settings → Telegram Bot**, generate a 6-digit code (valid for 5 minutes) and send `/link CODE` to the bot.

### Commands

- `/link CODE` — connect the chat using a code from FinTrack → Settings → Telegram.
- `/add 240 groceries at Migros yesterday` — log a spending transaction; plain text from a linked chat is also treated as an expense.
- `/ask <question>` — ask about your data (requires cloud AI).
- `/summary` — spending and income for the last 30 days.
- `/unlink` — disconnect the chat.
- `/help` or `/start` — show available commands.

### Storage

Linked chats and link codes are stored in `backend/data/telegram-links.json` (gitignored). Set `TELEGRAM_STORE_PATH` to override the location.

## Email (SMTP)

Welcome messages and password resets are sent with Nodemailer + Handlebars templates (`backend/services/emailService.js`). Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and `SMTP_FROM`; when SMTP credentials are unset in development, Ethereal (fake SMTP) is used for testing.

## Shared Cache & Optional Redis

All integrations work with the default in-memory cache. Multi-instance deployments can share response/category caches and rate-limit counters by setting `CACHE_BACKEND=redis` + `REDIS_URL` (see [CONFIGURATION.md](CONFIGURATION.md)); if Redis is unavailable the app falls back to in-memory/uncached behavior. Telegram webhook writes are unauthenticated, so successful webhook mutations clear cached API responses globally to prevent stale data for linked users.
