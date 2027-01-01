import React, { useEffect, useState } from 'react'
import { Link, useParams, useNavigate } from 'react-router-dom'
import { getDocument, createOrder } from '../services/api.js'
import { createPolarCheckout } from '../services/payments.js'
import { USE_MOCK } from '../config/api.js'
import { ExternalLink } from 'lucide-react'
import { useCustomerAuth } from '../contexts/CustomerAuthContext.jsx'
import { formatPrice } from '../services/formatPrice.js'
import PageHeading from '../components/PageHeading.jsx'

export default function Checkout() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { customer } = useCustomerAuth()

  const [doc, setDoc] = useState(null)
  const [loadError, setLoadError] = useState(false)
  const [orderId, setOrderId] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [checkoutError, setCheckoutError] = useState('')

  useEffect(() => {
    let active = true
    setDoc(null)
    setLoadError(false)
    setOrderId(null)
    setCheckoutError('')
    getDocument(id).then((value) => { if (active) setDoc(value) })
      .catch(() => { if (active) setLoadError(true) })
    return () => { active = false }
  }, [id])

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (submitting) return
    setCheckoutError('')
    setSubmitting(true)
    try {
      const currentOrderId = orderId || (await createOrder({ documentId: id })).id
      setOrderId(currentOrderId)
      if (USE_MOCK) {
        navigate(`/pay/${currentOrderId}`, { state: { method: 'card' } })
        return
      }
      const { checkoutUrl } = await createPolarCheckout(currentOrderId)
      if (!checkoutUrl) throw new Error('The hosted checkout is unavailable. Please try again.')
      window.location.assign(checkoutUrl)
    } catch (err) {
      setCheckoutError(err.message || 'Could not start checkout. Try again.')
    } finally {
      setSubmitting(false)
    }
  }

  if (loadError) {
    return <div className="container section"><div className="state-panel">
      <h1>Resource unavailable</h1>
      <p>We couldn’t load this document for checkout.</p>
      <Link className="btn btn-primary" to="/browse">Browse resources</Link>
    </div></div>
  }

  if (!doc) {
    return <div className="container section"><div className="skeleton" style={{ height: 300 }} /></div>
  }

  return (
    <div className="container section checkout-page">
      <Link className="page-back" to={'/documents/' + id}>← Back to resource</Link>
      <PageHeading label="Checkout" title="Review your order">Complete checkout for this Coursebase document.</PageHeading>
      <form className="checkout-layout" onSubmit={handleSubmit}>
        <div>
          <div className="form-field">
            <span className="form-label">Purchase account</span>
            <div className="checkout-account-email">{customer?.email}</div>
            <div className="form-hint">This is the account associated with your purchase.</div>
          </div>

          <h3 style={{ marginTop: 28 }}>Hosted checkout</h3>
          <div className="payment-methods">
              <div className="payment-method selected">
                <div>
                  <div className="payment-method-label">Polar checkout</div>
                  <div style={{ fontSize: 'var(--step--1)', color: 'var(--text-muted)' }}>
                    Continue to Polar to choose an available payment method and complete your purchase.
                  </div>
                </div>
              </div>
          </div>

        </div>

        <div className="summary-card">
          <h3 style={{ marginTop: 0 }}>Order summary</h3>
          <div className="summary-row"><span>{doc.title}</span><span>{formatPrice(doc.price, doc.currency)}</span></div>
          <div className="summary-row"><span>Purchase type</span><span>One-time</span></div>
          <div className="summary-total"><span>Total</span><span>{formatPrice(doc.price, doc.currency)}</span></div>
          {checkoutError && <p className="form-error" role="alert">{checkoutError} You can try again.</p>}
          <button type="submit" className="btn btn-primary btn-block" style={{ marginTop: 20 }} disabled={submitting}>
            {submitting ? 'Starting checkout…' : <>{USE_MOCK ? 'Continue to demo checkout' : 'Continue to Polar'} <ExternalLink size={16} /></>}
          </button>
        </div>
      </form>
    </div>
  )
}
