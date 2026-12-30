import React, { useState } from 'react'
import { SlidersHorizontal, ChevronDown } from 'lucide-react'

export default function FilterSidebar({
  filters, onChange, categories, documentTypes,
}) {
  const [open, setOpen] = useState(false)
  const activeCount = ['categoryId', 'documentType', 'year'].filter((key) => filters[key]).length
  const set = (key, value) => onChange({ ...filters, [key]: value || undefined })

  return (
    <div className="filter-container">
      <button type="button" className="mobile-filter-toggle" aria-expanded={open} aria-controls="browse-filters"
        onClick={() => setOpen(!open)}>
        <SlidersHorizontal size={18} /> Filters {activeCount > 0 && <span>{activeCount}</span>} <ChevronDown size={17} />
      </button>
    <aside id="browse-filters" className="filter-panel" data-open={open} aria-label="Filters">
      <div className="filter-group">
        <label htmlFor="filter-category">Category</label>
        <select id="filter-category" value={filters.categoryId || ''} onChange={(e) => set('categoryId', e.target.value)}>
          <option value="">All categories</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>

      <div className="filter-group">
        <label htmlFor="filter-type">Document type</label>
        <select id="filter-type" value={filters.documentType || ''} onChange={(e) => set('documentType', e.target.value)}>
          <option value="">All types</option>
          {documentTypes.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
      </div>

      <div className="filter-group">
        <label htmlFor="filter-year">Year</label>
        <select id="filter-year" value={filters.year || ''} onChange={(e) => set('year', e.target.value)}>
          <option value="">Any year</option>
          {[2025, 2024, 2023, 2022].map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
      </div>

      <div className="filter-group">
        <label htmlFor="filter-sort">Sort by</label>
        <select id="filter-sort" value={filters.sort || 'popular'} onChange={(e) => set('sort', e.target.value)}>
          <option value="popular">Most popular</option>
          <option value="newest">Newest</option>
          <option value="price_asc">Price: low to high</option>
          <option value="price_desc">Price: high to low</option>
        </select>
      </div>

      <button className="btn btn-ghost btn-block" onClick={() => onChange({ q: filters.q })}>
        Clear filters
      </button>
    </aside>
    </div>
  )
}
