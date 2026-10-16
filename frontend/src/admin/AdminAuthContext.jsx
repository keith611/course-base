import React, { createContext, useContext, useEffect, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import * as adminApi from './adminApi.js'

const AdminAuthContext = createContext(null)

export function AdminAuthProvider({ children }) {
  const [admin, setAdmin] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const token = adminApi.getStoredToken()
    if (!token) { setLoading(false); return }
    adminApi.getMe()
      .then(setAdmin)
      .catch(() => adminApi.clearToken())
      .finally(() => setLoading(false))
  }, [])

  const login = async (email, password) => {
    const res = await adminApi.login(email, password)
    adminApi.storeToken(res.accessToken)
    setAdmin(res.admin)
    return res.admin
  }

  const logout = () => {
    adminApi.clearToken()
    setAdmin(null)
  }

  return (
    <AdminAuthContext.Provider value={{ admin, loading, login, logout }}>
      {children}
    </AdminAuthContext.Provider>
  )
}

export function useAdminAuth() {
  const ctx = useContext(AdminAuthContext)
  if (!ctx) throw new Error('useAdminAuth must be used within AdminAuthProvider')
  return ctx
}

export function RequireAdmin({ children }) {
  const { admin, loading } = useAdminAuth()
  const location = useLocation()

  if (loading) {
    return <div className="admin-shell" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>Loading…</div>
  }
  if (!admin) {
    return <Navigate to="/admin/login" state={{ from: location }} replace />
  }
  return children
}
