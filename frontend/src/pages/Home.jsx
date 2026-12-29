import React, { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { SearchBar, DocumentCard, DocumentCardSkeleton, CategoryPill } from '../components/Catalog.jsx'
import FaqList from '../components/FaqList.jsx'
import { searchDocuments, getCategories } from '../services/api.js'
import { USE_MOCK } from '../config/api.js'
import StudyShowcase from '../components/StudyShowcase.jsx'
import useScrollReveal from '../hooks/useScrollReveal.js'

export default function Home() {
  const navigate = useNavigate()
  const home = useRef(null)
  useScrollReveal(home)
  const [featured, setFeatured] = useState(null)
  const [recent, setRecent] = useState(null)
  const [categories, setCategories] = useState([])
  const [categoriesError, setCategoriesError] = useState(false)

  useEffect(() => {
    searchDocuments({ sort: 'popular' }).then((r) => setFeatured(r.results.slice(0, 4)))
    searchDocuments({ sort: 'newest' }).then((r) => setRecent(r.results.slice(0, 4)))
    getCategories().then((c) => setCategories(c.slice(0, 10))).catch(() => setCategoriesError(true))
  }, [])

  return (
    <div className="home-page" ref={home}>
      <section className="hero campus-hero">
        <div className="container">
          <div>
            <p className="hero-eyebrow"><span className="eyebrow-dot" /> Campus study marketplace</p>
            <h1>
              Study smarter.<br />
              <em>
                Find your paper.
                <svg className="headline-underline" viewBox="0 0 300 12" preserveAspectRatio="none" aria-hidden="true">
                  <path d="M2 9C79 1 195 1 297 6" pathLength="1" />
                </svg>
              </em>
            </h1>
            <p className="hero-sub">
              Find past papers, lecture notes and study guides for your next class or exam.
            </p>
            <SearchBar placeholder="Search courses, subjects or universities" onSubmit={(q) => navigate(`/browse?q=${encodeURIComponent(q)}`)} />
            <div className="hero-quick-searches" aria-label="Popular searches">
              <span>Popular:</span>
              {[
                ['Past papers', 'Past Paper'],
                ['Lecture notes', 'Lecture Notes'],
                ['Study guides', 'Study Guide'],
              ].map(([label, type]) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => navigate(`/browse?documentType=${encodeURIComponent(type)}`)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <StudyShowcase />
        </div>
      </section>

      <section className="section home-featured">
        <div className="container">
          <div className="section-head">
            <div>
              <p className="section-kicker">The study shelf</p>
              <h2>Popular resources</h2>
              <p>{USE_MOCK ? 'Sample documents for local preview.' : 'Explore the most purchased resources.'}</p>
            </div>
            <button className="btn btn-ghost" onClick={() => navigate('/browse')}>View all documents</button>
          </div>
          <div className="grid grid-4">
            {featured
              ? featured.map((d) => <DocumentCard key={d.id} doc={d} />)
              : Array.from({ length: 4 }).map((_, i) => <DocumentCardSkeleton key={i} />)}
          </div>
        </div>
      </section>

      <section className="section section-alt home-categories">
        <div className="container">
          <div className="section-head">
            <div>
              <h2>Explore by subject</h2>
              <p>Find resources in your field of study.</p>
            </div>
          </div>
          {categoriesError && <p className="form-error" role="alert">Categories couldn’t be loaded. Please try again later.</p>}
          <div className="category-grid">
            {categories.map((c, index) => <CategoryPill key={c.id} category={c} index={index} />)}
          </div>
        </div>
      </section>

      <section className="section section-alt">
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

      <section className="section" id="how-it-works">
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

      <section className="section">
        <div className="container" style={{ maxWidth: 720 }}>
          <div className="section-head"><h2>Frequently asked questions</h2></div>
          <FaqList />
        </div>
      </section>
    </div>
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
