import React, { createContext, useContext, useEffect, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import {
  clearCustomerSession,
  getCurrentCustomer,
  getCustomerToken,
  loginCustomer,
  registerCustomer,
} from '../services/customerAuth.js'

const CustomerAuthContext = createContext(null)

export function CustomerAuthProvider({ children }) {
  const [customer, setCustomer] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!getCustomerToken()) {
      setLoading(false)
      return
    }

    getCurrentCustomer()
      .then(setCustomer)
      .catch(clearCustomerSession)
      .finally(() => setLoading(false))
  }, [])

  const register = async (payload) => {
    const account = await registerCustomer(payload)
    setCustomer(account)
    return account
  }

  const login = async (payload) => {
    const account = await loginCustomer(payload)
    setCustomer(account)
    return account
  }

  const logout = () => {
    clearCustomerSession()
    setCustomer(null)
  }

  return (
    <CustomerAuthContext.Provider value={{ customer, loading, register, login, logout }}>
      {children}
    </CustomerAuthContext.Provider>
  )
}

export function useCustomerAuth() {
  const context = useContext(CustomerAuthContext)
  if (!context) throw new Error('useCustomerAuth must be used within CustomerAuthProvider')
  return context
}

export function RequireCustomer({ children }) {
  const { customer, loading } = useCustomerAuth()
  const location = useLocation()

  if (loading) return <div className="container section">Checking your account…</div>
  if (!customer) return <Navigate to="/account" state={{ from: location }} replace />
  return children
}