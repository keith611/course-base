import React, { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Clock, CheckCircle2, CircleAlert } from 'lucide-react'
import { getOrder, confirmOrderAccess } from '../services/api.js'

export default function HostedCheckoutReturn() {
  const { orderId } = useParams()
  const [order, setOrder] = useState(null)
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    setOrder(null)
    setError(false)
    getOrder(orderId).then(async (result) => {
      // The backend only issues access once the order is paid.
      if (result.status?.toLowerCase() === 'paid') {
        const access = await confirmOrderAccess(orderId).catch(() => null)
        result = { ...result, accessToken: access?.accessToken }
      }
      if (active) setOrder(result)
    })
      .catch(() => { if (active) setError(true) })
    return () => { active = false }
  }, [orderId, attempt])

  const status = order?.status?.toLowerCase()
  const complete = ['paid', 'successful', 'completed'].includes(status)
  const ended = ['failed', 'cancelled', 'expired', 'refunded'].includes(status)
  const Icon = complete ? CheckCircle2 : ended || error ? CircleAlert : Clock
  const heading = error ? 'Order details unavailable' : !order ? 'Loading your order…'
    : complete ? 'Purchase completed' : ended ? 'Checkout ended' : 'Your order is pending'

  return (
    <div className="container">
      <div className="state-panel" role="status">
        <div className={`state-icon ${complete ? 'success' : ended || error ? 'error' : 'pending'}`}><Icon size={30} /></div>
        <h1>{heading}</h1>
        <p>
          {error ? 'We couldn’t load your order. Please try again.'
            : !order ? 'Checking your order details.'
            : complete ? 'Your purchase is ready. Open your purchase to access the document.'
            : ended ? 'This checkout is no longer active. You can return to the catalogue or contact support.'
            : 'Your payment may take a moment to appear. Refresh the order status shortly.'}
        </p>
        {complete && (order.accessToken
          ? <Link className="btn btn-primary" to={'/access/' + encodeURIComponent(order.accessToken)}>Access your document</Link>
          : <Link className="btn btn-primary" to="/recover">Find my purchase</Link>)}
        {(error || (order && !complete && !ended)) && (
          <button className="btn btn-primary" onClick={() => setAttempt((n) => n + 1)}>Refresh order status</button>
        )}
        {ended && <Link className="btn btn-ghost" to="/browse">Browse resources</Link>}
        <p style={{ marginTop: 24, fontSize: 'var(--step--1)' }}>Order reference: {orderId}</p>
      </div>
    </div>
  )
}
