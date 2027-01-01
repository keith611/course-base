import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { UniversityCard, CategoryPill } from '../components/Catalog.jsx'
import { getUniversities, getCategories } from '../services/api.js'
import PageHeading from '../components/PageHeading.jsx'

export function Universities() {
  const [universities, setUniversities] = useState(null)
  const [error, setError] = useState(false)
  useEffect(() => { getUniversities().then(setUniversities).catch(() => setError(true)) }, [])
  return (
    <div className="container section directory-page">
      <PageHeading label="Universities" title="Browse by university">Find academic resources from your institution.</PageHeading>
      {error && <p className="form-error" role="alert">Universities couldn’t be loaded. Please try again later.</p>}
      {!error && universities?.length === 0 && <div className="directory-empty"><p>No universities are available yet.</p></div>}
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
    <div className="container section directory-page">
      <PageHeading label="Subjects" title="Browse by subject">Explore academic resources from across the curriculum.</PageHeading>
      {error && <p className="form-error" role="alert">Categories couldn’t be loaded. Please try again later.</p>}
      {!error && categories?.length === 0 && <div className="directory-empty"><p>No subjects are available yet.</p></div>}
      <div className="category-grid directory-category-grid" style={{ marginTop: 'var(--space-6)' }}>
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
