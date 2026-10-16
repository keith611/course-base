import React from 'react'
import { useParams, useLocation, useNavigate, Link } from 'react-router-dom'
import { CheckCircle2, XCircle } from 'lucide-react'

export function PaymentSuccess() {
  const { orderId } = useParams()
  const location = useLocation()
  const accessToken = location.state?.accessToken

  return (
    <div className="container">
      <div className="state-panel">
        <div className="state-icon success"><CheckCircle2 size={30} /></div>
        <h2>Payment successful</h2>
        <p>Your document is ready. We've also emailed you a receipt and access link.</p>
        {accessToken ? (
          <Link className="btn btn-primary" to={`/access/${accessToken}`}>Access your document</Link>
        ) : (
          <Link className="btn btn-primary" to="/recover">Find my purchase</Link>
        )}
        <p style={{ marginTop: 24, fontSize: 'var(--step--1)' }}>Order reference: {orderId}</p>
      </div>
    </div>
  )
}

export function PaymentFailed() {
  const { orderId } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const reason = location.state?.reason

  return (
    <div className="container">
      <div className="state-panel">
        <div className="state-icon error"><XCircle size={30} /></div>
        <h2>Payment didn't go through</h2>
        <p>
          {reason === 'failed' || reason === 'cancelled'
            ? 'The payment was declined or cancelled. No charge was made.'
            : "We couldn't confirm this payment. If you were charged, it will be refunded automatically."}
        </p>
        <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
          <button className="btn btn-primary" onClick={() => navigate(-2)}>Try again</button>
          <Link className="btn btn-ghost" to="/contact">Contact support</Link>
        </div>
        <p style={{ marginTop: 24, fontSize: 'var(--step--1)' }}>Order reference: {orderId}</p>
      </div>
    </div>
  )
}
