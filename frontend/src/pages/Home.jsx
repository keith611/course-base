import React, { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, ArrowUpRight, BookOpen, Check, Download, Files, FileText, FolderOpen, GraduationCap, MessageCircle, Search, Sparkles, Star } from 'lucide-react'
import { SearchBar, DocumentCard, DocumentCardSkeleton, CategoryPill } from '../components/Catalog.jsx'
import StudyStory from '../components/StudyStory.jsx'
import FaqList from '../components/FaqList.jsx'
import { searchDocuments, getCategories, getDocumentReviews } from '../services/api.js'
import useScrollReveal from '../hooks/useScrollReveal.js'
import { useStudyLibrary } from '../contexts/StudyLibraryContext.jsx'
import group from '../assets/study-group.jpg'
import together from '../assets/study-together.jpg'
import notes from '../assets/study-notes.jpg'
import library from '../assets/hero-optimized.jpg'

const collections = [
  { title: 'Past papers', type: 'Past Paper', image: together, description: 'Practice with papers from previous sessions.', icon: FileText },
  { title: 'Lecture notes', type: 'Lecture Notes', image: notes, description: 'Revisit key ideas from your classes.', icon: BookOpen },
  { title: 'Study guides', type: 'Study Guide', image: group, description: 'Bring your revision together in one place.', icon: GraduationCap },
]

const tips = [
  { title: 'Make past papers part of your routine', image: together, label: 'Exam practice', body: 'Try a paper under timed conditions, then revisit the questions you missed. Use your notes to fill the gaps before trying another paper.' },
  { title: 'Turn lecture notes into quick revision', image: notes, label: 'Study habits', body: 'After class, write a short summary in your own words. Turn the main ideas into questions you can revisit throughout the week.' },
  { title: 'Build a study session with friends', image: group, label: 'Study together', body: 'Choose one topic, take turns explaining it, and compare your answers. Finish by listing the questions you still want to explore.' },
]

const steps = [
  ['Search', 'Find your course, subject or paper.', Search],
  ['Preview', 'Explore the available document preview.', FileText],
  ['Purchase', 'Sign in and complete checkout.', Check],
  ['Download', 'Access your purchase from your account.', Download],
]

export default function Home() {
  const navigate = useNavigate()
  const home = useRef(null)
  useScrollReveal(home)
  const { recent, saved } = useStudyLibrary()
  const [featured, setFeatured] = useState(null)
  const [total, setTotal] = useState(null)
  const [categories, setCategories] = useState([])
  const [resourceError, setResourceError] = useState(false)
  const [categoryError, setCategoryError] = useState(false)
  const [stories, setStories] = useState([])

  useEffect(() => {
    let active = true
    searchDocuments({ sort: 'popular', pageSize: 6 }).then((r) => {
      if (!active) return
      setFeatured(r.results.slice(0, 6))
      setTotal(r.total)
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
            <p className="hero-eyebrow"><span className="eyebrow-dot" /> Built for campus life</p>
            <h1>Less searching.<br /><em>More studying.</em></h1>
            <p className="hero-sub">Notes scattered across chats and folders? Find past papers, lecture notes and study guides together on Coursebase.</p>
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

      <section className="section story-journey" aria-labelledby="journey-heading">
        <div className="container">
          <div className="section-head centered"><div><p className="section-kicker">The campus study scramble</p>
            <h2 id="journey-heading">Sound familiar?</h2><p>Here’s how Coursebase helps bring your study materials together.</p></div></div>
          <div className="journey-grid">
            {[
              [MessageCircle, 'Lost in group chats', 'Search the catalogue for your course or subject.'],
              [Files, 'Too many scattered files', 'Browse papers, notes and guides in one library.'],
              [FolderOpen, 'Unsure what to buy', 'Check available previews and prices before checkout.'],
            ].map(([Icon, problem, solution]) => <article className="journey-card" key={problem}>
              <span className="journey-icon"><Icon size={21} /></span><h3>{problem}</h3>
              <p><ArrowRight size={16} aria-hidden="true" /> {solution}</p>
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
            <p className="section-kicker">Subjects</p><h2>Find the right subject for you.</h2>
            <p>Explore resources across your curriculum.</p>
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
            <p className="section-kicker">The study shelf</p><h2>Explore our popular resources.</h2>
          </div><Link className="text-link" to="/browse">View all resources <ArrowUpRight size={16} /></Link></div>
          {resourceError && <p className="form-error" role="alert">Resources couldn’t be loaded right now.</p>}
          {featured?.length === 0 && !resourceError && <p>No resources are available yet.</p>}
          <div className="grid grid-3">
            {featured ? featured.map((d) => <DocumentCard key={d.id} doc={d} decorativeCover />)
              : Array.from({ length: 6 }).map((_, i) => <DocumentCardSkeleton key={i} />)}
          </div>
        </div>
      </section>

      <section className="section home-why">
        <div className="container">
          <div className="why-grid">
            <div className="why-image"><img src={notes} alt="A student making notes beside an open book" loading="lazy" />
              <span><BookOpen size={18} /> Made for revision</span></div>
            <div><p className="section-kicker">Why Coursebase</p><h2>Study resources that fit your semester.</h2>
              <p>Find materials for your course, preview what’s available and keep your purchases together.</p>
              <div className="why-features">
                {[[FileText, 'Document previews', 'Check available pages before purchasing.'],
                  [GraduationCap, 'Course-focused resources', 'Browse by subject, course and university.'],
                  [Download, 'Digital access', 'Return to your purchased documents.'],
                  [Sparkles, 'Your study library', 'Save resources to revisit later.']].map(([Icon, title, body]) => (
                  <div className="why-feature" key={title}><span><Icon size={19} /></span><div><strong>{title}</strong><p>{body}</p></div></div>
                ))}
              </div>
              <Link className="btn btn-primary" to="/browse">Explore resources <ArrowUpRight size={16} /></Link>
            </div>
          </div>
          <div className="catalog-stats">
            <div><FileText size={22} /><strong>{total == null ? '—' : total.toLocaleString()}</strong><span>Published resources</span></div>
            <div><GraduationCap size={22} /><strong>{categoryError ? '—' : categories.length || '—'}</strong><span>Subjects to explore</span></div>
            <div><BookOpen size={22} /><strong>3</strong><span>Resource formats</span></div>
          </div>
        </div>
      </section>

      <section className="section home-collections">
        <div className="container">
          <div className="section-head"><div><p className="section-kicker">Resource collections</p>
            <h2>Study your way.</h2></div><Link className="text-link" to="/browse">Browse the library <ArrowUpRight size={16} /></Link></div>
          <div className="collection-grid">
            {collections.map(({ title, type, image, description, icon: Icon }) => (
              <Link className="collection-card" key={type} to={'/browse?documentType=' + encodeURIComponent(type)}>
                <div className="collection-image"><img src={image} alt="" loading="lazy" /></div>
                <div className="collection-body"><span className="collection-icon"><Icon size={19} /></span>
                  <h3>{title}</h3><p>{description}</p>
                  <span className="collection-link">Explore collection <ArrowRight size={16} /></span></div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="section home-steps" id="how-it-works">
        <div className="container">
          <div className="section-head centered"><div><p className="section-kicker">Getting started</p>
            <h2>From search to download.</h2><p>Purchase individual documents at your own pace.</p></div></div>
          <div className="steps">
            {steps.map(([title, body, Icon], i) => <div className="step-item" key={title}>
              <div className="step-top"><span className="step-index">0{i + 1}</span><Icon size={21} /></div>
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

      <section className="section home-pathways">
        <div className="container pathway-grid">
          {[
            { title: 'Explore by university', body: 'Find resources from your institution.', image: group, link: '/universities', action: 'Browse universities' },
            { title: 'Your study library', body: 'Keep saved resources and recent activity close.', image: library, link: '/library', action: 'Open your library' },
          ].map((path) => <article className="pathway-card" key={path.title}>
            <img src={path.image} alt="" loading="lazy" />
            <div><h2>{path.title}</h2><p>{path.body}</p>
              <Link className="btn btn-primary" to={path.link}>{path.action} <ArrowUpRight size={16} /></Link></div>
          </article>)}
        </div>
      </section>

      <section className="section home-tips">
        <div className="container"><div className="section-head"><div><p className="section-kicker">Study tips</p>
          <h2>Ideas for your next study session.</h2></div></div>
          <div className="tip-grid">{tips.map((tip) => <details className="tip-card" key={tip.title}>
            <summary><img src={tip.image} alt="" loading="lazy" /><span className="tip-content">
              <span className="tip-label">{tip.label}</span><strong>{tip.title}</strong><span className="tip-action">Read tip <ArrowRight size={15} /></span>
            </span></summary><p>{tip.body}</p>
          </details>)}</div>
        </div>
      </section>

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
