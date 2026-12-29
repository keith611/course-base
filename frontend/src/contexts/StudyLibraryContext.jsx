import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'

const LibraryContext = createContext(null)
const KEY = 'coursebase-study-library'

function readLibrary() {
  try {
    const value = JSON.parse(window.localStorage.getItem(KEY) || '{}')
    return {
      saved: Array.isArray(value.saved) ? value.saved : [],
      recent: Array.isArray(value.recent) ? value.recent : [],
    }
  } catch {
    return { saved: [], recent: [] }
  }
}

function snapshot(doc) {
  return {
    id: String(doc.id),
    title: doc.title,
    price: Number(doc.price),
    universityName: doc.universityName,
    courseCode: doc.courseCode,
    course: doc.course,
    documentType: doc.documentType,
    year: doc.year,
    categoryName: doc.categoryName,
    thumbnailUrl: doc.thumbnailUrl,
    purchaseCount: doc.purchaseCount || 0,
    ratingAverage: doc.ratingAverage,
    reviewCount: doc.reviewCount,
  }
}

export function StudyLibraryProvider({ children }) {
  const [library, setLibrary] = useState(readLibrary)

  useEffect(() => {
    try { window.localStorage.setItem(KEY, JSON.stringify(library)) } catch { /* Storage may be unavailable. */ }
  }, [library])

  function toggleSaved(doc) {
    const item = snapshot(doc)
    setLibrary((current) => ({
      ...current,
      saved: current.saved.some((entry) => entry.id === item.id)
        ? current.saved.filter((entry) => entry.id !== item.id)
        : [item, ...current.saved],
    }))
  }

  const recordView = useCallback((doc) => {
    const item = snapshot(doc)
    setLibrary((current) => ({
      ...current,
      recent: [item, ...current.recent.filter((entry) => entry.id !== item.id)].slice(0, 12),
    }))
  }, [])

  function clearRecent() {
    setLibrary((current) => ({ ...current, recent: [] }))
  }

  return <LibraryContext.Provider value={{ ...library, toggleSaved, recordView, clearRecent }}>
    {children}
  </LibraryContext.Provider>
}

export function useStudyLibrary() {
  const context = useContext(LibraryContext)
  if (!context) throw new Error('useStudyLibrary must be used within StudyLibraryProvider')
  return context
}
