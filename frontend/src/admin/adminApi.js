// ---------------------------------------------------------------------------
// Admin API service.
//
// Unlike src/services/api.js, this never falls back to mock data — the
// admin panel manages real records, so it always talks to the backend.
// Every call attaches the admin's bearer token. A 401 response clears the
// stored session and redirects to /admin/login via AdminAuthContext.
// ---------------------------------------------------------------------------

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000/api'
const TOKEN_KEY = 'coursebase_admin_token'

export class ApiError extends Error {
  constructor(message, status) {
    super(message)
    this.status = status
  }
}

export function getStoredToken() {
  return sessionStorage.getItem(TOKEN_KEY)
}

export function storeToken(token) {
  sessionStorage.setItem(TOKEN_KEY, token)
}

export function clearToken() {
  sessionStorage.removeItem(TOKEN_KEY)
}

async function request(path, options = {}) {
  const token = getStoredToken()
  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: {
      ...(options.body && !(options.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  })

  if (res.status === 401 && token) {
    clearToken()
    window.location.href = '/admin/login'
    throw new ApiError('Session expired — please sign in again.', 401)
  }

  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new ApiError(body.message || body.detail || `Request failed (${res.status})`, res.status)
  }
  if (res.status === 204) return null
  return res.json()
}

// --- Auth --------------------------------------------------------------------

export function login(email, password) {
  return request('/admin/login', { method: 'POST', body: JSON.stringify({ email, password }) })
}

export function getMe() {
  return request('/admin/me')
}

// --- Documents -----------------------------------------------------------------

export function listDocuments(params = {}) {
  const query = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== '' && v !== null))
  return request(`/admin/documents?${query.toString()}`)
}

export function getDocument(uuid) {
  return request(`/admin/documents/${uuid}`)
}

export function createDocument(formData) {
  return request('/admin/documents', { method: 'POST', body: formData })
}

export function updateDocument(uuid, payload) {
  return request(`/admin/documents/${uuid}`, { method: 'PUT', body: JSON.stringify(payload) })
}

export function publishDocument(uuid) {
  return request(`/admin/documents/${uuid}/publish`, { method: 'POST' })
}

export function unpublishDocument(uuid) {
  return request(`/admin/documents/${uuid}/unpublish`, { method: 'POST' })
}

export function archiveDocument(uuid) {
  return request(`/admin/documents/${uuid}/archive`, { method: 'POST' })
}

export function replaceDocumentFile(uuid, formData) {
  return request(`/admin/documents/${uuid}/replace-file`, { method: 'POST', body: formData })
}

export function replaceDocumentPreview(uuid, formData) {
  return request(`/admin/documents/${uuid}/replace-preview`, { method: 'POST', body: formData })
}

export function deleteDocument(uuid) {
  return request(`/admin/documents/${uuid}`, { method: 'DELETE' })
}

export function permanentlyDeleteDocument(uuid) {
  return request(`/admin/documents/${uuid}/permanent`, { method: 'DELETE' })
}

// --- Catalog management ------------------------------------------------------

export function listUniversities() {
  return request('/admin/universities')
}
export function createUniversity(payload) {
  return request('/admin/universities', { method: 'POST', body: JSON.stringify(payload) })
}
export function updateUniversity(id, payload) {
  return request(`/admin/universities/${id}`, { method: 'PUT', body: JSON.stringify(payload) })
}
export function disableUniversity(id) {
  return request(`/admin/universities/${id}/disable`, { method: 'POST' })
}

export function listCategories() {
  return request('/admin/categories')
}
export function createCategory(payload) {
  return request('/admin/categories', { method: 'POST', body: JSON.stringify(payload) })
}
export function importCategories(names) {
  return request('/admin/categories/import', { method: 'POST', body: JSON.stringify({ names }) })
}
export function updateCategory(id, payload) {
  return request(`/admin/categories/${id}`, { method: 'PUT', body: JSON.stringify(payload) })
}
export function disableCategory(id) {
  return request(`/admin/categories/${id}/disable`, { method: 'POST' })
}

export function listCountries() {
  return request('/admin/countries')
}
export function createCountry(payload) {
  return request('/admin/countries', { method: 'POST', body: JSON.stringify(payload) })
}

export function listDocumentTypes() {
  return request('/admin/document-types')
}
export function createDocumentType(name) {
  return request(`/admin/document-types?name=${encodeURIComponent(name)}`, { method: 'POST' })
}

export function listCourses() {
  return request('/admin/courses')
}
export function createCourse(payload) {
  return request('/admin/courses', { method: 'POST', body: JSON.stringify(payload) })
}
export function importCourses(names) {
  return request('/admin/courses/import', { method: 'POST', body: JSON.stringify({ names }) })
}

// --- Purchases & analytics -------------------------------------------------

export function listPurchases(params = {}) {
  const query = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== '' && v !== null))
  return request(`/admin/purchases?${query.toString()}`)
}

export function listReviews(params = {}) {
  const query = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== '' && v !== null))
  return request(`/admin/reviews?${query.toString()}`)
}

export function updateReview(uuid, payload) {
  return request(`/admin/reviews/${uuid}`, { method: 'PUT', body: JSON.stringify(payload) })
}

export function getAnalytics() {
  return request('/admin/analytics')
}
