import React, { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowUpRight, BarChart3, BookOpen, Briefcase, Calculator, Check, Cpu, FileText, GraduationCap, HeartPulse, Monitor, Scale, Search, ShoppingCart, Stethoscope, Wrench } from 'lucide-react'
import { useCart } from '../contexts/CartContext.jsx'
import { RatingSummary } from './ReviewControls.jsx'
import SaveResourceButton from './SaveResourceButton.jsx'
import PreviewImage from './PreviewImage.jsx'
import { formatPrice } from '../services/formatPrice.js'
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
  useEffect(() => { setValue(defaultValue) }, [defaultValue])
  return (
    <form
      className="search-bar"
      role="search"
      onSubmit={(e) => { e.preventDefault(); onSubmit(value, categoryId) }}
    >
      {categories && <Search className="search-leading-icon" size={19} aria-hidden="true" />}
      <input
        type="text"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={placeholder || 'Search university, course, subject or past paper...'}
        aria-label="Search documents"
      />
      {categories && (
        <select aria-label="Search by subject" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
          <option value="">All subjects</option>
          {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
        </select>
      )}
      <button type="submit" className="btn btn-primary">
        <Search size={18} /> Search
      </button>
    </form>
  )
}
