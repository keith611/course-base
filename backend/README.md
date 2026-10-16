# Coursebase — Backend

FastAPI + PostgreSQL backend for the Coursebase academic document
marketplace. Public catalog browsing, customer accounts, account-required
checkout, and payment-verified secure document delivery.

## Status

Implemented: full data model, Alembic migrations, admin and customer JWT
auth, public catalog/search APIs, authenticated customer orders, payment
provider architecture
(mock + real M-Pesa/PayPal/card adapters), idempotent webhook handling,
secure signed-URL document access with download limits/logging, purchase
recovery, admin document management (CRUD + upload + publish workflow),
admin catalog management (universities/categories/countries/document
types), admin purchases list, admin analytics.

Not yet built: rate limiting middleware, automated tests (see "Testing
notes" below for what to cover first), and file/image optimization on
upload — flagged as next-phase work.

## Getting started

### 1. Database

```bash
createdb coursebase
# or, with Docker:
docker run --name coursebase-db -e POSTGRES_USER=coursebase -e POSTGRES_PASSWORD=coursebase \
  -e POSTGRES_DB=coursebase -p 5432:5432 -d postgres:16
```

### 2. Environment

```bash
cd backend
cp .env.example .env
```

Edit `.env` — at minimum set `DATABASE_URL` to match your database, and set
`JWT_SECRET` to a long random string. Everything else has a sane
development default.

### 3. Install & migrate

```bash
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
alembic upgrade head
```

### 4. Seed data + first admin

```bash
python seed.py
```

This creates the sample universities/categories/document types/documents
that match the frontend's mock dataset (so switching the frontend off mock
mode shows the same catalog), plus a first admin:

- Email: `admin@coursebase.example`
- Password: `ChangeMe123!`

Override these via `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` env vars
before running the script, or create additional admins any time with:

```bash
python create_admin.py you@example.com "a strong password" "Your Name"
```

**Change the seeded admin password (or delete that account) before any
real deployment.**

### 5. Run

```bash
uvicorn app.main:app --reload --port 8000
```

API docs: `http://localhost:8000/docs`

### 6. Connect the frontend

In `frontend/.env`, set:

```
VITE_USE_MOCK=false
VITE_API_BASE_URL=http://localhost:8000/api
```

## Development payment mode

`DEV_MODE=true` (the default) routes every payment through
`MockPaymentProvider`, which always succeeds after a short simulated delay.
This lets you exercise the full checkout -> payment -> secure access ->
download flow without any real payment credentials.

`DEV_MODE` gates this at the code level (`Settings.payments_are_mocked`),
not just by convention — when `DEV_MODE=false`, the app always calls the
real M-Pesa/PayPal/card provider and raises a clear configuration error if
that provider's credentials are missing, rather than silently marking an
order as paid.

## Enabling real payments

Set `DEV_MODE=false`, then fill in credentials for whichever provider(s)
you want live:

- **M-Pesa**: `MPESA_CONSUMER_KEY`, `MPESA_CONSUMER_SECRET`,
  `MPESA_SHORTCODE`, `MPESA_PASSKEY`, `MPESA_CALLBACK_URL` (must be a
  publicly reachable HTTPS URL pointing at
  `POST /api/payments/webhook/mpesa`). M-Pesa confirms via that callback,
  not by polling.
- **PayPal**: `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`, `PAYPAL_ENV`
  (`sandbox` or `live`).
- **Card**: `CARD_PROCESSOR_SECRET_KEY`, `CARD_PROCESSOR_WEBHOOK_SECRET`
  (Stripe-compatible; the frontend never touches raw card numbers — it
  uses the processor's hosted fields with the `clientSecret` this API
  returns).

Each adapter's `verify_webhook` currently has a documented TODO for real
signature verification (`app/services/payments/{mpesa,paypal,card}.py`) —
implement that with the corresponding SDK before accepting production
traffic on `/api/payments/webhook/{provider}`.

## Configuring private storage

Default (`STORAGE_PROVIDER=local`) writes uploaded files to
`./storage_data` and serves them through a dev-only signed-URL stand-in.
**Never use `local` in production.**

For Supabase Storage or any S3-compatible bucket, set:

```
STORAGE_PROVIDER=s3
STORAGE_BUCKET=your-bucket-name
S3_ENDPOINT_URL=...        # Supabase project storage endpoint, or blank for AWS S3
S3_ACCESS_KEY_ID=...
S3_SECRET_ACCESS_KEY=...
S3_REGION=...
```

Documents are always fetched through `generate_signed_url()` — the storage
key itself is never exposed to the frontend.

## Configuring email

Default (`EMAIL_PROVIDER=console`) logs emails to the console instead of
sending them — useful for local development. Set `EMAIL_PROVIDER=sendgrid`
(with `SENDGRID_API_KEY`) or `EMAIL_PROVIDER=smtp` (with `SMTP_HOST` etc.)
to send real email.

## Testing notes

Not yet automated — priority order for adding tests:

1. Admin auth (valid/invalid login, expired/invalid JWT on protected routes)
2. Document publish/unpublish/archive status transitions
3. Order -> payment -> webhook idempotency (duplicate webhook calls must be
   no-ops — see `payment_webhook` in `app/routes/payments.py`)
4. Secure access: expired token, download-limit enforcement, invalid token
5. Purchase recovery: token expiry, single-use enforcement

## Project structure

```
app/
  main.py                FastAPI app, router wiring, CORS
  config.py                Settings from environment
  database.py               SQLAlchemy engine/session
  models/                    SQLAlchemy models
  schemas/                    Pydantic request/response shapes
  auth/                        Password hashing, JWT, admin auth dependency
  routes/
    public.py                  Universities, categories, document types, search
    orders.py                   Checkout, status polling, access, recovery
    payments.py                  Payment creation, webhooks, idempotent reconciliation
    access.py                     Signed-URL document access & download
    admin_auth.py                  Admin login
    customer_auth.py               Customer registration, login, and profile
    admin_documents.py              Document CRUD, upload, publish workflow
    admin_catalog.py                 University/category/country/type management
    admin_purchases.py                Purchases list
    admin_analytics.py                 Revenue/sales/top-item analytics
  services/
    storage.py                          Private storage abstraction (local/S3/Supabase)
    email.py                             Email abstraction (console/SendGrid/SMTP)
    payments/                             Payment provider interface + mock/mpesa/paypal/card
  utils/                                  Slug + secure token helpers
alembic/                                Migrations (0001_initial creates all tables)
seed.py                                  Development seed data + first admin
create_admin.py                           CLI to create additional admins
```

## Deployment notes

- Set `DEV_MODE=false`, a strong `JWT_SECRET`, real `DATABASE_URL`, real
  storage credentials, and real payment credentials for any provider
  you're enabling.
- Point `ALLOWED_ORIGINS` at your production frontend URL(s).
- Run `alembic upgrade head` against the production database instead of
  relying on `seed.py`'s `create_all` convenience call.
- Put this behind HTTPS — required for real PayPal/card/M-Pesa callbacks.
- Complete the webhook signature verification TODOs mentioned above before
  accepting real payment webhooks.
