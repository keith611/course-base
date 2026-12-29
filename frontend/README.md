# Coursebase — Frontend

React + Vite frontend for the Coursebase academic document marketplace.
Single seller (the platform admin), account-required checkout, post-payment
document access.

## Status

The frontend uses the in-memory mock dataset (`src/data/mockData.js`) by
default during local development. Production builds use the FastAPI backend;
the default production API is the Coursebase Render service.

Pages implemented: Home, Browse (search + filters), Document details
(with limited preview), Checkout, Payment processing, Payment
success/failed, Secure document access, Purchase recovery, Universities,
Categories, Admin login shell, and the static/legal pages (About, Contact,
Terms, Privacy, Refund policy, Copyright reporting).

The admin screens require the backend service.

## Getting started

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Then open the printed local URL (default `http://localhost:5173`).

## API configuration

For local development, mock data is enabled by default. To use a local backend:

1. Set `VITE_USE_MOCK=false` in `.env`.
2. Set `VITE_API_BASE_URL` to the backend URL, including `/api` (usually
   `http://localhost:8000/api`).

Production builds always use the backend, even if `VITE_USE_MOCK=true` is set.
They use `VITE_API_BASE_URL` when configured, otherwise the Render service URL
in `src/config/api.js`. If the API host changes, update the frontend's
Content-Security-Policy `connect-src` in `vercel.json` and the backend's
`ALLOWED_ORIGINS` setting to include the deployed frontend origin.

## Payment methods

Checkout accepts Visa and Mastercard debit or credit cards. The card
processor integration is abstracted in `src/services/payments.js`. In mock
mode, checkout simulates a successful payment after a short delay so the
purchase → access → download flow can be tested. In production mode, the
card adapter calls the backend (`POST /api/payments/create`,
`POST /api/orders/{id}/status`). Set `VITE_STRIPE_PUBLISHABLE_KEY` to
the processor's publishable key for live card entry. Configure
`CARD_PROCESSOR_SECRET_KEY` on the backend. The card form uses Stripe.js
to confirm the payment before polling the order status.

## Project structure

```
src/
  components/   Layout, catalog cards, filters, toast
  pages/        One file (or a small related group) per route
  services/     api.js (backend calls), payments.js (payment abstraction)
  data/         mockData.js — clearly-marked demo data
  styles/       tokens.css (design system), global.css (base + components)
```
