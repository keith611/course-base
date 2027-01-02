// ---------------------------------------------------------------------------
// API service layer.
//
// Every function here returns the exact shape the FastAPI backend is
// expected to return (see backend/app/schemas). Local development uses the
// in-memory mock dataset by default; production builds always use the API.
// ---------------------------------------------------------------------------

import {
  documents as MOCK_DOCUMENTS,
  universities as MOCK_UNIVERSITIES,
  categories as MOCK_CATEGORIES,
  documentTypes as MOCK_DOCUMENT_TYPES,
  countries as MOCK_COUNTRIES,
  withNames,
} from '../data/mockData.js'
import { getCustomerToken, getStoredCustomer } from './customerAuth.js'
import { API_BASE_URL, USE_MOCK } from '../config/api.js'

const BASE_URL = API_BASE_URL
const API_ORIGIN = new URL(API_BASE_URL).origin
const MOCK_REVIEWS_KEY = 'coursebase_mock_document_reviews'

function normalizeDocumentAssets(doc) {
  const normalizeUrl = (url) => (
    typeof url === 'string' && url.startsWith('/api/') ? `${API_ORIGIN}${url}` : url
  )
  return {
    ...doc,
    thumbnailUrl: normalizeUrl(doc.thumbnailUrl),
    previewUrl: normalizeUrl(doc.previewUrl),
    previewUrls: Array.isArray(doc.previewUrls) ? doc.previewUrls.map(normalizeUrl) : [],
  }
}

async function realFetch(path, options = {}) {
  const { headers: requestHeaders = {}, ...requestOptions } = options
  const res = await fetch(`${BASE_URL}${path}`, {
    ...requestOptions,
    headers: { 'Content-Type': 'application/json', ...requestHeaders },
  })
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new ApiError(body.message || `Request failed (${res.status})`, res.status, body)
  }
  return res.json()
}

export class ApiError extends Error {
  constructor(message, status, body) {
    super(message)
    this.status = status
    this.body = body
  }
}

const delay = (ms = 350) => new Promise((r) => setTimeout(r, ms))

// In-memory mock order/access store, kept only for this browser session.
const mockOrders = new Map()
const mockAccessTokens = new Map()

function mockGenerateId(prefix) {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`
}

function readMockReviews() {
  try {
    const saved = JSON.parse(localStorage.getItem(MOCK_REVIEWS_KEY) || '[]')
    return Array.isArray(saved) ? saved : []
  } catch {
    return []
  }
}

function summarizeMockReviews(documentId, customerId) {
  const reviews = readMockReviews()
    .filter((review) => String(review.documentId) === String(documentId))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  const averageRating = reviews.length
    ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length
    : null
  return {
    averageRating,
    reviewCount: reviews.length,
    reviews,
    myReview: reviews.find((review) => review.customerId === customerId) || null,
  }
}

function withMockRating(document) {
  const summary = summarizeMockReviews(document.id)
  return { ...document, ratingAverage: summary.averageRating || 0, reviewCount: summary.reviewCount }
}

// --- Catalog ----------------------------------------------------------------

export async function getUniversities() {
  if (USE_MOCK) { await delay(200); return MOCK_UNIVERSITIES }
  return realFetch('/universities')
}

export async function getCategories() {
  if (USE_MOCK) { await delay(150); return MOCK_CATEGORIES }
  return realFetch('/categories')
}

export async function getDocumentTypes() {
  if (USE_MOCK) { await delay(100); return MOCK_DOCUMENT_TYPES }
  return realFetch('/document-types')
}

export async function getCountries() {
  if (USE_MOCK) { await delay(100); return MOCK_COUNTRIES }
  return realFetch('/countries')
}

// filters: { q, universityId, categoryId, countryId, documentType, year, semester, minPrice, maxPrice, sort }
export async function searchDocuments(filters = {}) {
  if (USE_MOCK) {
    await delay(400)
    let results = MOCK_DOCUMENTS.filter((d) => d.status === 'Published').map(withNames)

    if (filters.q) {
      const q = filters.q.toLowerCase()
      results = results.filter((d) =>
        [d.title, d.universityName, d.course, d.courseCode, d.categoryName, d.documentType, ...(d.keywords || [])]
          .join(' ').toLowerCase().includes(q)
      )
    }
    if (filters.universityId) results = results.filter((d) => d.universityId === filters.universityId)
    if (filters.categoryId) results = results.filter((d) => d.categoryId === filters.categoryId)
    if (filters.countryId) {
      const uniIds = MOCK_UNIVERSITIES.filter((u) => u.countryId === filters.countryId).map((u) => u.id)
      results = results.filter((d) => uniIds.includes(d.universityId))
    }
    if (filters.documentType) results = results.filter((d) => d.documentType === filters.documentType)
    if (filters.year) results = results.filter((d) => String(d.year) === String(filters.year))
    if (filters.minPrice != null) results = results.filter((d) => d.price >= filters.minPrice)
    if (filters.maxPrice != null) results = results.filter((d) => d.price <= filters.maxPrice)

    if (filters.sort === 'price_asc') results = [...results].sort((a, b) => a.price - b.price)
    else if (filters.sort === 'price_desc') results = [...results].sort((a, b) => b.price - a.price)
    else if (filters.sort === 'newest') results = [...results].sort((a, b) => b.year - a.year)
    else results = [...results].sort((a, b) => b.purchaseCount - a.purchaseCount)

    const page = Math.max(1, Number(filters.page) || 1)
    const pageSize = Math.min(100, Math.max(1, Number(filters.pageSize) || 24))
    return {
      results: results.slice((page - 1) * pageSize, page * pageSize).map(withMockRating),
      total: results.length,
    }
  }
  const params = new URLSearchParams(
    Object.entries(filters).filter(([, v]) => v !== undefined && v !== null && v !== '')
  )
  const response = await realFetch(`/documents?${params.toString()}`)
  return { ...response, results: response.results.map(normalizeDocumentAssets) }
}

export async function getDocument(idOrUuid) {
  if (USE_MOCK) {
    await delay(250)
    const doc = MOCK_DOCUMENTS.find((d) => d.id === idOrUuid || d.uuid === idOrUuid)
    if (!doc) throw new ApiError('Document not found', 404)
    return withMockRating(withNames(doc))
  }
  return normalizeDocumentAssets(await realFetch(`/documents/${idOrUuid}`))
}

export async function getDocumentReviews(documentId) {
  const customer = getStoredCustomer()
  if (USE_MOCK) {
    await delay(100)
    return summarizeMockReviews(documentId, customer?.id)
  }

  const token = getCustomerToken()
  return realFetch(`/documents/${documentId}/reviews`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  })
}

export async function submitDocumentReview(documentId, payload) {
  const token = getCustomerToken()
  const customer = getStoredCustomer()
  if (!token || !customer) throw new ApiError('Sign in to leave a review', 401)

  if (USE_MOCK) {
    await delay(250)
    const reviews = readMockReviews()
    const existing = reviews.find((review) => (
      String(review.documentId) === String(documentId) && review.customerId === customer.id
    ))
    const now = new Date().toISOString()
    const updatedReview = {
      id: existing?.id || mockGenerateId('review'),
      documentId: String(documentId),
      customerId: customer.id,
      rating: payload.rating,
      comment: payload.comment.trim(),
      createdAt: existing?.createdAt || now,
      updatedAt: now,
      adminEdited: false,
    }
    localStorage.setItem(MOCK_REVIEWS_KEY, JSON.stringify([
      ...reviews.filter((review) => review.id !== existing?.id),
      updatedReview,
    ]))
    return summarizeMockReviews(documentId, customer.id)
  }

  return realFetch(`/documents/${documentId}/reviews`, {
    method: 'POST',
    body: JSON.stringify(payload),
    headers: { Authorization: `Bearer ${token}` },
  })
}

// --- Orders & checkout --------------------------------------------------------

// payload: { documentId, email }
export async function createOrder(payload) {
  const token = getCustomerToken()
  const customer = getStoredCustomer()
  if (!token || !customer) throw new ApiError('Sign in to purchase documents', 401)

  if (USE_MOCK) {
    await delay(300)
    const doc = MOCK_DOCUMENTS.find((d) => d.id === payload.documentId)
    if (!doc) throw new ApiError('Document not found', 404)
    const order = {
      id: mockGenerateId('order'),
      uuid: mockGenerateId('uuid'),
      documentId: doc.id,
      documentTitle: doc.title,
      customerEmail: customer.email,
      amount: doc.price,
      currency: doc.currency,
      status: 'pending',
      createdAt: new Date().toISOString(),
    }
    mockOrders.set(order.id, order)
    return order
  }
  return realFetch('/orders', {
    method: 'POST',
    body: JSON.stringify(payload),
    headers: { Authorization: `Bearer ${token}` },
  })
}

export async function getOrder(orderId) {
  if (USE_MOCK) {
    await delay(150)
    const order = mockOrders.get(orderId)
    if (!order) throw new ApiError('Order not found', 404)
    return order
  }
  const token = getCustomerToken()
  return realFetch(`/orders/${orderId}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  })
}

// Called after the payment provider confirms — the mock version simulates the
// server-side verification a real backend must perform against the provider.
export async function confirmOrderAccess(orderId) {
  if (USE_MOCK) {
    await delay(200)
    const order = mockOrders.get(orderId)
    if (!order) throw new ApiError('Order not found', 404)
    const token = mockGenerateId('access')
    mockAccessTokens.set(token, {
      orderId,
      documentId: order.documentId,
      email: order.customerEmail,
      expiresAt: Date.now() + 1000 * 60 * 60 * 24, // 24h
      downloadLimit: 5,
      downloadCount: 0,
    })
    return { accessToken: token }
  }
  const token = getCustomerToken()
  return realFetch(`/orders/${orderId}/access`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  })
}

export async function getAccess(token) {
  if (USE_MOCK) {
    await delay(150)
    const access = mockAccessTokens.get(token)
    if (!access) throw new ApiError('Access link is invalid or has expired', 404)
    if (Date.now() > access.expiresAt) throw new ApiError('Access link has expired', 410)
    const doc = MOCK_DOCUMENTS.find((d) => d.id === access.documentId)
    return { ...access, document: withNames(doc) }
  }
  return realFetch(`/access/${token}`)
}

export function downloadAccess(token) {
  if (USE_MOCK) {
    const access = mockAccessTokens.get(token)
    if (!access || Date.now() > access.expiresAt || access.downloadCount >= access.downloadLimit) {
      throw new ApiError('This demo download is no longer available.', 410)
    }
    access.downloadCount += 1
    const url = URL.createObjectURL(new Blob(['Coursebase demo document'], { type: 'text/plain' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'coursebase-demo.txt'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    return
  }
  window.location.assign(`${BASE_URL}/access/${encodeURIComponent(token)}/download`)
}

export async function redeemPurchaseRecovery(token) {
  if (USE_MOCK) throw new ApiError('Recovery links require the backend service.', 501)
  return realFetch(`/orders/recover/${encodeURIComponent(token)}`, { method: 'POST' })
}

// --- Purchase recovery --------------------------------------------------------

export async function requestPurchaseRecovery(email) {
  if (USE_MOCK) {
    await delay(400)
    // Real backend: looks up orders by email, emails a signed recovery link.
    // Always returns success regardless of whether the email has purchases,
    // so the endpoint can't be used to test which emails have bought something.
    return { message: 'If that email has purchases, a recovery link has been sent.' }
  }
  return realFetch('/orders/recover', { method: 'POST', body: JSON.stringify({ email }) })
}

// --- Admin (stub — real auth lives in the backend) ----------------------------

export async function adminLogin(credentials) {
  if (USE_MOCK) {
    await delay(400)
    throw new ApiError('Admin login requires the backend service. Connect the API to continue.', 501)
  }
  return realFetch('/admin/login', { method: 'POST', body: JSON.stringify(credentials) })
}
