import React, { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { SearchBar, DocumentCard, DocumentCardSkeleton } from '../components/Catalog.jsx'
import FilterSidebar from '../components/FilterSidebar.jsx'
import { searchDocuments, getCategories, getDocumentTypes } from '../services/api.js'

export default function Browse() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [results, setResults] = useState(null)
  const [categories, setCategories] = useState([])
  const [documentTypes, setDocumentTypes] = useState([])
  const [categoryLoadError, setCategoryLoadError] = useState(false)

  const filters = useMemo(() => Object.fromEntries(searchParams.entries()), [searchParams])

  useEffect(() => {
    getCategories().then(setCategories).catch(() => setCategoryLoadError(true))
    getDocumentTypes().then(setDocumentTypes)
  }, [])

  useEffect(() => {
    setResults(null)
    searchDocuments(filters).then((r) => setResults(r.results))
  }, [searchParams])

  const updateFilters = (next) => {
    const cleaned = Object.fromEntries(Object.entries(next).filter(([, v]) => v))
    setSearchParams(cleaned)
  }

  return (
    <div className="section">
      <div className="container">
        <div className="section-head">
          <div>
            <h2>Browse documents</h2>
            <p>{results ? `${results.length} document${results.length === 1 ? '' : 's'} found` : 'Searching...'}</p>
          </div>
        </div>
        <SearchBar
          defaultValue={filters.q || ''}
          onSubmit={(q) => updateFilters({ ...filters, q })}
        />
        {categoryLoadError && <p className="form-error" role="alert">Categories couldn’t be loaded, so category filters may be unavailable.</p>}

        <div className="browse-layout" style={{ marginTop: 'var(--space-6)' }}>
          <FilterSidebar
            filters={filters}
            onChange={updateFilters}
            categories={categories}
            documentTypes={documentTypes}
          />

          <div>
            {results === null && (
              <div className="grid grid-3">
                {Array.from({ length: 6 }).map((_, i) => <DocumentCardSkeleton key={i} />)}
              </div>
            )}

            {results && results.length === 0 && (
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
          </div>
        </div>
      </div>
    </div>
  )
}
