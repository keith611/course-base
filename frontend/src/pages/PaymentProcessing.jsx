import React, { useEffect, useRef, useState } from 'react'
import { useParams, useNavigate, useLocation } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { getOrder, confirmOrderAccess } from '../services/api.js'
import { initiatePayment, pollPaymentStatus } from '../services/payments.js'

export default function PaymentProcessing() {
  const { orderId } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const { method = 'mpesa', phone } = location.state || {}
  const [statusText, setStatusText] = useState('Starting payment…')
  const ran = useRef(false)

  useEffect(() => {
    if (ran.current) return
    ran.current = true

    async function run() {
      try {
        const order = await getOrder(orderId)
        setStatusText(
          method === 'mpesa' ? 'Sending payment request to your phone…' :
          method === 'paypal' ? 'Connecting to PayPal…' :
          'Processing your card payment…'
        )
        await initiatePayment({ orderId, amount: order.amount, method, meta: { phone } })

        setStatusText('Waiting for payment confirmation…')
        const result = await pollPaymentStatus({ orderId, method })

        if (result.status === 'successful') {
          const { accessToken } = await confirmOrderAccess(orderId)
          navigate(`/pay/${orderId}/success`, { state: { accessToken } })
        } else {
          navigate(`/pay/${orderId}/failed`, { state: { reason: result.status } })
        }
      } catch (err) {
        navigate(`/pay/${orderId}/failed`, { state: { reason: err.message } })
      }
    }
    run()
  }, [orderId])

  return (
    <div className="container">
      <div className="state-panel">
        <div className="state-icon pending"><Loader2 size={28} className="spin" /></div>
        <h2>Processing your payment</h2>
        <p>{statusText}</p>
        <p style={{ fontSize: 'var(--step--1)' }}>Don't close this window — this only takes a moment.</p>
      </div>
      <style>{`.spin { animation: spin 1s linear infinite; } @keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  )
}
