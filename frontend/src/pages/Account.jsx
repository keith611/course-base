import React, { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowRight, ArrowUpRight, BookOpen, Download, Eye, EyeOff, FileText, LogOut, Mail, LockKeyhole, UserRound } from 'lucide-react'
import { useCustomerAuth } from '../contexts/CustomerAuthContext.jsx'
import studyPhoto from '../assets/hero-optimized.jpg'

export default function Account() {
    const { customer, loading, login, register, logout } = useCustomerAuth()
    const navigate = useNavigate()
    const location = useLocation()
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
    const [showPassword, setShowPassword] = useState(false)
    const [shake, setShake] = useState(false)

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
            const destination = location.state?.from
            navigate(destination ? destination.pathname + destination.search + destination.hash : '/', { replace: true })
        } catch (authError) {
            const incorrectCredentials = mode === 'login' && (authError.status === 401 || /invalid email or password/i.test(authError.message))
            setError(incorrectCredentials ? 'Wrong email or password. Please try again.' : authError.message || 'Could not sign in. Try again.')
            if (incorrectCredentials) {
                setShake(true)
                window.setTimeout(() => setShake(false), 600)
            }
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
        <div className="account-experience">
          <div className="container">
            <div className="account-layout">
              <aside className="account-showcase">
                <div className="account-showcase-copy">
                  <span className="account-showcase-kicker"><BookOpen size={15} /> Student resource library</span>
                  <h2>Your next study session starts here.</h2>
                  <p>Find course materials, preview documents and return to your purchases whenever you need them.</p>
                </div>
                <div className="account-showcase-photo">
                  <img src={studyPhoto} alt="" />
                  <div className="account-photo-label"><FileText size={17} /> Papers, notes & guides</div>
                </div>
                <div className="account-showcase-features">
                  <span><FileText size={16} /> Document previews</span>
                  <span><Download size={16} /> Digital downloads</span>
                </div>
              </aside>
              <section className="account-panel account-form-panel">
                <p className="section-kicker">Coursebase account</p>
                <h1>{mode === 'register' ? 'Create your account' : 'Welcome back'}</h1>
                <p className="account-intro">{mode === 'register' ? 'Set up your student account to purchase and access resources.' : 'Sign in to access your account and study resources.'}</p>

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
                            <div className="account-input"><UserRound size={18} aria-hidden="true" /><input
                                id="customer-name"
                                type="text"
                                autoComplete="name"
                                placeholder="Your full name"
                                value={fullName}
                                onChange={(event) => setFullName(event.target.value)}
                                required
                            /></div>
                        </div>
                    )}
                    <div className="form-field">
                        <label htmlFor="customer-email">Email address</label>
                        <div className="account-input"><Mail size={18} aria-hidden="true" /><input
                            id="customer-email"
                            type="email"
                            autoComplete="email"
                            placeholder="you@example.com"
                            value={email}
                            onChange={(event) => setEmail(event.target.value)}
                            required
                        /></div>
                    </div>
                    <div className="form-field">
                        <label htmlFor="customer-password">Password</label>
                        <div className={`account-input account-password-input ${shake ? 'account-password-shake' : ''}`}><LockKeyhole size={18} aria-hidden="true" /><input
                            id="customer-password"
                            type={showPassword ? 'text' : 'password'}
                            placeholder="Enter your password"
                            autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                            minLength={8}
                            maxLength={72}
                            aria-invalid={Boolean(error && mode === 'login')}
                            aria-describedby={error && mode === 'login' ? 'account-form-error' : undefined}
                            value={password}
                            onChange={(event) => setPassword(event.target.value)}
                            required
                        /><button className="password-visibility" type="button" onClick={() => setShowPassword((visible) => !visible)}
                            aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword}>
                            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                        </button></div>
                        {mode === 'register' && <div className="form-hint">Use at least 8 characters.</div>}
                    </div>
                    {error && <div id="account-form-error" className="form-error account-error" role="alert">{error}</div>}
                    <button className="btn btn-primary btn-block" disabled={submitting}>
                        {submitting ? 'Please wait…' : mode === 'register' ? 'Create account' : 'Sign in'} <ArrowRight size={17} />
                    </button>
                </form>
                <div className="account-browse-link"><Link to="/browse">Explore resources first <ArrowUpRight size={15} /></Link></div>
              </section>
            </div>
          </div>
        </div>
    )
}
