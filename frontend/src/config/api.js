const LOCAL_API_BASE_URL = 'http://localhost:8000/api'
const PRODUCTION_API_BASE_URL = 'https://course-base.onrender.com/api'
const configuredApiBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim()
const pointsToLocalhost = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(configuredApiBaseUrl || '')
const apiBaseUrl = import.meta.env.PROD && pointsToLocalhost
  ? PRODUCTION_API_BASE_URL
  : configuredApiBaseUrl || (import.meta.env.PROD ? PRODUCTION_API_BASE_URL : LOCAL_API_BASE_URL)

export const API_BASE_URL = apiBaseUrl.replace(/\/+$/, '')

// Keep the mock catalog for local development, but always use the live API in
// production builds so deployed pages cannot silently show the demo dataset.
export const USE_MOCK = import.meta.env.DEV && (import.meta.env.VITE_USE_MOCK ?? 'true') !== 'false'
