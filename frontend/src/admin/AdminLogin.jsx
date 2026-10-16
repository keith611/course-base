import React, { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAdminAuth } from './AdminAuthContext.jsx'

export default function AdminLogin() {
  const { login, admin } = useAdminAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (admin) {
    navigate('/admin', { replace: true })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      await login(email, password)
      navigate(location.state?.from?.pathname || '/admin', { replace: true })
    } catch (err) {
      setError(err.message || 'Sign in failed')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="admin-shell">
      <div className="admin-login-card">
        <h2 style={{ marginTop: 0 }}>Admin sign in</h2>
        <p>Manage documents, universities, categories and purchases.</p>
        <form onSubmit={handleSubmit}>
          <div className="form-field">
            <label htmlFor="admin-email">Email</label>
            <input id="admin-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="form-field">
            <label htmlFor="admin-password">Password</label>
            <input id="admin-password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          {error && <div className="form-error" style={{ marginBottom: 16 }}>{error}</div>}
          <button className="btn btn-primary btn-block" disabled={submitting}>
            {submitting ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
        <p style={{ fontSize: 'var(--step--1)', marginTop: 20 }}>
          Uses the seeded account (<code>admin@coursebase.example</code>) until you create your own via
          <code> python create_admin.py</code> on the backend.
        </p>
      </div>
    </div>
  )
}
