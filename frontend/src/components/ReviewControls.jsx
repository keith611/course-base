import React from 'react'
import { Star } from 'lucide-react'

export function RatingSummary({ rating = 0, count = 0, compact = false, showCount = true }) {
    const roundedRating = Math.round(Number(rating) || 0)

    if (compact && !count && showCount) {
        return <span className="rating-summary-text">Not yet rated</span>
    }

    return (
        <span className={`rating-summary ${compact ? 'compact' : ''}`}>
            <span className="rating-stars" aria-label={`${rating || 0} out of 5 stars`}>
                {[1, 2, 3, 4, 5].map((star) => (
                    <Star key={star} size={compact ? 14 : 17} fill={star <= roundedRating ? 'currentColor' : 'none'} />
                ))}
            </span>
            {showCount && (
                count > 0
                    ? <span className="rating-summary-text">{Number(rating).toFixed(1)} ({count})</span>
                    : <span className="rating-summary-text">No ratings</span>
            )}
        </span>
    )
}

export function RatingInput({ value, onChange, disabled = false }) {
    return (
        <div className="rating-input" role="group" aria-label="Your rating">
            {[1, 2, 3, 4, 5].map((star) => (
                <button
                    key={star}
                    type="button"
                    className={star <= value ? 'selected' : ''}
                    aria-label={`Rate ${star} star${star === 1 ? '' : 's'}`}
                    aria-pressed={value === star}
                    disabled={disabled}
                    onClick={() => onChange(star)}
                >
                    <Star size={25} fill={star <= value ? 'currentColor' : 'none'} />
                </button>
            ))}
        </div>
    )
}
