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

This creates the catalog metadata (universities, categories, document types)
and a first admin. Set a unique password before seeding:

```bash
SEED_ADMIN_EMAIL=you@example.com SEED_ADMIN_PASSWORD="a-unique-password-at-least-12-chars" python seed.py
```

No documents are seeded; add documents through the admin panel.

Override these via `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` env vars
before running the script, or create additional admins any time with:

```bash
python create_admin.py you@example.com "a strong password" "Your Name"
```

Never use a development password for a deployed admin account.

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

`DEV_MODE=true` routes local development payments through
`MockPaymentProvider`, which always succeeds after a short simulated delay.
Render deployments are detected independently and never select the mock
provider, even if `DEV_MODE` is accidentally left enabled.

`DEV_MODE` gates this at the code level (`Settings.payments_are_mocked`).
Hosted deployments always call a real provider and fail if credentials are
missing rather than silently marking an order paid.

## Enabling real payments

Set `ENVIRONMENT=production`, `DEV_MODE=false`, and a unique
`JWT_SECRET` of at least 32 characters. Configure private object storage
and fill in credentials for whichever real payment provider(s) you enable:

- **M-Pesa**: `MPESA_CONSUMER_KEY`, `MPESA_CONSUMER_SECRET`,
  `MPESA_SHORTCODE`, `MPESA_PASSKEY`, `MPESA_CALLBACK_URL` (must be a
  publicly reachable HTTPS URL pointing at
  `POST /api/payments/webhook/mpesa`). The callback is confirmed against
  Daraja's authenticated transaction-status API before it can change order
  state.
- **PayPal**: `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`, `PAYPAL_ENV`
  (`sandbox` or `live`).
- **Card**: `CARD_PROCESSOR_SECRET_KEY`, `CARD_PROCESSOR_WEBHOOK_SECRET`
  (Stripe-compatible; the frontend never touches raw card numbers — it
  uses the processor's hosted fields with the `clientSecret` this API
  returns).

PayPal and card webhook signature verification is not implemented; those
webhook requests are rejected. Do not configure them as payment callbacks
until verification is implemented. Their status polling uses the provider
API directly.

## Security operations

- Production mode disables the interactive API docs and local file-serving
  fallback. Keep `ALLOWED_ORIGINS` limited to the deployed frontend origins.
- Keep `STORAGE_PROVIDER` set to `s3` or another private object store; never
  use local storage for deployed customer documents.
- Rate limiting is not implemented in the app. Apply shared edge or API
  rate limits to login, registration, password recovery, checkout, and
  payment endpoints before accepting public traffic.

## Configuring private storage

Default (`STORAGE_PROVIDER=local`) writes uploaded files to
`./storage_data` and serves them through a dev-only signed-URL stand-in.
**Never use `local` in production.**

### Supabase Storage on Render

Create a **private** bucket in Supabase Storage and enable its S3 protocol.
In the Render backend service's Environment settings, set:

```
STORAGE_PROVIDER=supabase
STORAGE_BUCKET=your-private-bucket-name
S3_ENDPOINT_URL=https://your-project-ref.supabase.co/storage/v1/s3
S3_ACCESS_KEY_ID=your-supabase-s3-access-key
S3_SECRET_ACCESS_KEY=your-supabase-s3-secret-key
S3_REGION=us-east-1
```

Use the S3 access key and secret from Supabase Storage settings, not the
Supabase `anon` or `service_role` API key. Keep the bucket private; the API
uses short-lived signed URLs for previews and paid downloads. After saving
the Render environment values and waiting for the backend to redeploy,
replace/re-upload each existing document through the admin panel so its
document and preview files are copied into Supabase. Existing local storage
files are not automatically transferred, and Render's local filesystem is
not durable across deploys.

For AWS S3 or another S3-compatible storage, set `STORAGE_PROVIDER=s3`,
the bucket, endpoint (blank for AWS), credentials, and region for that
provider. Documents are always fetched through `generate_signed_url()` —
the storage key itself is never exposed to the frontend.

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

### Automatic document previews on Render

Document uploads generate JPEG previews of up to the first three pages.
PDF files are rendered directly. DOC and DOCX files are converted with
LibreOffice first. The Render native Python build environment can't install
LibreOffice through `apt`, so deploy this service using the Docker runtime:
set the service root directory to `backend`, then select Docker as its
runtime. Render will build `backend/Dockerfile`, which installs LibreOffice
inside the image along with the Python dependencies.

The container runs `alembic upgrade head` before starting the API, so the
preview-page database migration is applied before the service accepts
requests. Keep the existing environment variables. Existing documents keep
their current preview; replace their file in the admin panel to regenerate
previews for up to three pages.
