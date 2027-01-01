import React, { useEffect, useRef, useState } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Bookmark, LifeBuoy, Mail, Menu, Moon, Search, ShoppingCart, Sun, UserRound, X } from 'lucide-react'
import { useCart } from '../contexts/CartContext.jsx'
import { useCustomerAuth } from '../contexts/CustomerAuthContext.jsx'
import { USE_MOCK } from '../config/api.js'

const NAV_LINKS = [
  { to: '/browse', label: 'Browse' },
  { to: '/categories', label: 'Subjects' },
  { to: '/#how-it-works', label: 'How it works' },
  { to: '/browse?documentType=Past%20Paper', label: 'Past papers' },
  { to: '/browse?documentType=Study%20Guide', label: 'Study guides' },
  { to: '/faq', label: 'FAQ' },
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Contact' },
]

export default function Layout() {
  const [open, setOpen] = useState(false)
  const [theme, setTheme] = useState(() => {
    try {
      return window.localStorage.getItem('coursebase-color-mode') === 'light' ? 'light' : 'dark'
    } catch {
      return 'light'
    }
  })
  const { pathname, search, hash } = useLocation()
  const { items } = useCart()
  const { customer, loading } = useCustomerAuth()
  const menuToggle = useRef(null)
  const closeMenu = useRef(null)

  useEffect(() => { setOpen(false) }, [pathname, search, hash])

  useEffect(() => {
    if (!open) return undefined
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeMenu.current?.focus()
    const handleKey = (event) => {
      if (event.key === 'Escape') setOpen(false)
    }
    const desktop = window.matchMedia('(min-width: 1101px)')
    const handleWidth = () => { if (desktop.matches) setOpen(false) }
    window.addEventListener('keydown', handleKey)
    desktop.addEventListener('change', handleWidth)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKey)
      desktop.removeEventListener('change', handleWidth)
      menuToggle.current?.focus({ preventScroll: true })
    }
  }, [open])

  useEffect(() => {
    try {
      window.localStorage.setItem('coursebase-color-mode', theme)
    } catch {
      return
    }
  }, [theme])

  return (
    <div className="site-shell" data-theme={theme}>
      <header className="site-header">
        <div className="campus-topbar">
          <div className="container">
            <Link className="topbar-contact" to="/contact"><Mail size={13} /> Coursebase support</Link>
            <Link to="/browse"><span className="topbar-new">Explore</span> Discover study resources <span aria-hidden="true">→</span></Link>
          </div>
        </div>
        <div className="container">
          <Link to="/" className="brand" aria-label="Coursebase home" onClick={() => setOpen(false)}>
            <svg className="brand-mark" viewBox="0 0 36 36" aria-hidden="true">
              <path d="M3 7.5 16.5 11v19L3 26.5z" fill="currentColor" />
              <path d="m19 11 14-3.5v19L19 30z" fill="currentColor" opacity=".72" />
              <path d="m7 13 6.5 1.7M7 17.5l6.5 1.7" stroke="white" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
            Coursebase
          </Link>
          <nav className="nav-links" aria-label="Primary">
            {NAV_LINKS.slice(0, 5).map((l) => (
              <Link key={l.to} to={l.to}>{l.label}</Link>
            ))}
          </nav>
          <div className="header-actions">
            <Link to="/browse" className="header-search" aria-label="Search resources" title="Search resources"><Search size={19} /></Link>
            <Link to="/library" className="library-link" aria-label="Study library" title="Study library"
              onClick={() => setOpen(false)}><Bookmark size={19} /><span>Library</span></Link>
            {loading ? <span className="account-loading" aria-label="Checking your account" /> : customer ? (
              <Link className="account-link" to="/account" aria-label="Account" title="Account" onClick={() => setOpen(false)}>
                <span className="account-avatar" aria-hidden="true">{customerInitials(customer)}</span>
                <span className="account-link-label">Account</span>
              </Link>
            ) : (
              <Link className="header-login" to="/account?mode=login" onClick={() => setOpen(false)}><UserRound size={17} /> Sign in</Link>
            )}
            <Link
              to="/cart"
              className="cart-link"
              aria-label={items.length ? `Cart, ${items.length} ${items.length === 1 ? 'item' : 'items'}` : 'Cart, empty'}
              title="Cart"
              onClick={() => setOpen(false)}
            >
              <ShoppingCart size={20} />
              {items.length > 0 && <span className="cart-count" aria-hidden="true">{items.length}</span>}
            </Link>
            <button
              className="theme-toggle"
              type="button"
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
              title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
              onClick={() => setTheme((current) => current === 'dark' ? 'light' : 'dark')}
            >
              {theme === 'dark' ? <Sun size={19} /> : <Moon size={19} />}
            </button>
            <button
              className="nav-toggle"
              ref={menuToggle}
              type="button"
              aria-label={open ? 'Close menu' : 'Open menu'}
              aria-expanded={open}
              aria-controls="mobile-drawer"
              onClick={() => setOpen((o) => !o)}
            >
              {open ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>
      </header>
      {open && <div className="mobile-drawer-overlay" onClick={() => setOpen(false)}>
        <nav id="mobile-drawer" className="mobile-drawer" aria-label="Mobile" onClick={(event) => event.stopPropagation()}>
          <div className="mobile-drawer-heading"><strong>Coursebase</strong>
            <button ref={closeMenu} type="button" aria-label="Close menu" onClick={() => setOpen(false)}><X size={22} /></button>
          </div>
          {!loading && <Link to={customer ? '/account' : '/account?mode=login'} onClick={() => setOpen(false)}>{customer ? 'Account' : 'Log in'}</Link>}
          {NAV_LINKS.map((l) => <Link key={l.to} to={l.to} onClick={() => setOpen(false)}>{l.label}</Link>)}
          <Link to="/library" onClick={() => setOpen(false)}>Study library</Link>
          <button className="drawer-theme-toggle" type="button"
            onClick={() => setTheme((current) => current === 'dark' ? 'light' : 'dark')}>
            {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            Switch to {theme === 'dark' ? 'light' : 'dark'} mode
          </button>
        </nav>
      </div>}

      <main>
        <div className="route-transition" key={pathname}>
          <Outlet />
        </div>
      </main>

      <Footer />
    </div>
  )
}

function customerInitials(customer) {
  const displayName = customer.fullName?.trim()
  const parts = (displayName || customer.email?.split('@')[0] || '').split(/[\s._-]+/).filter(Boolean)
  if (parts.length > 1) return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
  return (parts[0] || '?').slice(0, 2).toUpperCase()
}

function Footer() {
  const navigate = useNavigate()
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-cta">
          <div><p className="section-kicker">Your next study session</p><h2>Find your next resource.</h2>
            <p>Search the Coursebase catalogue by course, subject or document type.</p></div>
          <form onSubmit={(event) => {
            event.preventDefault()
            const q = new FormData(event.currentTarget).get('q')?.toString().trim()
            navigate('/browse' + (q ? '?q=' + encodeURIComponent(q) : ''))
          }}>
            <input name="q" aria-label="Search the resource catalogue" placeholder="Search by course or subject" />
            <button className="btn btn-primary" type="submit"><Search size={17} /> Search</button>
          </form>
        </div>
        <div className="footer-grid">
          <div>
            <h4>Coursebase</h4>
            <p style={{ color: 'var(--text-muted)', maxWidth: '32ch' }}>
              Study papers, lecture notes and revision materials in one searchable library.
            </p>
          </div>
          <div>
            <h4>Explore</h4>
            <Link to="/browse">All resources</Link>
            <Link to="/categories">Subjects</Link>
            <Link to="/about">About</Link>
          </div>
          <div>
            <h4>Legal</h4>
            <Link to="/terms">Terms of service</Link>
            <Link to="/privacy">Privacy policy</Link>
            <Link to="/refund-policy">Refund policy</Link>
            <Link to="/copyright">Report copyright issue</Link>
            <Link to="/image-credits">Photo credits</Link>
          </div>
          <div>
            <h4>Support</h4>
            <Link to="/contact"><LifeBuoy size={14} /> Contact</Link>
            <Link to="/faq">FAQ</Link>
            <Link to="/recover">Recover a purchase</Link>
            <Link to="/library">Study library</Link>
            <Link to="/contact">Get help</Link>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} Coursebase. All rights reserved.</span>
          {USE_MOCK && <span>Development demo data</span>}
        </div>
      </div>
    </footer>
  )
}
