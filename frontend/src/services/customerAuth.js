import { API_BASE_URL as BASE_URL, USE_MOCK } from '../config/api.js'
const TOKEN_KEY = 'coursebase_customer_token'
const CUSTOMER_KEY = 'coursebase_customer'
const MOCK_USERS_KEY = 'coursebase_mock_customers'

export function getCustomerToken() {
  return sessionStorage.getItem(TOKEN_KEY)
}

export function getStoredCustomer() {
  try {
    return JSON.parse(sessionStorage.getItem(CUSTOMER_KEY) || 'null')
  } catch {
    return null
  }
}

export function clearCustomerSession() {
  sessionStorage.removeItem(TOKEN_KEY)
  sessionStorage.removeItem(CUSTOMER_KEY)
}

function storeSession(response) {
  sessionStorage.setItem(TOKEN_KEY, response.accessToken)
  sessionStorage.setItem(CUSTOMER_KEY, JSON.stringify(response.customer))
  return response.customer
}

async function request(path, options = {}) {
  const response = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  })
  const body = await response.json().catch(() => ({}))
  if (!response.ok) {
    const error = new Error(body.message || `Request failed (${response.status})`)
    error.status = response.status
    throw error
  }
  return body
}

function readMockUsers() {
  try {
    const users = JSON.parse(localStorage.getItem(MOCK_USERS_KEY) || '[]')
    return Array.isArray(users) ? users : []
  } catch {
    return []
  }
}

async function hashMockPassword(password, salt) {
  const bytes = new TextEncoder().encode(`${salt}:${password}`)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

async function mockAuth(payload, registering) {
  const email = payload.email.trim().toLowerCase()
  const users = readMockUsers()
  const existing = users.find((user) => user.email === email)

  if (registering && existing) throw new Error('An account with this email already exists.')
  if (!registering && !existing) {
    const error = new Error('Invalid email or password.')
    error.status = 401
    throw error
  }

  let customer
  if (registering) {
    const salt = crypto.randomUUID()
    const user = {
      id: `mock-${crypto.randomUUID()}`,
      email,
      fullName: payload.fullName.trim(),
      salt,
      passwordHash: await hashMockPassword(payload.password, salt),
    }
    localStorage.setItem(MOCK_USERS_KEY, JSON.stringify([...users, user]))
    customer = { id: user.id, email: user.email, fullName: user.fullName }
  } else {
    const passwordHash = await hashMockPassword(payload.password, existing.salt)
    if (passwordHash !== existing.passwordHash) {
      const error = new Error('Invalid email or password.')
      error.status = 401
      throw error
    }
    customer = { id: existing.id, email: existing.email, fullName: existing.fullName }
  }

  return storeSession({
    accessToken: `mock.${crypto.randomUUID()}`,
    customer,
  })
}

export async function registerCustomer(payload) {
  if (USE_MOCK) return mockAuth(payload, true)
  return storeSession(await request('/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  }))
}

export async function loginCustomer(payload) {
  if (USE_MOCK) return mockAuth(payload, false)
  return storeSession(await request('/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  }))
}

export async function getCurrentCustomer() {
  const token = getCustomerToken()
  if (!token) return null
  if (USE_MOCK) return getStoredCustomer()

  return request('/auth/me', {
    headers: { Authorization: `Bearer ${token}` },
  })
}
