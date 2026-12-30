import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bookmark, Clock } from 'lucide-react'
import { DocumentCard } from '../components/Catalog.jsx'
import { useStudyLibrary } from '../contexts/StudyLibraryContext.jsx'
import { getDocument } from '../services/api.js'
import SaveResourceButton from '../components/SaveResourceButton.jsx'
import PageHeading from '../components/PageHeading.jsx'

export default function StudyLibrary() {
  const { saved, recent, clearRecent } = useStudyLibrary()
  const [tab, setTab] = useState('saved')
  const [loaded, setLoaded] = useState(null)
  const [retry, setRetry] = useState(0)
  const items = tab === 'saved' ? saved : recent
  useEffect(() => {
    let active = true
    setLoaded(null)
    Promise.all(items.map(async (item) => {
      try { return { item, doc: await getDocument(item.id) } }
      catch { return { item, doc: null } }
    })).then((results) => { if (active) setLoaded(results) })
    return () => { active = false }
  }, [items, retry])
  return (
    <div className="container section study-library-page">
      <PageHeading label="Study library" title="Your study library">Keep useful resources close and return to documents you’ve recently opened on this device.</PageHeading>
      <div className="library-tabs" aria-label="Library sections">
        <button type="button" aria-pressed={tab === 'saved'} onClick={() => setTab('saved')}>
          <Bookmark size={17} /> Saved <span>{saved.length}</span>
        </button>
        <button type="button" aria-pressed={tab === 'recent'} onClick={() => setTab('recent')}>
          <Clock size={17} /> Recently viewed <span>{recent.length}</span>
        </button>
      </div>
      {tab === 'recent' && recent.length > 0 && <button className="btn btn-ghost clear-history" onClick={clearRecent}>Clear history</button>}
      {items.length ? !loaded ? <p role="status">Loading your resources…</p>
        : <div className="grid grid-4">{loaded.map(({ item, doc }) => doc
          ? <DocumentCard key={item.id} doc={doc} />
          : <div className="library-empty" key={item.id}>
            <h3>{item.title}</h3><p>We couldn’t load this resource.</p>
            <button className="btn btn-ghost" onClick={() => setRetry((n) => n + 1)}>Retry</button>
            {tab === 'saved' && <SaveResourceButton doc={item} />}
          </div>)}</div>
        : <div className="library-empty">
          {tab === 'saved' ? <Bookmark size={30} /> : <Clock size={30} />}
          <h2>{tab === 'saved' ? 'Your saved shelf is empty' : 'No recent resources yet'}</h2>
          <p>{tab === 'saved' ? 'Save a resource from any document card to find it here later.' : 'Open a document and it will appear here.'}</p>
          <Link className="btn btn-primary" to="/browse">Browse resources</Link>
        </div>}
    </div>
  )
}
