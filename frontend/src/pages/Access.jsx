import React, { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { Download, FileText, AlertTriangle } from 'lucide-react'
import { getAccess, requestPurchaseRecovery, downloadAccess, redeemPurchaseRecovery } from '../services/api.js'
import { useToast } from '../components/Toast.jsx'

export function PurchaseAccess() {
  const { token } = useParams()
  const [access, setAccess] = useState(null)
  const [error, setError] = useState(null)
  const { showToast } = useToast()

  useEffect(() => {
    getAccess(token).then(setAccess).catch((e) => setError(e.message))
  }, [token])

  if (error) {
    return (
      <div className="container">
        <div className="state-panel">
          <div className="state-icon error"><AlertTriangle size={28} /></div>
          <h2>This link isn't valid</h2>
          <p>{error}</p>
          <Link className="btn btn-primary" to="/recover">Request a new access link</Link>
        </div>
      </div>
    )
  }

  if (!access) {
    return <div className="container section"><div className="skeleton" style={{ height: 200 }} /></div>
  }

  return (
    <div className="container">
      <div className="state-panel">
        <div className="state-icon success"><FileText size={28} /></div>
        <h2>{access.document.title}</h2>
        <p>{access.document.universityName} · {access.document.courseCode}</p>
        <button
          className="btn btn-primary"
          disabled={access.downloadCount >= access.downloadLimit}
          onClick={() => {
            try {
              downloadAccess(token)
              setAccess((current) => ({ ...current, downloadCount: current.downloadCount + 1 }))
            } catch (err) {
              showToast(err.message, 'error')
            }
          }}
        >
          <Download size={18} /> Download document
        </button>
        <p style={{ marginTop: 20, fontSize: 'var(--step--1)' }}>
          {access.downloadLimit - access.downloadCount} of {access.downloadLimit} downloads remaining ·
          link expires {new Date(access.expiresAt).toLocaleString()}
        </p>
      </div>
    </div>
  )
}

export function RedeemPurchases() {
  const { token } = useParams()
  const [links, setLinks] = useState(null)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleRedeem = async () => {
    if (submitting || links !== null) return
    setSubmitting(true)
    setError('')
    try {
      const result = await redeemPurchaseRecovery(token)
      setLinks(result)
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="container section">
      <div className="state-panel">
        <h2>Recover your purchases</h2>
        {error ? <><p role="alert">{error}</p><Link to="/recover" className="btn btn-primary">Request a new link</Link></>
          : links === null ? <>
            <p>Tap below to securely restore access to your purchases. This link can only be used once.</p>
            <button type="button" className="btn btn-primary" disabled={submitting} onClick={handleRedeem}>
              {submitting ? 'Recovering your purchases…' : 'Restore my purchases'}
            </button>
          </>
          : links.length === 0 ? <p>No purchases found.</p>
          : links.map((link, index) => (
            <Link key={link.accessToken} to={`/access/${link.accessToken}`} className="btn btn-ghost">
              Open document {index + 1}
            </Link>
          ))}
      </div>
    </div>
  )
}

export function RecoverPurchases() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const { showToast } = useToast()

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      await requestPurchaseRecovery(email)
      setSent(true)
    } catch (err) {
      showToast(err.message || 'Something went wrong. Try again.', 'error')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="container section" style={{ maxWidth: 480 }}>
      <h2>Recover your purchases</h2>
      <p>Enter the email you used at checkout and we'll send a secure link to access your documents again.</p>
      {sent ? (
        <div className="state-panel" style={{ padding: 'var(--space-6) 0' }}>
          <p>If that email has purchases, a recovery link is on its way. It'll expire after a short time for your security.</p>
        </div>
      ) : (
        <form onSubmit={handleSubmit}>
          <div className="form-field">
            <label htmlFor="recover-email">Email address</label>
            <input
              id="recover-email" type="email" required value={email}
              onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com"
            />
          </div>
          <button className="btn btn-primary btn-block" disabled={submitting}>
            {submitting ? 'Sending…' : 'Send recovery link'}
          </button>
        </form>
      )}
    </div>
  )
}
