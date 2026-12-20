# Security Policy

## Supported Versions

| Version | Supported          |
| ------- | ------------------ |
| 1.0.x   | :white_check_mark: |

## Reporting a Vulnerability

We take security seriously. If you discover a security vulnerability within FinTrack, please help us fix it quickly and responsibly.

### How to Report

**Please DO NOT open a public issue** for security vulnerabilities. Instead:

1. **Email**: Send details to the repository owner at [contact via GitHub](https://github.com/niyazmft)
2. **Subject**: Use "[SECURITY] FinTrack Vulnerability Report" as the subject line
3. **Details**: Include:
   - A description of the vulnerability
   - Steps to reproduce the issue
   - Possible impact of the vulnerability
   - Any suggestions for remediation (if applicable)

### Response Timeline

- **Initial Acknowledgment**: Within 48 hours
- **Assessment**: Within 7 days
- **Fix Development**: Based on severity (critical: 30 days, high: 60 days)
- **Disclosure**: After fix is released, we will coordinate disclosure with you

### Scope

This security policy covers:

- Backend API vulnerabilities (Express.js, Node.js)
- Authentication/Authorization bypasses (Firebase)
- Data exposure or leakage
- Injection attacks (SQL via NocoDB, NoSQL)
- Cross-site scripting (XSS)
- Cross-site request forgery (CSRF)
- Insecure dependencies
- Configuration vulnerabilities
- Rate-limiting bypass or API abuse
- Server-side request forgery (profile image proxy, AI/Telegram integrations)

### Out of Scope

The following are generally not considered security issues:

- Social engineering attacks
- Physical access to user devices
- Issues requiring extensive user interaction
- Vulnerabilities in third-party services (Firebase, NocoDB) - please report to them directly

### Security Best Practices for Users

- Keep your Firebase credentials secure and never commit them
- Use strong passwords for your Firebase account
- Enable 2FA on your GitHub and Firebase accounts
- Keep dependencies updated (`pnpm audit`)
- Review code changes before deploying
- Never commit `.env`, AI API keys, SMTP passwords, or Telegram bot/webhook secrets; rotate any exposed secret immediately
- Set `TRUST_PROXY` only when running behind a trusted reverse proxy
- Use a strong `TELEGRAM_WEBHOOK_SECRET` when exposing the Telegram webhook publicly
- Never expose Redis publicly: the optional local Compose `cache` profile binds to `127.0.0.1` without authentication for local development. For shared or remote Redis use authentication and TLS (`rediss://` with credentials), or leave `CACHE_BACKEND=memory`/`none`
- Leave `NOCODB_RESOLVE_IP` empty unless your host DNS resolver is broken; it is an opt-in override for the `NOCODB_API_URL` hostname

## Security Measures in Place

- ✅ Automated dependency scanning (Dependabot)
- ✅ Secret scanning enabled
- ✅ CodeQL analysis for JavaScript/Vue
- ✅ Protected branches with required reviews
- ✅ Automated CI/CD with security checks
- ✅ Input validation on all API endpoints
- ✅ Firebase Authentication for secure access
- ✅ Per-IP rate limiting on all API route groups (`express-rate-limit`), optionally backed by Redis for multi-instance deployments
- ✅ Per-user versioned response caching invalidated on mutations, cached Firebase token reuse with 401 refresh retry, and request deduplication
- ✅ Domain-allowlisted profile-image proxy
- ✅ Optional cloud AI with server-side keys, PII redaction, user consent, and monthly usage caps
- ✅ Telegram webhook secret validation and expiring one-time link codes

## Acknowledgments

We appreciate the security research community's efforts in helping us maintain a secure project. Responsible disclosures will be acknowledged in our release notes (unless you prefer to remain anonymous).
