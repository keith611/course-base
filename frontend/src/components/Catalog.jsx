import React, { useEffect, useId, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowUpRight, BarChart3, BookOpen, Briefcase, Calculator, Check, Cpu, FileText, GraduationCap, HeartPulse, Monitor, Scale, Search, ShoppingCart, Stethoscope, Wrench } from 'lucide-react'
import { useCart } from '../contexts/CartContext.jsx'
import { RatingSummary } from './ReviewControls.jsx'
import SaveResourceButton from './SaveResourceButton.jsx'
import PreviewImage from './PreviewImage.jsx'
import { formatPrice } from '../services/formatPrice.js'
import { searchDocuments } from '../services/api.js'
import paperPhoto from '../assets/study-together.jpg'
import notesPhoto from '../assets/study-notes.jpg'
import guidePhoto from '../assets/study-group.jpg'

export function DocumentCard({ doc, decorativeCover = false }) {
  const { items, addItem } = useCart()
  const isInCart = items.some((item) => String(item.id) === String(doc.id))
  const coverType = doc.documentType?.toLowerCase() || ''
  const cover = coverType.includes('paper') ? 'paper'
    : coverType.includes('note') ? 'notes'
    : coverType.includes('guide') ? 'guide' : 'resource'
  const coverPhoto = cover === 'paper' ? paperPhoto : cover === 'notes' ? notesPhoto : guidePhoto

  return (
    <article className={`doc-card cover-${cover}`}>
      <Link to={`/documents/${doc.id}`} className="doc-card-cover" aria-label={`Open ${doc.title}`}>
        <div className={`doc-card-thumb ${!doc.thumbnailUrl?.trim() ? 'has-placeholder' : ''}`}>
          {doc.thumbnailUrl?.trim()
            ? <PreviewImage src={doc.thumbnailUrl} alt={`First page preview of ${doc.title}`} />
            : (
              <>
                {decorativeCover && <img className="placeholder-photo" src={coverPhoto} alt="" loading="lazy" />}
                <div className="doc-placeholder" aria-hidden="true">
                  <FileText size={22} strokeWidth={1.5} />
                  <strong>{doc.courseCode || 'Document'}</strong>
                  <span>{doc.documentType || 'Study resource'}</span>
                  <i /><i /><i />
                </div>
                <span className="no-preview-label">No preview</span>
              </>
            )}
        </div>
      </Link>
      <div className="card-save"><SaveResourceButton doc={doc} compact /></div>
      <div className="doc-card-body">
        <div className="doc-meta">
          {doc.documentType && <span className="tag">{doc.documentType}</span>}
          {doc.year && <span className="tag tag-violet">{doc.year}</span>}
        </div>
        <h3 className="doc-title"><Link to={`/documents/${doc.id}`}>{doc.title}</Link></h3>
        <div className="doc-university">{[doc.universityName, doc.courseCode].filter(Boolean).join(' · ') || doc.course}</div>
        <RatingSummary rating={doc.ratingAverage} count={doc.reviewCount} compact />
      </div>
      <div className="doc-card-footer">
        <div className="doc-card-price-line">
          <span className="doc-price">{formatPrice(doc.price, doc.currency)}</span>
          <span className="doc-purchases">{doc.purchaseCount > 0 ? `${doc.purchaseCount} purchases` : doc.year ? `Edition ${doc.year}` : 'Study resource'}</span>
        </div>
        <button
          className={`quick-add-button ${isInCart ? 'added' : ''}`}
          type="button"
          aria-label={isInCart ? `${doc.title} is in your cart` : `Add ${doc.title} to cart`}
          title={isInCart ? 'Added to cart' : 'Add to cart'}
          disabled={isInCart}
          onClick={() => addItem(doc)}
        >
          {isInCart ? <Check size={18} /> : <ShoppingCart size={18} />}
        </button>
      </div>
    </article>
  )
}

export function DocumentCardSkeleton() {
  return (
    <div className="doc-card">
      <div className="doc-card-thumb skeleton" />
      <div className="doc-card-body">
        <div className="skeleton" style={{ height: 14, width: '40%' }} />
        <div className="skeleton" style={{ height: 20, width: '90%', marginTop: 8 }} />
        <div className="skeleton" style={{ height: 14, width: '60%', marginTop: 8 }} />
      </div>
    </div>
  )
}

export function UniversityCard({ university, documentCount }) {
  const navigate = useNavigate()
  const initials = university.name.split(' ').map((w) => w[0]).slice(0, 2).join('')
  return (
    <button className="uni-card" onClick={() => navigate(`/browse?universityId=${university.id}`)}>
      <div className="uni-logo">{initials}</div>
      <strong style={{ fontFamily: 'var(--font-display)', color: 'var(--ink-navy)', fontSize: 'var(--step-1)' }}>
        {university.name}
      </strong>
      <div className="uni-country">{documentCount ?? '—'} documents available</div>
    </button>
  )
}

export function CategoryPill({ category, documentCount, index = 0 }) {
  const navigate = useNavigate()
  const CategoryIcon = {
    'Computer Science': Cpu,
    'Information Technology': Monitor,
    Medicine: Stethoscope,
    Nursing: HeartPulse,
    Law: Scale,
    Business: Briefcase,
    Engineering: Wrench,
    Economics: BarChart3,
    Mathematics: Calculator,
    Education: GraduationCap,
  }[category.name] || BookOpen
  return (
    <button
      className={`category-pill category-tone-${index % 4}`}
      onClick={() => navigate(`/browse?categoryId=${category.id}`)}
    >
      <span className="category-icon"><CategoryIcon size={18} /></span>
      <span className="category-copy">
        <strong>{category.name}</strong>
        <span>{documentCount == null ? 'Explore resources' : `${documentCount} documents`}</span>
      </span>
      <ArrowUpRight className="category-arrow" size={16} />
    </button>
  )
}

export function SearchBar({ defaultValue = '', onSubmit, placeholder, categories }) {
  const [value, setValue] = useState(defaultValue)
  const [categoryId, setCategoryId] = useState('')
  const [suggestions, setSuggestions] = useState([])
  const [searchState, setSearchState] = useState('idle')
  const [focused, setFocused] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const listId = useId()
  const navigate = useNavigate()
  const query = value.trim()
  const showSuggestions = focused && query.length >= 2 && searchState !== 'idle'

  useEffect(() => { setValue(defaultValue) }, [defaultValue])
  useEffect(() => {
    setSuggestions([])
    setActiveIndex(-1)
    if (query.length < 2) {
      setSearchState('idle')
      return undefined
    }
    let active = true
    setSearchState('loading')
    const timer = window.setTimeout(() => {
      searchDocuments({ q: query, categoryId, pageSize: 6 }).then((result) => {
        if (!active) return
        setSuggestions(result.results.slice(0, 6))
        setSearchState('ready')
      }).catch(() => { if (active) setSearchState('error') })
    }, 250)
    return () => { active = false; window.clearTimeout(timer) }
  }, [query, categoryId])

  function selectSuggestion(doc) {
    setFocused(false)
    setActiveIndex(-1)
    navigate('/documents/' + encodeURIComponent(doc.id))
  }

  function handleKeyDown(event) {
    if (event.key === 'Escape') {
      setFocused(false)
      setActiveIndex(-1)
    } else if (showSuggestions && suggestions.length && ['ArrowDown', 'ArrowUp'].includes(event.key)) {
      event.preventDefault()
      setActiveIndex((index) => event.key === 'ArrowDown'
        ? (index + 1) % suggestions.length
        : (index <= 0 ? suggestions.length - 1 : index - 1))
    } else if (event.key === 'Enter' && showSuggestions && activeIndex >= 0 && suggestions[activeIndex]) {
      event.preventDefault()
      selectSuggestion(suggestions[activeIndex])
    }
  }

  return (
    <div className="search-autocomplete" onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false)
    }}>
    <form
      className="search-bar"
      role="search"
      onSubmit={(e) => { e.preventDefault(); setFocused(false); onSubmit(value, categoryId) }}
    >
      {categories && <Search className="search-leading-icon" size={19} aria-hidden="true" />}
      <input
        type="text"
        value={value}
        onChange={(e) => { setValue(e.target.value); setFocused(true); setActiveIndex(-1) }}
        onFocus={() => setFocused(true)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder || 'Search university, course, subject or past paper...'}
        aria-label="Search documents"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={showSuggestions}
        aria-controls={showSuggestions ? listId : undefined}
        aria-activedescendant={showSuggestions && activeIndex >= 0 ? listId + '-' + activeIndex : undefined}
      />
      {categories && (
        <select aria-label="Search by subject" value={categoryId} onFocus={() => setFocused(false)} onChange={(e) => setCategoryId(e.target.value)}>
          <option value="">All subjects</option>
          {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
        </select>
      )}
      <button type="submit" className="btn btn-primary">
        <Search size={18} /> Search
      </button>
    </form>
    {showSuggestions && <div className="search-suggestions">
      <div id={listId} role="listbox" aria-label="Document suggestions">
        {searchState === 'ready' && suggestions.map((doc, index) => (
          <div key={doc.id} id={listId + '-' + index} role="option" aria-selected={activeIndex === index}
            className="search-suggestion" onMouseDown={(event) => event.preventDefault()}
            onMouseEnter={() => setActiveIndex(index)} onClick={() => selectSuggestion(doc)}>
            <FileText size={18} aria-hidden="true" />
            <span><strong>{doc.title}</strong><small>{[doc.courseCode, doc.documentType, doc.categoryName].filter(Boolean).join(' · ')}</small></span>
          </div>
        ))}
      </div>
      {searchState !== 'ready' || !suggestions.length ? <p role="status">
        {searchState === 'loading' ? 'Finding documents…' : searchState === 'error' ? 'Suggestions unavailable. You can still search.' : 'No matching documents.'}
      </p> : <p className="suggestion-hint">Use ↑ ↓ to select or search for all results</p>}
    </div>}
    </div>
  )
}
