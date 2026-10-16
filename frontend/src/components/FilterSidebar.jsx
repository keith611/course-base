import React from 'react'

export default function FilterSidebar({
  filters, onChange, categories, documentTypes,
}) {
  const set = (key, value) => onChange({ ...filters, [key]: value || undefined })

  return (
    <aside className="filter-panel" aria-label="Filters">
      <div className="filter-group">
        <h4>Category</h4>
        <select value={filters.categoryId || ''} onChange={(e) => set('categoryId', e.target.value)}>
          <option value="">All categories</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>

      <div className="filter-group">
        <h4>Document type</h4>
        <select value={filters.documentType || ''} onChange={(e) => set('documentType', e.target.value)}>
          <option value="">All types</option>
          {documentTypes.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
      </div>

      <div className="filter-group">
        <h4>Year</h4>
        <select value={filters.year || ''} onChange={(e) => set('year', e.target.value)}>
          <option value="">Any year</option>
          {[2025, 2024, 2023, 2022].map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
      </div>

      <div className="filter-group">
        <h4>Sort by</h4>
        <select value={filters.sort || 'popular'} onChange={(e) => set('sort', e.target.value)}>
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
  )
}
