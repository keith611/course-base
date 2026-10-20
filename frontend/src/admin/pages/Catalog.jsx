import React, { useEffect, useState } from 'react'
import * as adminApi from '../adminApi.js'

const TABS = ['Categories', 'Courses', 'Document types']

export default function Catalog() {
  const [tab, setTab] = useState('Categories')

  return (
    <div className="admin-page">
      <h2 style={{ marginTop: 0 }}>Catalog</h2>
      <div className="admin-catalog-tabs" style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
        {TABS.map((t) => (
          <button
            key={t} className={`btn btn-sm ${tab === t ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </div>
      {tab === 'Categories' && <CategoriesPanel />}
      {tab === 'Courses' && <CoursesPanel />}
      {tab === 'Document types' && <DocumentTypesPanel />}
    </div>
  )
}

function CategoriesPanel() {
  const [items, setItems] = useState(null)
  const [name, setName] = useState('')
  const [error, setError] = useState('')

  const load = () => adminApi.listCategories().then(setItems).catch((e) => setError(e.message))
  useEffect(() => { load() }, [])

  const handleAdd = async (e) => {
    e.preventDefault()
    try {
      await adminApi.createCategory({ name })
      setName('')
      load()
    } catch (err) { setError(err.message) }
  }

  return (
    <div className="admin-card">
      {error && <p className="form-error">{error}</p>}
      <form onSubmit={handleAdd} style={{ display: 'flex', gap: 10, marginBottom: 16 }}>
        <input placeholder="Category name" required value={name} onChange={(e) => setName(e.target.value)}
          style={{ flex: 1, padding: 9, border: '1px solid var(--paper-line)', borderRadius: 6 }} />
        <button className="btn btn-primary btn-sm">Add</button>
      </form>
      {items && <p className="form-hint">{items.length} categories loaded.</p>}
      <table className="admin-table">
        <thead><tr><th>Name</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody>
          {items?.map((c) => (
            <tr key={c.id}>
              <td>{c.name}</td>
              <td>{c.status}</td>
              <td>
                {c.status === 'active' && (
                  <button className="btn btn-ghost btn-sm" onClick={() => adminApi.disableCategory(c.id).then(load)}>Disable</button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function CoursesPanel() {
  const [items, setItems] = useState(null)
  const [name, setName] = useState('')
  const [query, setQuery] = useState('')
  const [error, setError] = useState('')

  const load = () => adminApi.listCourses().then(setItems).catch((e) => setError(e.message))
  useEffect(() => { load() }, [])

  const handleAdd = async (event) => {
    event.preventDefault()
    try {
      await adminApi.createCourse({ name })
      setName('')
      load()
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  const filteredItems = items?.filter((course) => (
    course.name.toLowerCase().includes(query.trim().toLowerCase())
  )) || []
  const visibleItems = filteredItems.slice(0, 100)

  return (
    <div className="admin-card">
      {error && <p className="form-error" role="alert">{error}</p>}
      <form onSubmit={handleAdd} style={{ display: 'flex', gap: 10, marginBottom: 16 }}>
        <input placeholder="Course name" required maxLength={255} value={name} onChange={(event) => setName(event.target.value)}
          style={{ flex: 1, padding: 9, border: '1px solid var(--paper-line)', borderRadius: 6 }} />
        <button className="btn btn-primary btn-sm">Add course</button>
      </form>
      <input
        type="search"
        aria-label="Search courses"
        placeholder="Search courses"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        style={{ width: '100%', padding: 9, border: '1px solid var(--paper-line)', borderRadius: 6, marginBottom: 8 }}
      />
      {items && <p className="form-hint">
        {query.trim() ? `${filteredItems.length} of ${items.length} courses match.` : `${items.length} courses loaded.`}
      </p>}
      {items && filteredItems.length > visibleItems.length && (
        <p className="form-hint">Showing 100 of {filteredItems.length} matches. Refine your search to see more.</p>
      )}
      <table className="admin-table">
        <thead><tr><th>Course</th></tr></thead>
        <tbody>
          {visibleItems.map((course) => <tr key={course.id}><td>{course.name}</td></tr>)}
        </tbody>
      </table>
    </div>
  )
}

function DocumentTypesPanel() {
  const [items, setItems] = useState(null)
  const [name, setName] = useState('')
  const [error, setError] = useState('')

  const load = () => adminApi.listDocumentTypes().then(setItems).catch((e) => setError(e.message))
  useEffect(() => { load() }, [])

  const handleAdd = async (e) => {
    e.preventDefault()
    try {
      await adminApi.createDocumentType(name)
      setName('')
      load()
    } catch (err) { setError(err.message) }
  }

  return (
    <div className="admin-card">
      {error && <p className="form-error">{error}</p>}
      <form onSubmit={handleAdd} style={{ display: 'flex', gap: 10, marginBottom: 16 }}>
        <input placeholder="Document type name" required value={name} onChange={(e) => setName(e.target.value)}
          style={{ flex: 1, padding: 9, border: '1px solid var(--paper-line)', borderRadius: 6 }} />
        <button className="btn btn-primary btn-sm">Add</button>
      </form>
      <table className="admin-table">
        <thead><tr><th>Name</th><th>Status</th></tr></thead>
        <tbody>
          {items?.map((t) => <tr key={t.id}><td>{t.name}</td><td>{t.status}</td></tr>)}
        </tbody>
      </table>
    </div>
  )
}
