import React, { useEffect, useState } from 'react'
import { Check, Pencil, Search, Star, X } from 'lucide-react'
import * as adminApi from '../adminApi.js'

export default function Reviews() {
  const [data, setData] = useState(null)
  const [query, setQuery] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [editingId, setEditingId] = useState(null)
  const [comment, setComment] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const load = () => {
    adminApi.listReviews({ q: query, page, pageSize: 20 })
      .then(setData)
      .catch((requestError) => setError(requestError.message))
  }

  useEffect(() => { load() }, [page, query])

  const startEdit = (review) => {
    setEditingId(review.id)
    setComment(review.comment)
    setError('')
  }

  const saveEdit = async (reviewId) => {
    setSaving(true)
    setError('')
    try {
      await adminApi.updateReview(reviewId, { comment })
      setEditingId(null)
      await load()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="admin-page">
      <div className="section-head" style={{ marginBottom: 20 }}>
        <div>
          <h2 style={{ margin: 0 }}>Reviews</h2>
          <p style={{ margin: '4px 0 0' }}>Moderate comments shown to customers.</p>
        </div>
      </div>

      <form
        onSubmit={(event) => { event.preventDefault(); setPage(1); setQuery(search) }}
        className="admin-review-search"
      >
        <input
          aria-label="Search reviews"
          placeholder="Search documents, comments, or customer email"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <button type="submit" className="btn btn-ghost"><Search size={16} /> Search</button>
      </form>

      {error && <p className="form-error" role="alert">{error}</p>}

      <div className="admin-card admin-review-table-wrap">
        {!data ? <div className="skeleton" style={{ height: 80 }} /> : data.results.length === 0 ? (
          <div className="empty-state">No reviews found.</div>
        ) : data.results.map((review) => (
          <article className="admin-review-row" key={review.id}>
            <div className="admin-review-main">
              <div className="admin-review-meta">
                <strong>{review.documentTitle}</strong>
                <span className="admin-review-stars" aria-label={`${review.rating} out of 5 stars`}>
                  {Array.from({ length: 5 }, (_, index) => (
                    <Star key={index} size={14} fill={index < review.rating ? 'currentColor' : 'none'} />
                  ))}
                  <span>{review.rating}/5</span>
                </span>
                <span>{review.customerEmail}</span>
                <time dateTime={review.updatedAt}>{new Date(review.updatedAt).toLocaleDateString()}</time>
              </div>

              {editingId === review.id ? (
                <div className="admin-review-editor">
                  <textarea
                    aria-label="Edit review comment"
                    rows={3}
                    maxLength={2000}
                    value={comment}
                    onChange={(event) => setComment(event.target.value)}
                  />
                  <div className="admin-review-edit-actions">
                    <span>{comment.length}/2000</span>
                    <button className="btn btn-primary btn-sm" disabled={saving || !comment.trim()} onClick={() => saveEdit(review.id)}>
                      <Check size={15} /> {saving ? 'Saving…' : 'Save comment'}
                    </button>
                    <button className="btn btn-ghost btn-sm" disabled={saving} onClick={() => setEditingId(null)}>
                      <X size={15} /> Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <p className="admin-review-comment">{review.comment}</p>
              )}
            </div>

            {editingId !== review.id && (
              <button className="btn btn-ghost btn-sm" onClick={() => startEdit(review)}>
                <Pencil size={15} /> Edit comment
              </button>
            )}
          </article>
        ))}
      </div>

      {data && data.total > 20 && (
        <div className="admin-review-pagination">
          <button className="btn btn-ghost btn-sm" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>Previous</button>
          <span>Page {page}</span>
          <button className="btn btn-ghost btn-sm" disabled={page * 20 >= data.total} onClick={() => setPage((current) => current + 1)}>Next</button>
        </div>
      )}
    </div>
  )
}