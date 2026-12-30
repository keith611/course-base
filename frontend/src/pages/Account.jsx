import React, { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { LogOut, UserRound } from 'lucide-react'
import { useCustomerAuth } from '../contexts/CustomerAuthContext.jsx'

export default function Account() {
    const { customer, loading, login, register, logout } = useCustomerAuth()
    const navigate = useNavigate()
    const [params] = useSearchParams()
    const [mode, setMode] = useState(params.get('mode') === 'login' ? 'login' : 'register')
    useEffect(() => {
        setMode(params.get('mode') === 'login' ? 'login' : 'register')
        setError('')
    }, [params])
    const [fullName, setFullName] = useState('')
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [error, setError] = useState('')
    const [submitting, setSubmitting] = useState(false)

    const handleSubmit = async (event) => {
        event.preventDefault()
        setError('')
        setSubmitting(true)
        try {
            if (mode === 'register') {
                await register({ email, password, fullName })
            } else {
                await login({ email, password })
            }
            navigate('/', { replace: true })
        } catch (authError) {
            setError(authError.message || 'Could not sign in. Try again.')
        } finally {
            setSubmitting(false)
        }
    }

    if (loading) return <div className="container section">Loading account…</div>

    if (customer) {
        return (
            <div className="container section account-page">
                <section className="account-panel account-summary">
                    <div className="account-icon"><UserRound size={22} /></div>
                    <h1>Your account</h1>
                    <p>Signed in as <strong>{customer.email}</strong></p>
                    <button className="btn btn-ghost" onClick={() => { logout(); navigate('/') }}>
                        <LogOut size={17} /> Sign out
                    </button>
                </section>
            </div>
        )
    }

    return (
        <div className="container section account-page">
            <section className="account-panel">
                <div className="account-icon"><UserRound size={22} /></div>
                <h1>{mode === 'register' ? 'Create your account' : 'Welcome back'}</h1>
                <p>{mode === 'register' ? 'Browse freely. Sign in is only required when you buy.' : 'Sign in to continue to your purchase.'}</p>

                <div className="account-tabs" role="tablist" aria-label="Account access">
                    <button
                        type="button"
                        role="tab"
                        aria-selected={mode === 'register'}
                        className={mode === 'register' ? 'active' : ''}
                        onClick={() => { setMode('register'); setError('') }}
                    >
                        Create account
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={mode === 'login'}
                        className={mode === 'login' ? 'active' : ''}
                        onClick={() => { setMode('login'); setError('') }}
                    >
                        Sign in
                    </button>
                </div>

                <form onSubmit={handleSubmit}>
                    {mode === 'register' && (
                        <div className="form-field">
                            <label htmlFor="customer-name">Full name</label>
                            <input
                                id="customer-name"
                                type="text"
                                autoComplete="name"
                                value={fullName}
                                onChange={(event) => setFullName(event.target.value)}
                                required
                            />
                        </div>
                    )}
                    <div className="form-field">
                        <label htmlFor="customer-email">Email address</label>
                        <input
                            id="customer-email"
                            type="email"
                            autoComplete="email"
                            value={email}
                            onChange={(event) => setEmail(event.target.value)}
                            required
                        />
                    </div>
                    <div className="form-field">
                        <label htmlFor="customer-password">Password</label>
                        <input
                            id="customer-password"
                            type="password"
                            autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                            minLength={8}
                            maxLength={72}
                            value={password}
                            onChange={(event) => setPassword(event.target.value)}
                            required
                        />
                        {mode === 'register' && <div className="form-hint">Use at least 8 characters.</div>}
                    </div>
                    {error && <div className="form-error account-error" role="alert">{error}</div>}
                    <button className="btn btn-primary btn-block" disabled={submitting}>
                        {submitting ? 'Please wait…' : mode === 'register' ? 'Create account' : 'Sign in'}
                    </button>
                </form>
            </section>
        </div>
    )
}
