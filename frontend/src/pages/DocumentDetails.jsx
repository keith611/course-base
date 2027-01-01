import React, { useEffect, useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { Check, FileText, Lock, ShieldCheck, ShoppingCart, X } from 'lucide-react'
import { getDocument } from '../services/api.js'
import { getDocumentReviews, submitDocumentReview } from '../services/api.js'
import { useCart } from '../contexts/CartContext.jsx'
import { useCustomerAuth } from '../contexts/CustomerAuthContext.jsx'
import { useToast } from '../components/Toast.jsx'
import { RatingInput, RatingSummary } from '../components/ReviewControls.jsx'
import SaveResourceButton from '../components/SaveResourceButton.jsx'
import PreviewImage from '../components/PreviewImage.jsx'
import { formatPrice } from '../services/formatPrice.js'
import { useStudyLibrary } from '../contexts/StudyLibraryContext.jsx'

export default function DocumentDetails() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { items, addItem } = useCart()
  const { customer, loading } = useCustomerAuth()
  const { recordView } = useStudyLibrary()
  const { showToast } = useToast()
  const [doc, setDoc] = useState(null)
  const [reviewData, setReviewData] = useState({ averageRating: null, reviewCount: 0, reviews: [], myReview: null })
  const [reviewsLoaded, setReviewsLoaded] = useState(false)
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const [reviewError, setReviewError] = useState('')
  const [submittingReview, setSubmittingReview] = useState(false)
  const [error, setError] = useState(null)
  const [activePreview, setActivePreview] = useState(null)

  useEffect(() => {
    if (doc) recordView(doc)
  }, [doc, recordView])

  useEffect(() => {
    if (!activePreview) return undefined

    const previousOverflow = document.body.style.overflow
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setActivePreview(null)
    }

    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [activePreview])

  useEffect(() => {
    let active = true
    setDoc(null)
    setError(null)
    setReviewsLoaded(false)
    setReviewData({ averageRating: null, reviewCount: 0, reviews: [], myReview: null })
    setRating(0)
    setComment('')
    getDocument(id).then((value) => { if (active) setDoc(value) }).catch((e) => { if (active) setError(e.message) })
    getDocumentReviews(id).then((data) => {
      if (!active) return
      setReviewData(data)
      setRating(data.myReview?.rating || 0)
      setComment(data.myReview?.comment || '')
    }).catch(() => { if (active) setReviewData({ averageRating: null, reviewCount: 0, reviews: [], myReview: null }) })
      .finally(() => { if (active) setReviewsLoaded(true) })
    return () => { active = false }
  }, [id])

  const handleReviewSubmit = async (event) => {
    event.preventDefault()
    setReviewError('')
    if (!rating) {
      setReviewError('Choose a star rating before submitting.')
      return
    }
    setSubmittingReview(true)
    try {
      await submitDocumentReview(id, { rating, comment })
      const updatedReviews = await getDocumentReviews(id)
      setReviewData(updatedReviews)
      showToast('Your review has been saved.', 'success')
    } catch (reviewSubmitError) {
      setReviewError(reviewSubmitError.message || 'Could not save your review.')
    } finally {
      setSubmittingReview(false)
    }
  }

  if (error) {
    return (
      <div className="container section">
        <div className="empty-state">
          <h3 style={{ color: 'var(--ink-navy)' }}>Document not found</h3>
          <p>{error}</p>
          <Link to="/browse" className="btn btn-primary">Back to browse</Link>
        </div>
      </div>
    )
  }

  if (!doc) {
    return (
      <div className="container section">
        <div className="skeleton" style={{ height: 32, width: '50%', marginBottom: 16 }} />
        <div className="skeleton" style={{ height: 300, width: '100%' }} />
      </div>
    )
  }

  const isInCart = items.some((item) => String(item.id) === String(doc.id))
  const previewPages = (doc.previewUrls?.filter((url) => typeof url === 'string' && url.trim()).length
    ? doc.previewUrls
    : [doc.previewUrl]).filter((url) => typeof url === 'string' && url.trim())

  return (
    <div className="container section document-page">
      <Link className="page-back" to="/browse">← Browse resources</Link>
      <div className="checkout-layout">
        <div>
          <div className="doc-meta" style={{ marginBottom: 12 }}>
            {doc.documentType && <span className="tag">{doc.documentType}</span>}
            <span className="tag tag-violet">{doc.categoryName}</span>
            {(doc.year || doc.semester) && <span className="tag">{[doc.year, doc.semester].filter(Boolean).join(' · ')}</span>}
          </div>
          <h1 style={{ fontSize: 'var(--step-3)' }}>{doc.title}</h1>
          <p className="doc-university" style={{ fontSize: 'var(--step-0)', marginBottom: 24 }}>
            {[doc.universityName, doc.course, doc.courseCode && `(${doc.courseCode})`].filter(Boolean).join(' · ')}
          </p>

          <h3>About this document</h3>
          <p>{doc.description}</p>

          <h3>Preview</h3>
          <div className="document-preview">
            {previewPages.length ? (
              <div className="document-preview-pages">
                {previewPages.map((previewUrl, index) => (
                  <figure key={previewUrl}>
                    <button
                      className="document-preview-open"
                      type="button"
                      onClick={() => setActivePreview({ url: previewUrl, page: index + 1 })}
                      aria-label={`View page ${index + 1} preview larger`}
                    >
                      <PreviewImage src={previewUrl} alt={`Page ${index + 1} preview of ${doc.title}`} />
                    </button>
                    <figcaption>Page {index + 1}</figcaption>
                  </figure>
                ))}
              </div>
            ) : (
              <div className="document-preview-empty">
                <FileText size={40} strokeWidth={1.5} />
                <p>A document preview is not available yet.</p>
              </div>
            )}
            {previewPages.length > 0 && (
              <p className="document-preview-caption">
                Previewing the first {previewPages.length} {previewPages.length === 1 ? 'page' : 'pages'} · full document available after purchase
              </p>
            )}
          </div>

          <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', color: 'var(--text-muted)', fontSize: 'var(--step--1)' }}>
            <ShieldCheck size={18} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>This document is stored privately and only unlocked via a secure link after payment is verified.</span>
          </div>

          <section className="document-reviews" aria-labelledby="reviews-heading">
            <div className="reviews-header">
              <div>
                <h3 id="reviews-heading">Ratings & reviews</h3>
                <RatingSummary rating={reviewData.averageRating} count={reviewData.reviewCount} />
              </div>
            </div>

            {loading ? <p role="status">Checking your account…</p> : customer ? (
              <form className="review-form" onSubmit={handleReviewSubmit}>
                <h4>{reviewData.myReview ? 'Update your review' : 'Leave a review'}</h4>
                <RatingInput value={rating} onChange={setRating} disabled={!reviewsLoaded || submittingReview} />
                <label className="review-label" htmlFor="document-review-comment">Your comment</label>
                <textarea
                  id="document-review-comment"
                  value={comment}
                  onChange={(event) => setComment(event.target.value)}
                  maxLength={2000}
                  rows={4}
                  disabled={!reviewsLoaded || submittingReview}
                  placeholder="What should other students know about this document?"
                  required
                />
                {reviewError && <div className="form-error" role="alert">{reviewError}</div>}
                <div className="review-form-footer">
                  <span>{comment.length}/2000</span>
                  <button className="btn btn-primary btn-sm" disabled={!reviewsLoaded || submittingReview}>
                    {!reviewsLoaded ? 'Loading reviews…' : submittingReview ? 'Saving…' : reviewData.myReview ? 'Update review' : 'Post review'}
                  </button>
                </div>
              </form>
            ) : (
              <p className="review-sign-in">
                <Link to="/account">Sign in</Link> to rate this document and share a comment.
              </p>
            )}

            <div className="review-list">
              {reviewData.reviews.map((review) => (
                <article className="review-item" key={review.id}>
                  <div className="review-item-header">
                    <RatingSummary rating={review.rating} count={0} compact showCount={false} />
                    <time dateTime={review.updatedAt}>{new Date(review.updatedAt).toLocaleDateString()}</time>
                  </div>
                  <p>{review.comment}</p>
                  {review.adminEdited && <span className="review-edited">Edited by Coursebase</span>}
                </article>
              ))}
              {reviewData.reviewCount > reviewData.reviews.length && (
                <p className="review-more-count">Showing {reviewData.reviews.length} of {reviewData.reviewCount} reviews.</p>
              )}
            </div>
          </section>
        </div>

        <div className="summary-card">
          <p className="section-kicker">Resource access</p>
          <div className="doc-price" style={{ fontSize: 'var(--step-3)', marginBottom: 4 }}>
            {formatPrice(doc.price, doc.currency)}
          </div>
          <p style={{ marginBottom: 20 }}>{doc.purchaseCount > 0 ? `${doc.purchaseCount} students have purchased this document` : 'Available to purchase'}</p>
          <div className="summary-rating"><RatingSummary rating={reviewData.averageRating} count={reviewData.reviewCount} /></div>
          <SaveResourceButton doc={doc} />
          <button className="btn btn-primary btn-block" onClick={() => navigate(`/checkout/${doc.id}`)}>
            Buy now
          </button>
          <button
            className="btn btn-ghost btn-block"
            style={{ marginTop: 10 }}
            onClick={() => addItem(doc)}
            disabled={isInCart}
          >
            {isInCart ? <><Check size={18} /> Added to cart</> : <><ShoppingCart size={18} /> Add to cart</>}
          </button>
          <p style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 'var(--step--1)', marginTop: 12, marginBottom: 0 }}>
            <Lock size={14} /> Sign in required to purchase; browsing is open
          </p>
        </div>
      </div>

      {activePreview && (
        <div
          className="document-preview-lightbox"
          role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget) setActivePreview(null)
          }}
        >
          <div
            className="document-preview-lightbox-content"
            role="dialog"
            aria-modal="true"
            aria-label={`Page ${activePreview.page} preview`}
          >
            <button
              className="document-preview-lightbox-close"
              type="button"
              onClick={() => setActivePreview(null)}
              aria-label="Close preview"
            >
              <X size={22} />
            </button>
            <PreviewImage
              src={activePreview.url}
              alt={`Enlarged page ${activePreview.page} preview of ${doc.title}`}
            />
            <p>Page {activePreview.page} · Preview only</p>
          </div>
        </div>
      )}
    </div>
  )
}
