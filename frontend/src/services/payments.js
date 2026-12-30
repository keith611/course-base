// ---------------------------------------------------------------------------
// Payment provider abstraction.
//
// The frontend never decides whether a payment succeeded — it only starts a
// payment attempt and then polls the backend's order status. The backend is
// the source of truth, because only the backend can verify the payment with
// the provider directly (card processor confirmation).
//
// This file exists so pages (Checkout, PaymentProcessing) call one
// `initiatePayment()` function without knowing which provider is behind it.
// Each provider adapter below is a thin stub: in mock mode it simulates the
// round trip locally; in production mode it POSTs to the corresponding
// backend endpoint, which holds the real provider credentials server-side.
// Frontend code must never hold payment provider secret keys.
// ---------------------------------------------------------------------------

import { API_BASE_URL as BASE_URL, USE_MOCK } from '../config/api.js'
const CUSTOMER_TOKEN_KEY = 'coursebase_customer_token'

function getCustomerToken() {
  return sessionStorage.getItem(CUSTOMER_TOKEN_KEY)
}

export const PAYMENT_METHODS = [
  { id: 'card', label: 'Visa / Mastercard', hint: 'Pay by debit or credit card' },
]

// Hosted checkout contract
// POST /api/payments/polar/checkout  { orderId: string }
// Response                          { checkoutUrl: string }
// orderId is the UUID returned by POST /api/orders.
export async function createPolarCheckout(orderId) {
  if (USE_MOCK) return null
  return postJson('/payments/polar/checkout', { orderId })
}

async function postJson(path, body) {
  const token = getCustomerToken()
  const res = await fetch(`${BASE_URL}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.message || 'Payment request failed')
  }
  return res.json()
}

const delay = (ms) => new Promise((r) => setTimeout(r, ms))

// --- Provider adapters ---------------------------------------------------

const mockProvider = {
  async initiate({ orderId, amount, method, meta }) {
    await delay(900)
    // Mock mode always succeeds so the full flow (order -> access -> download)
    // can be exercised without real credentials. It never marks an order paid
    // client-side in production mode — see cardProvider.
    return { orderId, status: 'processing', providerRef: `MOCK-${Date.now()}` }
  },
  async pollStatus({ orderId }) {
    await delay(600)
    return { orderId, status: 'successful' }
  },
}

// Card (Visa/Mastercard): backend creates a payment intent with the card
// processor (e.g. Stripe-compatible); frontend collects card details via the
// processor's own hosted fields/SDK, never touching raw card numbers itself.
const cardProvider = {
  async initiate({ orderId }) {
    return postJson('/payments/create', { orderId, provider: 'card' })
    // Expected response includes a client secret / hosted-fields token.
  },
  async pollStatus({ orderId }) {
    return postJson(`/orders/${orderId}/status`, {})
  },
}

const PROVIDERS = { card: cardProvider }

export async function initiatePayment({ orderId, amount, method, meta }) {
  if (USE_MOCK) return mockProvider.initiate({ orderId, amount, method, meta })
  const provider = PROVIDERS[method]
  if (!provider) throw new Error(`Unsupported payment method: ${method}`)
  return provider.initiate({ orderId, amount, meta })
}

export async function pollPaymentStatus({ orderId, method }) {
  if (USE_MOCK) return mockProvider.pollStatus({ orderId })
  const provider = PROVIDERS[method]
  if (!provider) throw new Error(`Unsupported payment method: ${method}`)
  return provider.pollStatus({ orderId })
}
