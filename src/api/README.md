# API — AI for Finance Courses

.NET 10 ASP.NET Core Minimal API: Dapper (Npgsql) data access, schema managed by DbUp
numbered SQL migrations.

## Running locally

Prerequisites: .NET 10 SDK and a PostgreSQL database (Neon or local).

1. **Configure.** ASP.NET Core reads environment variables; double underscore maps to a
   nested config section (e.g. `STRIPE__APIKEY` → `Stripe:ApiKey`). See `.env.example`
   for the full list of names — never put real values in the repo.
2. **Run.** `dotnet run` — DbUp applies migrations on startup (fail fast if they fail),
   then `AdminEmail__Seed` bootstraps the first admin. Kestrel defaults to port 5000
   (override with `ASPNETCORE_URLS`).
3. **Test.** `dotnet test` — xUnit unit tests.

Health check: `GET /api/v1/health` (DB ping + 200).

## Configuration (design doc §10)

| Variable | Purpose |
|---|---|
| `CONNECTIONSTRINGS__POSTGRES` | Npgsql connection string (Neon, TLS) |
| `STRIPE__APIKEY` / `STRIPE__WEBHOOKSECRET` | Server-side Stripe key + webhook signature secret |
| `STRIPE__SUCCESSURL` / `STRIPE__CANCELURL` | Checkout return URLs (point at the web app) |
| `CLOUDFLARE__ACCOUNTID` / `CLOUDFLARE__APITOKEN` | Stream upload + signed playback URLs |
| `RESEND__APIKEY` / `RESEND__FROMEMAIL` | Magic-link transactional email |
| `AUTH__COOKIEDOMAIN` / `AUTH__SESSIONDAYS` | Session cookie settings |
| `AUTH__GOOGLECLIENTID` / `AUTH__GOOGLECLIENTSECRET` / `AUTH__GOOGLEREDIRECTURI` | Google OAuth (not yet implemented) |
| `ADMINEMAIL__SEED` | Email that gets `role='admin'` on first startup |
| `CORS__ALLOWEDORIGINS__0` (+ `__1`, ...) | Storefront origins allowed for CORS (with credentials) |

Secrets live in configuration/Key Vault, never in the repo. See `.env.example` for exact variable names.

## Stripe setup

1. **API key:** Stripe Dashboard → Developers → API keys → set `STRIPE__APIKEY`
   (test mode: `sk_test_...`).
2. **Webhook endpoint:** Dashboard → Developers → Events → *Add endpoint*:
   - Endpoint URL: `https://api.<domain>/api/v1/stripe/webhook`
     (path changed from `/api/v1/webhooks/stripe` during the v1 route reconciliation —
     update any endpoint registered before that change.)
   - Events to listen for: `checkout.session.completed`
   - Copy the signing secret (`whsec_...`) into `STRIPE__WEBHOOKSECRET`.
3. **Local development** — forward real events with the Stripe CLI:

   ```
   stripe listen --forward-to localhost:5000/api/v1/stripe/webhook
   stripe trigger checkout.session.completed
   ```

   The CLI prints a `whsec_...` signing secret; use it for `STRIPE__WEBHOOKSECRET` locally.
4. **Rules (non-negotiable, design doc §6.4):** the webhook is the only source of truth for
   entitlements — never grant access from a browser redirect or client state. Signature is
   verified via the `Stripe-Signature` header; handling stays idempotent via `webhook_events`.

## Google OAuth setup (not yet implemented)

`GET /api/v1/auth/google/start` and `GET /api/v1/auth/google/callback` return 501 until
implemented. Planned design (doc §5.3): standard authorization code flow, random `state`
in a short-lived cookie (CSRF protection), find-or-create user by Google `sub` + verified
email (merges guest purchases with Google identity).

When implementing:

1. Google Cloud Console → APIs and services → Credentials → *Create credentials* →
   OAuth client ID (Web application).
2. Authorized redirect URI — must **exactly** match `AUTH__GOOGLEREDIRECTURI`:
   - Production: `https://api.<domain>/api/v1/auth/google/callback`
   - Local: `https://localhost:<port>/api/v1/auth/google/callback`
3. Set `AUTH__GOOGLECLIENTID` and `AUTH__GOOGLECLIENTSECRET`; wire
   `/api/v1/auth/google/start` to redirect to Google with `redirect_uri`,
   `response_type=code`, and the `state` parameter.

## Admin bootstrap

No self-serve admin registration. Set `ADMINEMAIL__SEED`; the idempotent bootstrap on
startup sets `role='admin'` for that email. Further role changes are DB-only in v1 (doc §5.4).

## Migrations

- Scripts live in `src/api/Db/Migrations/` (`001__init.sql`, `002__...`). DbUp runs them
  on API startup; add new numbered scripts rather than editing applied ones. Never write a
  downgrade for prod.

## Deploying to Render (Docker)

The `Dockerfile` is multi-stage and Render-ready: the entrypoint binds Kestrel to the
platform-injected `$PORT` (Render default 10000), and the container runs as non-root.

1. **Create a Web Service** → environment **Docker**, root directory `src/api`
   (the Docker build context is `src/api/`, not the repo root).
2. **Env vars:** set everything from `.env.example` as Render environment variables
   (`CONNECTIONSTRINGS__POSTGRES`, `STRIPE__*`, `RESEND__*`, `CLOUDFLARE__*`,
   `AUTH__*`, `ADMINEMAIL__SEED`). `ASPNETCORE_ENVIRONMENT` defaults to `Production`
   in the image, which enables the fail-fast config check.
3. **Health check path:** `/api/v1/health` (returns 503 while the DB is unreachable,
   so Render may restart during a database outage — expected).
4. DbUp runs migrations on startup; a redeploy applies pending scripts.
5. Local smoke test: `docker build -t api .` then
   `docker run --rm -p 8080:8080 --env-file .env api` (defaults to 8080 with no
   `PORT` set; pass `-e PORT=10000 -p 10000:10000` to simulate Render).

## Deploying to Azure App Service for Containers

No Dockerfile changes are needed — the image is port-agnostic. The entrypoint resolves
the listen port as `ASPNETCORE_URLS` > `$PORT` > `$WEBSITES_PORT` > 8080, and
App Service probes 8080 by default, so it works out of the box. To use a different port,
set the `WEBSITES_PORT` app setting (or `ASPNETCORE_URLS` directly).

1. Configure the same env-var inventory from `.env.example` as App Service application
   settings (`CONNECTIONSTRINGS__POSTGRES`, `STRIPE__*`, `RESEND__*`,
   `CLOUDFLARE__*`, `AUTH__*`, `ADMINEMAIL__SEED`). `ASPNETCORE_ENVIRONMENT` is
   `Production` in the image, enabling the fail-fast config check.
2. Stripe webhook endpoint stays `https://<app-host>/api/v1/stripe/webhook`.
3. Health check: `/api/v1/health`; DbUp runs migrations on startup as usual.