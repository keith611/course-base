import React, { useEffect, useRef, useState } from 'react'
import { useParams, useNavigate, useLocation } from 'react-router-dom'
import { loadStripe } from '@stripe/stripe-js'
import { getOrder, confirmOrderAccess } from '../services/api.js'
import { initiatePayment, pollPaymentStatus } from '../services/payments.js'

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
let stripePromise

function getStripe() {
  const key = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY
  if (!key) throw new Error('Card payments are not configured. Please contact support.')
  if (!stripePromise) stripePromise = loadStripe(key)
  return stripePromise
}

function CardForm({ clientSecret, onConfirmed }) {
  const container = useRef(null)
  const stripe = useRef(null)
  const card = useRef(null)
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    let element
    Promise.resolve().then(getStripe).then((instance) => {
      if (!active) return
      if (!instance) throw new Error('Could not load the card payment form.')
      stripe.current = instance
      element = instance.elements().create('card')
      element.mount(container.current)
      card.current = element
      setReady(true)
    }).catch((err) => { if (active) setError(err.message) })
    return () => {
      active = false
      element?.destroy()
      card.current = null
    }
  }, [])

  async function submit(event) {
    event.preventDefault()
    if (!stripe.current || !card.current || busy) return
    setBusy(true)
    setError('')
    try {
      const result = await stripe.current.confirmCardPayment(clientSecret, {
        payment_method: { card: card.current },
      })
      if (result.error) throw new Error(result.error.message)
      await onConfirmed()
    } catch (err) {
      setError(err.message || 'Could not confirm your payment.')
      setBusy(false)
    }
  }

  return (
    <form className="summary-card" onSubmit={submit}>
      <h2>Enter card details</h2>
      <div ref={container} className="card-element" />
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="btn btn-primary btn-block" disabled={!ready || busy}>
        {busy ? 'Confirming payment…' : 'Confirm payment'}
      </button>
    </form>
  )
}

export default function PaymentProcessing() {
  const { orderId } = useParams()
  const navigate = useNavigate()
  const { state } = useLocation()
  const method = state?.method || 'card'
  const attempt = useRef(null)
  const [secret, setSecret] = useState(null)
  const [message, setMessage] = useState('Starting payment…')

  async function finishPayment() {
    setSecret(null)
    setMessage('Waiting for payment confirmation…')
    try {
      for (let i = 0; i < 60; i++) {
        const result = await pollPaymentStatus({ orderId, method })
        if (['paid', 'successful'].includes(result.status)) {
          const { accessToken } = await confirmOrderAccess(orderId)
          navigate(`/pay/${orderId}/success`, { state: { accessToken } })
          return
        }
        if (['failed', 'cancelled', 'refunded'].includes(result.status)) {
          navigate(`/pay/${orderId}/failed`, { state: { reason: result.status } })
          return
        }
        await wait(2000)
      }
      setMessage('Payment is still pending. Check your account or contact support before trying again.')
    } catch (err) {
      setMessage(`Could not confirm payment. Check your account before trying again. ${err.message}`)
    }
  }

  useEffect(() => {
    let active = true
    if (!attempt.current || attempt.current.orderId !== orderId) {
      attempt.current = {
        orderId,
        promise: getOrder(orderId).then((order) =>
          initiatePayment({ orderId, amount: order.amount, method })),
      }
    }
    attempt.current.promise.then((result) => {
      if (!active) return
      if (result.clientSecret) setSecret(result.clientSecret)
      else finishPayment()
    }).catch((err) => {
      if (active) navigate(`/pay/${orderId}/failed`, { state: { reason: err.message } })
    })
    return () => { active = false }
  }, [orderId, method])

  return (
    <div className="container section payment-panel">
      {secret ? <CardForm clientSecret={secret} onConfirmed={finishPayment} /> : (
        <div className="state-panel" role="status">
          <h2>Processing your payment</h2>
          <p>{message}</p>
        </div>
      )}
    </div>
  )
}
