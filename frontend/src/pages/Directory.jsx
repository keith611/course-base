import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { UniversityCard, CategoryPill } from '../components/Catalog.jsx'
import { getUniversities, getCategories } from '../services/api.js'

export function Universities() {
  const [universities, setUniversities] = useState(null)
  useEffect(() => { getUniversities().then(setUniversities) }, [])
  return (
    <div className="container section">
      <h2>Universities</h2>
      <p>Browse academic resources by institution.</p>
      <div className="grid grid-4" style={{ marginTop: 'var(--space-6)' }}>
        {universities?.map((u) => <UniversityCard key={u.id} university={u} />)}
      </div>
    </div>
  )
}

export function Categories() {
  const [categories, setCategories] = useState(null)
  const [error, setError] = useState(false)
  useEffect(() => {
    getCategories().then(setCategories).catch(() => setError(true))
  }, [])
  return (
    <div className="container section">
      <h2>Categories</h2>
      <p>Browse academic resources by subject area.</p>
      {error && <p className="form-error" role="alert">Categories couldn’t be loaded. Please try again later.</p>}
      <div className="category-grid" style={{ marginTop: 'var(--space-6)' }}>
        {categories?.map((c) => <CategoryPill key={c.id} category={c} />)}
      </div>
    </div>
  )
}

export function NotFound() {
  return (
    <div className="container">
      <div className="state-panel">
        <h2>Page not found</h2>
        <p>The page you're looking for doesn't exist or may have moved.</p>
        <Link className="btn btn-primary" to="/">Back to home</Link>
      </div>
    </div>
  )
}
