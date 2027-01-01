import React, { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { SearchBar, DocumentCard, DocumentCardSkeleton } from '../components/Catalog.jsx'
import FilterSidebar from '../components/FilterSidebar.jsx'
import PageHeading from '../components/PageHeading.jsx'
import { searchDocuments, getCategories, getDocumentTypes } from '../services/api.js'

export default function Browse() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [results, setResults] = useState(null)
  const [total, setTotal] = useState(0)
  const [error, setError] = useState('')
  const [categories, setCategories] = useState([])
  const [documentTypes, setDocumentTypes] = useState([])
  const [categoryLoadError, setCategoryLoadError] = useState(false)

  const filters = useMemo(() => Object.fromEntries(searchParams.entries()), [searchParams])

  useEffect(() => {
    getCategories().then(setCategories).catch(() => setCategoryLoadError(true))
    getDocumentTypes().then(setDocumentTypes).catch(() => setCategoryLoadError(true))
  }, [])

  useEffect(() => {
    let active = true
    setResults(null)
    setError('')
    searchDocuments(filters).then((r) => {
      if (active) {
        setResults(r.results)
        setTotal(r.total)
      }
    }).catch(() => {
      if (active) {
        setResults([])
        setError('Documents couldn’t be loaded. Please try again.')
      }
    })
    return () => { active = false }
  }, [filters])

  const updateFilters = (next, keepPage = false) => {
    if (!keepPage) delete next.page
    const cleaned = Object.fromEntries(Object.entries(next).filter(([, v]) => v))
    setSearchParams(cleaned)
  }

  return (
    <div className="section browse-page">
      <div className="container">
        <div className="browse-intro">
          <PageHeading label="Coursebase library" title="Explore study resources">Search the collection or narrow it down by subject and document type.</PageHeading>
          <SearchBar defaultValue={filters.q || ''} onSubmit={(q) => updateFilters({ ...filters, q })} />
        </div>
        <nav className="browse-type-tabs" aria-label="Resource types">
          {['', 'Past Paper', 'Lecture Notes', 'Study Guide'].map((type) => (
            <button key={type} type="button" aria-pressed={type ? filters.documentType === type : !filters.documentType}
              onClick={() => updateFilters({ ...filters, documentType: type })}>
              {type === 'Past Paper' ? 'Past papers' : type === 'Lecture Notes' ? 'Lecture notes' : type === 'Study Guide' ? 'Study guides' : 'All resources'}
            </button>
          ))}
        </nav>
        {categoryLoadError && <p className="form-error" role="alert">Categories couldn’t be loaded, so category filters may be unavailable.</p>}

        <div className="browse-layout" style={{ marginTop: 'var(--space-6)' }}>
          <FilterSidebar
            filters={filters}
            onChange={updateFilters}
            categories={categories}
            documentTypes={documentTypes}
          />

          <div>
            <p className="results-count" aria-live="polite">{results ? `${total} resource${total === 1 ? '' : 's'} found` : 'Searching…'}</p>
            {results === null && (
              <div className="grid grid-3">
                {Array.from({ length: 6 }).map((_, i) => <DocumentCardSkeleton key={i} />)}
              </div>
            )}

            {error && <p role="alert" className="form-error">{error}</p>}
            {!error && results && results.length === 0 && (
              <div className="empty-state">
                <h3 style={{ color: 'var(--ink-navy)' }}>No documents match your search</h3>
                <p>Try a different keyword, or clear your filters and start again.</p>
              </div>
            )}

            {results && results.length > 0 && (
              <div className="grid grid-3">
                {results.map((d) => <DocumentCard key={d.id} doc={d} />)}
              </div>
            )}
            {!error && results && total > (Number(filters.pageSize) || 24) && (
              <div className="pagination">
                <button className="btn btn-ghost" disabled={Number(filters.page || 1) <= 1}
                  onClick={() => updateFilters({ ...filters, page: Number(filters.page || 1) - 1 }, true)}>Previous</button>
                <span>Page {Number(filters.page || 1)}</span>
                <button className="btn btn-ghost"
                  disabled={Number(filters.page || 1) * (Number(filters.pageSize) || 24) >= total}
                  onClick={() => updateFilters({ ...filters, page: Number(filters.page || 1) + 1 }, true)}>Next</button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
