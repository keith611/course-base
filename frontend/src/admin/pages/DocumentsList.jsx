import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Eye, EyeOff, Archive, Pencil, Trash2 } from 'lucide-react'
import * as adminApi from '../adminApi.js'

const STATUS_COLORS = {
  draft: 'var(--text-muted)', published: 'var(--success)',
  unpublished: 'var(--warning)', archived: 'var(--error)',
}

export default function DocumentsList() {
  const [data, setData] = useState(null)
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [previewFilter, setPreviewFilter] = useState('')
  const [page, setPage] = useState(1)
  const [error, setError] = useState('')

  const load = () => {
    adminApi.listDocuments({
      q,
      status,
      missingPreview: previewFilter === 'missing' ? true : undefined,
      page,
      pageSize: 20,
    })
      .then(setData)
      .catch((e) => setError(e.message))
  }

  useEffect(() => { load() }, [page, status, previewFilter])

  const handleSearch = (e) => { e.preventDefault(); setPage(1); load() }

  const runAction = async (fn, uuid) => {
    try {
      await fn(uuid)
      load()
    } catch (e) {
      setError(e.message)
    }
  }

  return (
    <div className="admin-page">
      <div className="section-head" style={{ marginBottom: 20 }}>
        <h2 style={{ margin: 0 }}>Documents</h2>
        <Link to="/admin/documents/new" className="btn btn-primary">
          <Plus size={16} /> Add document
        </Link>
      </div>

      <form onSubmit={handleSearch} style={{ display: 'flex', gap: 10, marginBottom: 16 }}>
        <input
          type="text" placeholder="Search by title…" value={q} onChange={(e) => setQ(e.target.value)}
          style={{ flex: 1, padding: '9px 12px', border: '1px solid var(--paper-line)', borderRadius: 6 }}
        />
        <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1) }} style={{ padding: '9px 12px', border: '1px solid var(--paper-line)', borderRadius: 6 }}>
          <option value="">All statuses</option>
          <option value="draft">Draft</option>
          <option value="published">Published</option>
          <option value="unpublished">Unpublished</option>
          <option value="archived">Archived</option>
        </select>
        <select
          aria-label="Preview filter"
          value={previewFilter}
          onChange={(e) => { setPreviewFilter(e.target.value); setPage(1) }}
          style={{ padding: '9px 12px', border: '1px solid var(--paper-line)', borderRadius: 6 }}
        >
          <option value="">All previews</option>
          <option value="missing">Missing preview</option>
        </select>
        <button className="btn btn-ghost" type="submit">Search</button>
      </form>

      {error && <p className="form-error">{error}</p>}

      <div className="admin-card" style={{ padding: 0, overflowX: 'auto' }}>
        <table className="admin-table">
          <thead>
            <tr>
              <th>Title</th><th>University</th><th>Type</th><th>Price</th><th>Preview</th><th>Status</th><th>Sales</th><th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {!data && (
              <tr><td colSpan={8}><div className="skeleton" style={{ height: 40, margin: 8 }} /></td></tr>
            )}
            {data?.results.length === 0 && (
              <tr><td colSpan={7} style={{ textAlign: 'center', padding: 32, color: 'var(--text-muted)' }}>No documents found.</td></tr>
            )}
            {data?.results.map((d) => {
              const hasPreview = Boolean(d.previewUrl || d.thumbnailUrl)
              return (
                <tr key={d.id}>
                  <td>
                    <Link to={`/admin/documents/${d.id}`}>{d.title}</Link>
                    {d.keywords?.length > 0 && (
                      <div className="admin-keyword-list" aria-label={`${d.title} keywords`}>
                        {d.keywords.map((keyword, index) => (
                          <span className="admin-keyword" key={`${keyword}-${index}`}>{keyword}</span>
                        ))}
                      </div>
                    )}
                  </td>
                  <td>{d.universityName || '—'}</td>
                  <td>{d.documentType || '—'}</td>
                  <td>${d.price.toFixed(2)}</td>
                  <td>
                    <span className={`admin-preview-status ${hasPreview ? 'ready' : 'missing'}`}>
                      {hasPreview ? 'Ready' : 'Missing'}
                    </span>
                  </td>
                  <td><span style={{ color: STATUS_COLORS[d.status], fontWeight: 600, fontSize: 'var(--step--1)' }}>{d.status}</span></td>
                  <td>{d.purchaseCount}</td>
                  <td>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                      <IconButton title="Edit" onClick={() => window.location.assign(`/admin/documents/${d.id}`)}><Pencil size={15} /></IconButton>
                      {d.status !== 'published' ? (
                        <IconButton title="Publish" onClick={() => runAction(adminApi.publishDocument, d.id)}><Eye size={15} /></IconButton>
                      ) : (
                        <IconButton title="Unpublish" onClick={() => runAction(adminApi.unpublishDocument, d.id)}><EyeOff size={15} /></IconButton>
                      )}
                      <IconButton title="Archive" onClick={() => runAction(adminApi.archiveDocument, d.id)}><Archive size={15} /></IconButton>
                      <IconButton
                        title="Delete permanently"
                        aria-label={`Delete ${d.title} permanently`}
                        onClick={() => {
                          if (window.confirm(`Permanently delete "${d.title}"? This cannot be undone.`)) {
                            runAction(adminApi.permanentlyDeleteDocument, d.id)
                          }
                        }}
                      ><Trash2 size={15} /></IconButton>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {data && data.total > 20 && (
        <div style={{ display: 'flex', gap: 10, marginTop: 16, justifyContent: 'center' }}>
          <button className="btn btn-ghost btn-sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</button>
          <span style={{ alignSelf: 'center', fontSize: 'var(--step--1)', color: 'var(--text-muted)' }}>Page {page}</span>
          <button className="btn btn-ghost btn-sm" disabled={page * 20 >= data.total} onClick={() => setPage((p) => p + 1)}>Next</button>
        </div>
      )}
    </div>
  )
}

function IconButton({ children, ...props }) {
  return (
    <button
      {...props}
      style={{ border: '1px solid var(--paper-line)', borderRadius: 6, padding: 6, background: 'var(--white)', display: 'flex' }}
    >
      {children}
    </button>
  )
}
