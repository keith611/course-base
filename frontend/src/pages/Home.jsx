import React, { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, BookOpen, FileText, GraduationCap } from 'lucide-react'
import { SearchBar, DocumentCard, DocumentCardSkeleton, CategoryPill } from '../components/Catalog.jsx'
import CampusGallery from '../components/CampusGallery.jsx'
import FaqList from '../components/FaqList.jsx'
import { searchDocuments, getCategories } from '../services/api.js'
import useScrollReveal from '../hooks/useScrollReveal.js'
import { useStudyLibrary } from '../contexts/StudyLibraryContext.jsx'
import group from '../assets/study-group.jpg'
import together from '../assets/study-together.jpg'
import notes from '../assets/study-notes.jpg'

const collections = [
  { title: 'Past papers', type: 'Past Paper', image: together, description: 'Practice with papers from previous sessions.', icon: FileText },
  { title: 'Lecture notes', type: 'Lecture Notes', image: notes, description: 'Revisit key ideas from your classes.', icon: BookOpen },
  { title: 'Study guides', type: 'Study Guide', image: group, description: 'Bring your revision together in one place.', icon: GraduationCap },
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

  useEffect(() => {
    let active = true
    searchDocuments({ sort: 'popular' }).then((r) => { if (active) setFeatured(r.results.slice(0, 4)) })
      .catch(() => { if (active) { setFeatured([]); setResourceError(true) } })
    getCategories().then((c) => { if (active) setCategories(c.slice(0, 10)) })
      .catch(() => { if (active) setCategoryError(true) })
    return () => { active = false }
  }, [])

  return (
    <div className="home-page" ref={home}>
      <section className="campus-hero">
        <div className="container hero-grid">
          <div className="hero-copy">
            <p className="hero-eyebrow"><span className="eyebrow-dot" /> The student resource library</p>
            <h1>Find the resources<br />that <em>move your</em><br /><em>studies</em> forward.</h1>
            <p className="hero-sub">Explore past papers, lecture notes and study guides for your courses, all in one campus resource library.</p>
            <SearchBar placeholder="Search courses, subjects or universities" onSubmit={(q) => navigate('/browse?q=' + encodeURIComponent(q))} />
            <div className="hero-quick-searches" aria-label="Popular searches">
              <span>Explore</span>
              {collections.map(({ title, type }) => (
                <Link key={type} to={'/browse?documentType=' + encodeURIComponent(type)}>{title}</Link>
              ))}
            </div>
          </div>
          <CampusGallery />
        </div>
      </section>

      {(recent.length > 0 || saved.length > 0) && (
        <section className="section home-library">
          <div className="container library-strip">
            <div>
              <p className="section-kicker">Your workspace</p>
              <h2>Pick up where you left off</h2>
              <p>{saved.length} saved resource{saved.length === 1 ? '' : 's'} on this device.</p>
            </div>
            <div className="library-strip-links">
              {recent.slice(0, 3).map((doc) => <Link key={doc.id} to={'/documents/' + doc.id}>{doc.title} <ArrowRight size={15} /></Link>)}
              <Link className="btn btn-primary" to="/library">Open study library <ArrowRight size={16} /></Link>
            </div>
          </div>
        </section>
      )}

      <section className="section home-collections">
        <div className="container">
          <div className="section-head"><div>
            <p className="section-kicker">Resource collections</p>
            <h2>Study your way</h2>
            <p>Pick a collection and get straight to what you need.</p>
          </div></div>
          <div className="collection-grid">
            {collections.map(({ title, type, image, description, icon: Icon }) => (
              <Link className="collection-card" key={type} to={'/browse?documentType=' + encodeURIComponent(type)}>
                <div className="collection-image"><img src={image} alt="" loading="lazy" /></div>
                <div className="collection-body">
                  <span className="collection-icon"><Icon size={19} /></span>
                  <h3>{title}</h3><p>{description}</p>
                  <span className="collection-link">Explore collection <ArrowRight size={16} /></span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="section home-categories">
        <div className="container">
          <div className="section-head"><div>
            <p className="section-kicker">Find your field</p>
            <h2>Explore by subject</h2>
            <p>Browse materials from across the curriculum.</p>
          </div><Link className="btn btn-ghost" to="/categories">All subjects <ArrowRight size={16} /></Link></div>
          {categoryError && <p className="form-error" role="alert">Subjects couldn’t be loaded right now.</p>}
          <div className="category-grid">
            {categories.map((c, index) => <CategoryPill key={c.id} category={c} index={index} />)}
          </div>
        </div>
      </section>

      <section className="section home-featured">
        <div className="container">
          <div className="section-head"><div>
            <p className="section-kicker">The study shelf</p>
            <h2>Popular resources</h2>
            <p>Explore the most purchased study resources.</p>
          </div><Link className="btn btn-ghost" to="/browse">View all resources <ArrowRight size={16} /></Link></div>
          {resourceError && <p className="form-error" role="alert">Resources couldn’t be loaded right now.</p>}
          {featured?.length === 0 && !resourceError && <p>No resources are available yet.</p>}
          <div className="grid grid-4">
            {featured ? featured.map((d) => <DocumentCard key={d.id} doc={d} />)
              : Array.from({ length: 4 }).map((_, i) => <DocumentCardSkeleton key={i} />)}
          </div>
        </div>
      </section>

      <section className="section home-steps" id="how-it-works">
        <div className="container">
          <div className="section-head"><div><p className="section-kicker">Getting started</p><h2>How it works</h2></div></div>
          <div className="steps">
            {[
              ['Search', 'Find your course, subject or paper.'],
              ['Preview', 'Explore the available document preview.'],
              ['Pay', 'Sign in and complete card checkout.'],
              ['Download', 'Access your purchase from your account.'],
            ].map(([title, body], i) => <div className="step-item" key={title}>
              <span className="step-index">{i + 1}</span><h3>{title}</h3><p>{body}</p>
            </div>)}
          </div>
        </div>
      </section>
      <section className="section home-faq">
        <div className="container" style={{ maxWidth: 760 }}>
          <div className="section-head"><div><p className="section-kicker">Need a hand?</p><h2>Frequently asked questions</h2></div></div>
          <FaqList />
        </div>
      </section>
    </div>
  )
}
