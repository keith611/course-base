import React, { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { getDocument, createOrder } from '../services/api.js'
import { PAYMENT_METHODS } from '../services/payments.js'
import { useToast } from '../components/Toast.jsx'
import { useCustomerAuth } from '../contexts/CustomerAuthContext.jsx'

export default function Checkout() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { showToast } = useToast()
  const { customer } = useCustomerAuth()

  const [doc, setDoc] = useState(null)
  const [method, setMethod] = useState('mpesa')
  const [phone, setPhone] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => { getDocument(id).then(setDoc) }, [id])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      const order = await createOrder({ documentId: id })
      navigate(`/pay/${order.id}`, { state: { method, phone } })
    } catch (err) {
      showToast(err.message || 'Could not start checkout. Try again.', 'error')
    } finally {
      setSubmitting(false)
    }
  }

  if (!doc) {
    return <div className="container section"><div className="skeleton" style={{ height: 300 }} /></div>
  }

  return (
    <div className="container section">
      <h2>Checkout</h2>
      <form className="checkout-layout" onSubmit={handleSubmit}>
        <div>
          <div className="form-field">
            <span className="form-label">Purchase account</span>
            <div className="checkout-account-email">{customer?.email}</div>
            <div className="form-hint">Your receipt and access link will be sent to this email.</div>
          </div>

          <h3 style={{ marginTop: 28 }}>Payment method</h3>
          <div className="payment-methods">
            {PAYMENT_METHODS.map((m) => (
              <button
                type="button" key={m.id}
                className={`payment-method ${method === m.id ? 'selected' : ''}`}
                onClick={() => setMethod(m.id)}
              >
                <div>
                  <div className="payment-method-label">{m.label}</div>
                  <div style={{ fontSize: 'var(--step--1)', color: 'var(--text-muted)' }}>{m.hint}</div>
                </div>
              </button>
            ))}
          </div>

          {method === 'mpesa' && (
            <div className="form-field">
              <label htmlFor="phone">M-Pesa phone number</label>
              <input
                id="phone" type="tel" placeholder="07XX XXX XXX" value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
              <div className="form-hint">You'll receive an STK push prompt to confirm payment.</div>
            </div>
          )}
        </div>

        <div className="summary-card">
          <h3 style={{ marginTop: 0 }}>Order summary</h3>
          <div className="summary-row"><span>{doc.title}</span><span>${doc.price.toFixed(2)}</span></div>
          <div className="summary-row"><span>Payment method</span><span>{PAYMENT_METHODS.find((m) => m.id === method)?.label}</span></div>
          <div className="summary-total"><span>Total</span><span>${doc.price.toFixed(2)}</span></div>
          <button type="submit" className="btn btn-primary btn-block" style={{ marginTop: 20 }} disabled={submitting}>
            {submitting ? 'Starting checkout…' : 'Pay now'}
          </button>
        </div>
      </form>
    </div>
  )
}
