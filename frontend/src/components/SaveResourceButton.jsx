import React from 'react'
import { Bookmark } from 'lucide-react'
import { useStudyLibrary } from '../contexts/StudyLibraryContext.jsx'

export default function SaveResourceButton({ doc, compact = false }) {
  const { saved, toggleSaved } = useStudyLibrary()
  const isSaved = saved.some((item) => item.id === String(doc.id))
  return (
    <button type="button" className={compact ? 'save-resource compact' : 'btn btn-ghost save-resource'}
      aria-label={isSaved ? `Remove ${doc.title} from saved resources` : `Save ${doc.title}`}
      aria-pressed={isSaved} title={isSaved ? 'Remove from saved' : 'Save resource'}
      onClick={() => toggleSaved(doc)}>
      <Bookmark size={18} fill={isSaved ? 'currentColor' : 'none'} />
      {!compact && (isSaved ? 'Saved to library' : 'Save to library')}
    </button>
  )
}
