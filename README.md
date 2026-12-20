# FinTrack - Smart Financial Tracker

[![License](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](https://opensource.org/licenses/Apache-2.0)
[![Vue](https://img.shields.io/badge/Vue.js-3.x-4fc08d.svg)](https://vuejs.org/)
[![Vite](https://img.shields.io/badge/Vite-7.x-646cff.svg)](https://vitejs.dev/)
[![CI](https://github.com/niyazmft/financial_tracker/workflows/CI/badge.svg)](https://github.com/niyazmft/financial_tracker/actions)
[![CodeQL](https://github.com/niyazmft/financial_tracker/workflows/CodeQL/badge.svg)](https://github.com/niyazmft/financial_tracker/actions)

FinTrack is a comprehensive, modern personal finance management application. Built with **Vue 3** and **Node.js**, it tracks income and spending, forecasts cash flow, manages budgets, installments and subscriptions, and turns your data into plain-language insights — all in one place.

## 📚 Table of Contents

<!-- markdownlint-disable MD051 -->
- [Quick Start](#-quick-start)
- [Features](#-features)
- [Core Concepts](#-core-concepts)
- [Architecture & Dependencies](#-architecture--dependencies)
- [Development & Testing](#-development--testing)
- [Documentation](#-documentation)
- [Security](#-security)
- [Contributing](#-contributing)
- [Credits](#-credits)
- [License](#-license)
<!-- markdownlint-enable MD051 -->

## ⚡ Quick Start

**Requirements:** Node.js **20.19+** or **22.12+**, pnpm **10.32.1**, Docker & Docker Compose, and a Firebase project.

```bash
# Clone and install
git clone https://github.com/niyazmft/financial_tracker.git
cd financial_tracker
pnpm install

# Configure environment (Firebase + NocoDB)
cp .env.example .env
# Edit .env with your credentials

# Start PostgreSQL + NocoDB
cd infrastructure/docker && docker compose --env-file ../../.env up -d && cd ../..

# Create NocoDB tables, then copy the printed table IDs into .env
pnpm run db:setup

# Start the API (port 3000)
pnpm run dev

# In a second terminal, start Vite with hot reload (port 5173)
pnpm vite
```

**Open:** [http://localhost:5173](http://localhost:5173) (dev) — or run `pnpm run build` and open [http://localhost:3000](http://localhost:3000).

For full setup instructions, environment variables, and troubleshooting, see [docs/CONFIGURATION.md](docs/CONFIGURATION.md).

## 🚀 Features

### Tracking & planning

- **Centralized Dashboard**: unified view of your financial health with interactive balance forecasting.
- **Transaction Management**: filtering, categorization, editing, and CSV/JSON import.
- **Resilient CSV Import**: detects delimiters, Turkish/English headers, encodings (UTF-8, UTF-16, Windows-1254) and TR/EU/US number/date formats; reviewable column mapping; per-row error reporting instead of failing the whole file.
- **Budget Manager**: monthly targets per category with real-time progress tracking and suggestions from your last 3 months of spending.
- **Installment Plans**: long-term payment schedules with automatic generation and rebalancing; Upcoming Payments groups cards by month with per-month totals and collapsible month headers.
- **Subscription Tracker**: recurring payments with smart suggestions from your transaction history.
- **Guided Onboarding & Starter Categories**: 4-step walkthrough; 11 starter categories are provisioned automatically for new accounts.
- **Demo Data**: sample transactions from onboarding (or API) that can be removed in one click from Settings.
- **Light, Dark & System Themes**: warm stone/terracotta design with a one-click light/dark toggle in the top navigation, System mode in Settings, and theme-aware charts and components.

### Insights & automation

- **Plain-Language Insights**: a "Money at a glance" advisory covering projected dips, one-time anomalies, and long-term outlook, with confidence bands on the forecast.
- **Actionable Risk Alerts**: forecast warnings and spending anomalies suggest next steps (review a category, set a budget, check installments).
- **Anomaly Detection**: compares recent spending against your historical average per category.
- **Intelligent Tagging**: custom rules that categorize transactions automatically during import.
- **Spending Analysis & Reports**: category breakdowns, YoY trends, CSV export, and print support.

### Optional integrations & protection

- **Optional Cloud AI**: bring an OpenAI-compatible API key for the floating **Finance Assistant** chat widget (with consent gate), CSV mapping/category suggestions, budget drafting, expense parsing, and AI-refined advisories. Falls back to deterministic rules when AI is not configured.
- **Telegram Bot**: log expenses with `/add` or plain text, ask questions with `/ask`, and get a 30-day `/summary`.
- **Transactional Email**: welcome messages and password resets (Ethereal is used in development when SMTP is unset).
- **Secure Auth & Analytics**: Firebase Authentication for sign-up/sessions and Firebase Analytics.
- **Performance & Caching**: cached Firebase tokens with automatic 401 refresh retry, deduplicated GET requests, and versioned per-user API response caching with an optional Redis backend (`CACHE_BACKEND=redis`) for multi-instance deployments.
- **Built-in Protections**: per-IP rate limiting on every route group (optional shared Redis store), input validation, domain-restricted image proxy, and explicit `TRUST_PROXY` support.

## 📖 Core Concepts

- **Onboarding & starter categories**: on first login a 4-step wizard captures currency/income preferences, previews the 11 starter categories created for the account, and offers CSV import, sample data, or skip. Re-run it from **Settings → Run setup again**.
- **Demo data**: loading sample data adds a few months of transactions from `Demo Bank` (reference prefix `DEMO-`); **Settings → Remove sample data** deletes only those records.
- **Categorization & tagging**: categories are typed `earning`, `spending`, or `saving`; custom tagging rules are applied automatically during import.
- **Appearance**: light/dark/system themes share the warm stone/terracotta palette; the top-nav button toggles light/dark directly while **Settings** retains the System option. Preference is stored in `localStorage`.
- **Budgets, forecast & anomalies**: budgets track spending per category for a date range; the forecast averages `earning` transactions from the last 6 months; anomalies compare the last 30 days against a 90-day baseline.
- **Optional AI & Telegram**: both are opt-in; setup, commands, guardrails, and behavior are documented in [docs/INTEGRATIONS.md](docs/INTEGRATIONS.md).

## 🏗️ Architecture & Dependencies

- **Frontend**: Vue 3 (Composition API, `<script setup>`), Vite 7, Pinia, PrimeVue 4, Tailwind CSS 4, Chart.js.
- **Design System**: PrimeVue 4 preset (`frontend/src/theme/preset.js`) aligned with warm stone/sand + terracotta CSS tokens (`frontend/src/styles/main.css`) for light and dark themes.
- **Backend**: Node.js, Express.js (REST API), Winston, `express-rate-limit`, Multer, optional Redis-backed shared cache/rate limiting.
- **Data Layer**: NocoDB (REST API over PostgreSQL); DB access goes through `backend/services/nocodbService.js`, domain logic in `backend/services/`.
- **Authentication & Analytics**: Firebase Admin SDK (backend), Firebase Client SDK (frontend).
- **Optional Integrations**: OpenAI-compatible cloud AI, Telegram Bot API, SMTP (Nodemailer + Handlebars).
- **Infrastructure**: Docker Compose (PostgreSQL + NocoDB; optional `cache` profile for Redis) and PM2 (`infrastructure/`).

Architectural rules, conventions, and intentional trade-offs are documented in [AGENTS.md](AGENTS.md).

## 🛠️ Development & Testing

```bash
# Install dependencies
pnpm install

# Backend (port 3000)
pnpm run dev

# Frontend dev server with hot reload (port 5173, proxies /api to :3000)
pnpm vite

# Tests and quality checks
pnpm test                       # Backend (Mocha)
pnpm run test:ui                # Frontend (Vitest)
pnpm run lint:all               # ESLint, Stylelint, Markdownlint, JSON lint
pnpm run analyze                # Knip (unused exports/files) + Depcheck (unused dependencies)
pnpm run build                  # Production build (outputs to dist/)

# Production (PM2)
pnpm run pm2:start
pnpm run pm2:logs
```

Database utilities (`db:setup`, `db:seed -- <USER_ID>`, `db:check -- <USER_ID>`) are documented in [docs/DATABASE.md](docs/DATABASE.md). The contribution workflow is in [CONTRIBUTING.md](CONTRIBUTING.md).

## 📚 Documentation

| Document | Contents |
| --- | --- |
| [docs/CONFIGURATION.md](docs/CONFIGURATION.md) | Prerequisites, environment variables, NocoDB/Firebase setup, dev and production workflow, troubleshooting |
| [docs/DATABASE.md](docs/DATABASE.md) | NocoDB table schemas, automatic setup, seed and diagnostic scripts, demo data |
| [docs/API.md](docs/API.md) | REST API route groups, authentication, response caching, rate limits |
| [docs/INTEGRATIONS.md](docs/INTEGRATIONS.md) | Optional cloud AI, Telegram bot, SMTP email |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Development workflow, coding standards, testing, pull requests |
| [AGENTS.md](AGENTS.md) | Architecture rules, conventions, and design decisions |
| [CHANGELOG.md](CHANGELOG.md) | Sürüm geçmişi (Türkçe) |
| [SECURITY.md](SECURITY.md) | Vulnerability reporting and security policy |

AI agents and assistants should start with [AGENTS.md](AGENTS.md), which covers repo-specific coding standards, commands, and verification protocols.

## 🔒 Security

For vulnerability reporting, see [SECURITY.md](SECURITY.md). FinTrack uses:

- ✅ Secret scanning and Dependabot security updates
- ✅ CodeQL analysis and protected branches with required reviews
- ✅ Per-IP rate limiting on all API route groups (`express-rate-limit`), optionally backed by a shared Redis store, with opt-in `TRUST_PROXY` support
- ✅ Per-user versioned response caching invalidated on mutations, plus cached Firebase tokens with 401 refresh retry
- ✅ Input validation, IDOR ownership checks, and a domain-allowlisted profile-image proxy
- ✅ Optional cloud AI with server-side keys, PII redaction, consent gate, and monthly usage caps
- ✅ Telegram webhook secret validation and expiring one-time link codes

## 🤝 Contributing

Contributions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for the development workflow and coding standards, [AGENTS.md](AGENTS.md) for architecture rules, and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) before participating.

Quick checklist for contributors:

1. Fork the repository and create a feature branch.
2. Run `pnpm test`, `pnpm run test:ui`, `pnpm run lint:all`, and `pnpm run build`.
3. Commit using Conventional Commits and open a pull request.

## 💎 Credits

- **[Gemini CLI](https://github.com/google-gemini/gemini-cli)**: autonomous coding, refactoring, and project management.
- **[Google Stitch](https://stitch.withgoogle.com/)**: visual design and UI components.

## 📄 License

This project is licensed under the **Apache License 2.0**. See the [LICENSE](LICENSE) and [NOTICE](NOTICE) files for details.
