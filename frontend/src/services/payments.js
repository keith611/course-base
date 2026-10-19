// ---------------------------------------------------------------------------
// Payment provider abstraction.
//
// The frontend never decides whether a payment succeeded — it only starts a
// payment attempt and then polls the backend's order status. The backend is
// the source of truth, because only the backend can verify the payment with
// the provider directly (M-Pesa STK callback, PayPal capture, card webhook).
//
// This file exists so pages (Checkout, PaymentProcessing) call one
// `initiatePayment()` function without knowing which provider is behind it.
// Each provider adapter below is a thin stub: in mock mode it simulates the
// round trip locally; in production mode it POSTs to the corresponding
// backend endpoint, which holds the real provider credentials server-side.
// Frontend code must never hold payment provider secret keys.
// ---------------------------------------------------------------------------

const USE_MOCK = (import.meta.env.VITE_USE_MOCK ?? 'true') !== 'false'
const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000/api'
const CUSTOMER_TOKEN_KEY = 'coursebase_customer_token'

function getCustomerToken() {
  return sessionStorage.getItem(CUSTOMER_TOKEN_KEY)
}

export const PAYMENT_METHODS = [
  { id: 'mpesa', label: 'M-Pesa', hint: 'Pay by phone (STK push)' },
  { id: 'paypal', label: 'PayPal', hint: 'Pay with your PayPal balance or bank' },
  { id: 'card', label: 'Visa / Mastercard', hint: 'Pay by debit or credit card' },
]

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
    // client-side in production mode — see cardProvider/paypalProvider/mpesaProvider.
    return { orderId, status: 'processing', providerRef: `MOCK-${Date.now()}` }
  },
  async pollStatus({ orderId }) {
    await delay(600)
    return { orderId, status: 'successful' }
  },
}

// M-Pesa: backend triggers an STK push to the phone number and the frontend
// polls order status while the customer confirms on their handset.
const mpesaProvider = {
  async initiate({ orderId, meta }) {
    return postJson('/payments/create', { orderId, provider: 'mpesa', phone: meta?.phone })
  },
  async pollStatus({ orderId }) {
    return postJson(`/orders/${orderId}/status`, {})
  },
}

// PayPal: backend creates a PayPal order; frontend redirects to the approval
// URL PayPal returns, then the backend captures payment on return/webhook.
const paypalProvider = {
  async initiate({ orderId }) {
    return postJson('/payments/create', { orderId, provider: 'paypal' })
    // Expected response includes `approvalUrl` to redirect the customer to.
  },
  async pollStatus({ orderId }) {
    return postJson(`/orders/${orderId}/status`, {})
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

const PROVIDERS = { mpesa: mpesaProvider, paypal: paypalProvider, card: cardProvider }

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
