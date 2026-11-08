import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ShieldCheck, Zap, Globe2, Wallet } from 'lucide-react'
import { SearchBar, DocumentCard, DocumentCardSkeleton, CategoryPill } from '../components/Catalog.jsx'
import FaqList from '../components/FaqList.jsx'
import { searchDocuments, getCategories } from '../services/api.js'
import heroImage from '../assets/hero.jpg'

export default function Home() {
  const navigate = useNavigate()
  const [featured, setFeatured] = useState(null)
  const [recent, setRecent] = useState(null)
  const [categories, setCategories] = useState([])
  const [categoriesError, setCategoriesError] = useState(false)

  useEffect(() => {
    searchDocuments({ sort: 'popular' }).then((r) => setFeatured(r.results.slice(0, 4)))
    searchDocuments({ sort: 'newest' }).then((r) => setRecent(r.results.slice(0, 4)))
    getCategories().then((c) => setCategories(c.slice(0, 10))).catch(() => setCategoriesError(true))
  }, [])

  useEffect(() => {
    const sections = document.querySelectorAll('.home-reveal')
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) {
      sections.forEach((section) => section.classList.add('is-visible'))
      return
    }

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible')
          observer.unobserve(entry.target)
        }
      })
    }, { threshold: 0.12, rootMargin: '0px 0px -32px 0px' })

    sections.forEach((section) => observer.observe(section))
    return () => observer.disconnect()
  }, [])

  return (
    <>
      <section className="hero">
        <div className="container">
          <div>
            <h1>Find the right paper. Prepare with confidence.</h1>
            <p className="hero-sub">
              Discover university past papers, notes, revision materials and academic resources
              from institutions around the world.
            </p>
            <SearchBar onSubmit={(q) => navigate(`/browse?q=${encodeURIComponent(q)}`)} />
            <div className="hero-quick-searches" aria-label="Popular searches">
              <span>Popular:</span>
              {['Past papers', 'Lecture notes', 'Study guides'].map((query) => (
                <button
                  key={query}
                  type="button"
                  onClick={() => navigate(`/browse?q=${encodeURIComponent(query)}`)}
                >
                  {query}
                </button>
              ))}
            </div>
            <div className="hero-ctas">
              <button className="btn hero-browse-secondary" onClick={() => navigate('/browse')}>Browse documents</button>
            </div>
            <div className="hero-trust-row" aria-label="Purchase information">
              <ShieldCheck size={16} aria-hidden="true" />
              <span>Page previews where available</span>
              <span className="hero-trust-separator" aria-hidden="true">·</span>
              <span>Secure access after verified payment</span>
            </div>
          </div>
          <div className="hero-image">
            <img
              src={heroImage}
              alt="A student studying with a laptop and open textbooks at a table in a university library"
            />
          </div>
        </div>
      </section>

      <section className="section section-alt home-reveal">
        <div className="container">
          <div className="section-head">
            <div>
              <h2>Popular categories</h2>
              <p>Find materials organized by subject area.</p>
            </div>
          </div>
          {categoriesError && <p className="form-error" role="alert">Categories couldn’t be loaded. Please try again later.</p>}
          <div className="category-grid">
            {categories.map((c, index) => <CategoryPill key={c.id} category={c} index={index} />)}
          </div>
        </div>
      </section>

      <section className="section home-reveal">
        <div className="container">
          <div className="section-head">
            <div>
              <h2>Featured documents</h2>
              <p>A selection of widely used resources.</p>
            </div>
            <button className="btn btn-ghost" onClick={() => navigate('/browse')}>View all</button>
          </div>
          <div className="grid grid-4">
            {featured
              ? featured.map((d) => <DocumentCard key={d.id} doc={d} />)
              : Array.from({ length: 4 }).map((_, i) => <DocumentCardSkeleton key={i} />)}
          </div>
        </div>
      </section>

      <section className="section section-alt home-reveal">
        <div className="container">
          <div className="section-head">
            <div>
              <h2>Recently added</h2>
              <p>The latest documents published on Coursebase.</p>
            </div>
          </div>
          <div className="grid grid-4">
            {recent
              ? recent.map((d) => <DocumentCard key={d.id} doc={d} />)
              : Array.from({ length: 4 }).map((_, i) => <DocumentCardSkeleton key={i} />)}
          </div>
        </div>
      </section>

      <section className="section home-reveal">
        <div className="container">
          <div className="section-head">
            <div>
              <h2>How it works</h2>
            </div>
          </div>
          <div className="steps">
            <Step index="1" title="Search" body="Find your university, course or paper by keyword or filter." />
            <Step index="2" title="Preview" body="Check a limited preview before you commit to buying." />
            <Step index="3" title="Pay" body="Sign in, then pay securely with Visa or Mastercard." />
            <Step index="4" title="Download" body="Get secure access instantly, plus a copy by email." />
          </div>
        </div>
      </section>

      <section className="section section-alt home-reveal">
        <div className="container">
          <div className="section-head"><h2>Why use Coursebase</h2></div>
          <div className="grid grid-4">
            <Why icon={<ShieldCheck size={22} />} title="Verified resources" body="Every document is reviewed and published by our academic team." />
            <Why icon={<Zap size={22} />} title="Instant access" body="Get your document the moment payment is confirmed." />
            <Why icon={<Globe2 size={22} />} title="Global coverage" body="Materials from universities across multiple countries." />
            <Why icon={<Wallet size={22} />} title="Affordable" body="Pay only for what you need, from as little as $1.50." />
          </div>
        </div>
      </section>

      <section className="section home-reveal">
        <div className="container" style={{ maxWidth: 720 }}>
          <div className="section-head"><h2>Frequently asked questions</h2></div>
          <FaqList />
        </div>
      </section>
    </>
  )
}

function Step({ index, title, body }) {
  return (
    <div className="step-item">
      <span className="step-index">{index}</span>
      <h3 style={{ fontSize: 'var(--step-1)' }}>{title}</h3>
      <p>{body}</p>
    </div>
  )
}

function Why({ icon, title, body }) {
  return (
    <div>
      <div style={{ color: 'var(--signal-blue)', marginBottom: 12 }}>{icon}</div>
      <h3 style={{ fontSize: 'var(--step-1)' }}>{title}</h3>
      <p>{body}</p>
    </div>
  )
}
