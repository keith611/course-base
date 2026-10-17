import React, { useEffect, useState } from 'react'
import * as adminApi from '../adminApi.js'

const TABS = ['Universities', 'Categories', 'Countries', 'Document types']

export default function Catalog() {
  const [tab, setTab] = useState('Universities')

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
      {tab === 'Universities' && <UniversitiesPanel />}
      {tab === 'Categories' && <CategoriesPanel />}
      {tab === 'Countries' && <CountriesPanel />}
      {tab === 'Document types' && <DocumentTypesPanel />}
    </div>
  )
}

function UniversitiesPanel() {
  const [items, setItems] = useState(null)
  const [countries, setCountries] = useState([])
  const [form, setForm] = useState({ name: '', countryId: '' })
  const [error, setError] = useState('')

  const load = () => adminApi.listUniversities().then(setItems).catch((e) => setError(e.message))
  useEffect(() => { load(); adminApi.listCountries().then(setCountries) }, [])

  const handleAdd = async (e) => {
    e.preventDefault()
    try {
      await adminApi.createUniversity({ name: form.name, countryId: Number(form.countryId) })
      setForm({ name: '', countryId: '' })
      load()
    } catch (err) { setError(err.message) }
  }

  return (
    <div className="admin-card">
      {error && <p className="form-error">{error}</p>}
      <form onSubmit={handleAdd} style={{ display: 'flex', gap: 10, marginBottom: 16 }}>
        <input placeholder="University name" required value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
          style={{ flex: 1, padding: 9, border: '1px solid var(--paper-line)', borderRadius: 6 }} />
        <select required value={form.countryId} onChange={(e) => setForm((f) => ({ ...f, countryId: e.target.value }))}
          style={{ padding: 9, border: '1px solid var(--paper-line)', borderRadius: 6 }}>
          <option value="">Country…</option>
          {countries.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <button className="btn btn-primary btn-sm">Add</button>
      </form>
      <table className="admin-table">
        <thead><tr><th>Name</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody>
          {items?.map((u) => (
            <tr key={u.id}>
              <td>{u.name}</td>
              <td>{u.status}</td>
              <td>
                {u.status === 'active' && (
                  <button className="btn btn-ghost btn-sm" onClick={() => adminApi.disableUniversity(u.id).then(load)}>Disable</button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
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

function CountriesPanel() {
  const [items, setItems] = useState(null)
  const [form, setForm] = useState({ name: '', code: '' })
  const [error, setError] = useState('')

  const load = () => adminApi.listCountries().then(setItems).catch((e) => setError(e.message))
  useEffect(() => { load() }, [])

  const handleAdd = async (e) => {
    e.preventDefault()
    try {
      await adminApi.createCountry(form)
      setForm({ name: '', code: '' })
      load()
    } catch (err) { setError(err.message) }
  }

  return (
    <div className="admin-card">
      {error && <p className="form-error">{error}</p>}
      <form onSubmit={handleAdd} style={{ display: 'flex', gap: 10, marginBottom: 16 }}>
        <input placeholder="Country name" required value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
          style={{ flex: 1, padding: 9, border: '1px solid var(--paper-line)', borderRadius: 6 }} />
        <input placeholder="Code (e.g. KE)" required value={form.code} onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))}
          style={{ width: 100, padding: 9, border: '1px solid var(--paper-line)', borderRadius: 6 }} />
        <button className="btn btn-primary btn-sm">Add</button>
      </form>
      <table className="admin-table">
        <thead><tr><th>Name</th><th>Code</th></tr></thead>
        <tbody>
          {items?.map((c) => <tr key={c.id}><td>{c.name}</td><td>{c.code}</td></tr>)}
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
