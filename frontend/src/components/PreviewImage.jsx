import React, { useState } from 'react'
import { FileText } from 'lucide-react'

export default function PreviewImage({ src, alt, className = '', loading = 'lazy', fallbackLabel = 'Preview unavailable' }) {
  const [failedSrc, setFailedSrc] = useState(null)
  if (!src?.trim() || failedSrc === src) {
    return <span className="preview-image-fallback" role="img" aria-label={fallbackLabel}>
      <FileText size={26} strokeWidth={1.5} aria-hidden="true" />
      <span aria-hidden="true">{fallbackLabel}</span>
    </span>
  }
  return <img src={src} alt={alt} className={className} loading={loading} onError={() => setFailedSrc(src)} />
}
