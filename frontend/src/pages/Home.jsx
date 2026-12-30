import React, { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, ArrowUpRight, Star } from 'lucide-react'
import { SearchBar, DocumentCard, DocumentCardSkeleton, CategoryPill } from '../components/Catalog.jsx'
import StudyStory from '../components/StudyStory.jsx'
import FaqList from '../components/FaqList.jsx'
import { searchDocuments, getCategories, getDocumentReviews } from '../services/api.js'
import useScrollReveal from '../hooks/useScrollReveal.js'
import { useStudyLibrary } from '../contexts/StudyLibraryContext.jsx'

const collections = [
  { title: 'Past papers', type: 'Past Paper' },
  { title: 'Lecture notes', type: 'Lecture Notes' },
  { title: 'Study guides', type: 'Study Guide' },
]

const steps = [
  ['Search', 'Find your course, subject or paper.'],
  ['Preview', 'See what’s inside before you buy.'],
  ['Purchase', 'Pay once for the document you need.'],
  ['Download', 'Return to it from your study library.'],
]

export default function Home() {
  const navigate = useNavigate()
  const home = useRef(null)
  useScrollReveal(home)
  const { recent, saved } = useStudyLibrary()
  const [featured, setFeatured] = useState(null)
  const [categories, setCategories] = useState([])
  const [resourceError, setResourceError] = useState(false)
  const [categoryError, setCategoryError] = useState(false)
  const [stories, setStories] = useState([])

  useEffect(() => {
    let active = true
    searchDocuments({ sort: 'popular', pageSize: 6 }).then((r) => {
      if (!active) return
      setFeatured(r.results.slice(0, 6))
      const rated = r.results.filter((doc) => doc.reviewCount > 0).slice(0, 3)
      Promise.all(rated.map(async (doc) => {
        try {
          const data = await getDocumentReviews(doc.id)
          return (data.reviews || []).filter((review) => review.comment?.trim()).slice(0, 1)
            .map((review) => ({ ...review, document: doc }))
        } catch {
          return []
        }
      })).then((results) => { if (active) setStories(results.flat()) })
    }).catch(() => { if (active) { setFeatured([]); setResourceError(true) } })
    getCategories().then((c) => { if (active) setCategories(c) })
      .catch(() => { if (active) setCategoryError(true) })
    return () => { active = false }
  }, [])

  function search(q, categoryId = '') {
    const params = new URLSearchParams()
    if (q.trim()) params.set('q', q.trim())
    if (categoryId) params.set('categoryId', categoryId)
    navigate('/browse' + (params.size ? '?' + params.toString() : ''))
  }

  return (
    <div className="home-page" ref={home}>
      <section className="campus-hero">
        <div className="container hero-grid">
          <div className="hero-copy">
            <p className="hero-eyebrow"><span className="eyebrow-dot" /> Coursebase field notes</p>
            <h1>Stop asking around.<br /><em>Start studying.</em></h1>
            <p className="hero-sub">Past papers, lecture notes and study guides, collected in one searchable library.</p>
            <SearchBar placeholder="What do you want to study today?" categories={categories} onSubmit={search} />
            <div className="hero-quick-searches" aria-label="Popular searches">
              <span>Popular:</span>
              {collections.map(({ title, type }) => (
                <Link key={type} to={'/browse?documentType=' + encodeURIComponent(type)}>{title}</Link>
              ))}
            </div>
            <div className="hero-benefits">
              <Link className="btn btn-primary" to="/browse">Explore resources <ArrowRight size={16} /></Link>
              <Link className="story-how-link" to="/#how-it-works">See how it works <ArrowUpRight size={15} /></Link>
            </div>
          </div>
          <StudyStory />
        </div>
      </section>

      <section className="section study-proof" aria-labelledby="journey-heading">
        <div className="container study-proof-grid">
          <div className="study-proof-heading"><p className="section-kicker">A familiar start</p>
            <h2 id="journey-heading">You have enough to do already.</h2>
            <p>Finding the right material shouldn’t take a dozen messages and three old folders.</p></div>
          <div className="study-proof-list">
            {[
              ['01', 'Buried in a group chat', 'Search for a paper by subject, course or title.'],
              ['02', 'Scattered across folders', 'Browse notes, past papers and guides together.'],
              ['03', 'Not sure what you’re buying', 'Check the available preview and price first.'],
            ].map(([number, problem, solution]) => <article className="study-proof-row" key={number}>
              <span>{number}</span><div><h3>{problem}</h3><p>{solution}</p></div><ArrowRight size={18} aria-hidden="true" />
            </article>)}
          </div>
        </div>
      </section>

      {(recent.length > 0 || saved.length > 0) && (
        <section className="section home-library">
          <div className="container library-strip">
            <div><p className="section-kicker">Your workspace</p><h2>Pick up where you left off</h2>
              <p>{saved.length} saved resource{saved.length === 1 ? '' : 's'} on this device.</p></div>
            <div className="library-strip-links">
              {recent.slice(0, 3).map((doc) => <Link key={doc.id} to={'/documents/' + doc.id}>{doc.title} <ArrowRight size={15} /></Link>)}
              <Link className="btn btn-primary" to="/library">Open study library <ArrowRight size={16} /></Link>
            </div>
          </div>
        </section>
      )}

      <section className="section home-categories">
        <div className="container">
          <div className="section-head centered"><div>
            <p className="section-kicker">Start with a subject</p><h2>Find material for the class you’re taking.</h2>
            <p>Browse a subject, then narrow down to the document you need.</p>
          </div></div>
          {categoryError && <p className="form-error" role="alert">Subjects couldn’t be loaded right now.</p>}
          <div className="category-grid">
            {categories.slice(0, 6).map((c, index) => <CategoryPill key={c.id} category={c} index={index} />)}
          </div>
          <div className="section-more"><Link className="text-link" to="/categories">All subjects <ArrowUpRight size={16} /></Link></div>
        </div>
      </section>

      <section className="section home-featured">
        <div className="container">
          <div className="section-head"><div>
            <p className="section-kicker">From the library</p><h2>Popular with students right now.</h2>
          </div><Link className="text-link" to="/browse">View all resources <ArrowUpRight size={16} /></Link></div>
          {resourceError && <p className="form-error" role="alert">Resources couldn’t be loaded right now.</p>}
          {featured?.length === 0 && !resourceError && <p>No resources are available yet.</p>}
          <div className="grid grid-3">
            {featured ? featured.map((d) => <DocumentCard key={d.id} doc={d} decorativeCover />)
              : Array.from({ length: 6 }).map((_, i) => <DocumentCardSkeleton key={i} />)}
          </div>
        </div>
      </section>

      <section className="section home-steps" id="how-it-works">
        <div className="container">
          <div className="section-head"><div><p className="section-kicker">How it works</p>
            <h2>Find it. Check it. Keep it.</h2><p>Buy one document at a time and return to it when you need it.</p></div></div>
          <div className="steps">
            {steps.map(([title, body], i) => <div className="step-item" key={title}>
              <div className="step-top"><span className="step-index">0{i + 1}</span></div>
              <h3>{title}</h3><p>{body}</p>
            </div>)}
          </div>
        </div>
      </section>

      {stories.length > 0 && <section className="section home-stories">
        <div className="container"><div className="section-head"><div><p className="section-kicker">Student reviews</p>
          <h2>What students say.</h2></div></div>
          <div className="story-grid">{stories.map((story) => <article className="story-card" key={story.id}>
            <div className="story-stars" aria-label={story.rating + ' out of 5 stars'}>
              {[1, 2, 3, 4, 5].map((n) => <Star key={n} size={16} fill={n <= story.rating ? 'currentColor' : 'none'} />)}
            </div><p>{story.comment}</p><Link to={'/documents/' + story.document.id}>{story.document.title} <ArrowUpRight size={15} /></Link>
          </article>)}</div>
        </div>
      </section>}

      <section className="section home-faq">
        <div className="container faq-split">
          <div><p className="section-kicker">FAQ</p><h2>Questions before you buy?</h2>
            <p>Need more help with a resource or purchase?</p>
            <Link className="btn btn-ghost" to="/contact">Ask a question <ArrowUpRight size={16} /></Link></div>
          <FaqList />
        </div>
      </section>
    </div>
  )
}
