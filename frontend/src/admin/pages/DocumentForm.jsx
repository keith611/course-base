import React, { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Minus, Plus, Send, ChevronDown, RefreshCw, X } from 'lucide-react'
import * as adminApi from '../adminApi.js'

const EMPTY = {
  title: '', description: '', categoryId: '', course: '',
  price: '1.00', currency: 'USD', status: 'published', thumbnailUrl: '',
}

export default function DocumentForm() {
  const { id } = useParams()
  const isEdit = Boolean(id)
  const navigate = useNavigate()

  const [form, setForm] = useState(EMPTY)
  const [file, setFile] = useState(null)
  const [textbookSearch, setTextbookSearch] = useState('')
  const [textbookSearchMessage, setTextbookSearchMessage] = useState('')
  const [keywords, setKeywords] = useState([])
  const [keywordInput, setKeywordInput] = useState('')
  const [categories, setCategories] = useState([])
  const [courses, setCourses] = useState([])
  const [categoriesLoading, setCategoriesLoading] = useState(true)
  const [coursesLoading, setCoursesLoading] = useState(true)
  const [categoriesLoadError, setCategoriesLoadError] = useState('')
  const [coursesLoadError, setCoursesLoadError] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [loaded, setLoaded] = useState(!isEdit)

  useEffect(() => {
    adminApi.listCategories()
      .then(setCategories)
      .catch((e) => setCategoriesLoadError(e.message))
      .finally(() => setCategoriesLoading(false))
    adminApi.listCourses()
      .then(setCourses)
      .catch((e) => setCoursesLoadError(e.message))
      .finally(() => setCoursesLoading(false))
  }, [])

  useEffect(() => {
    if (!isEdit) return
    adminApi.getDocument(id).then((d) => {
      setForm({
        title: d.title, description: d.description || '', categoryId: d.categoryId, course: d.course,
        price: d.price, currency: d.currency,
        status: d.status, thumbnailUrl: d.thumbnailUrl || '',
      })
      setKeywords(d.keywords || [])
      setLoaded(true)
    }).catch((e) => setError(e.message))
  }, [id])

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }))

  const getDocumentKeywords = () => {
    const seen = new Set()
    return [...keywords, ...keywordInput.split(',')]
      .map((keyword) => keyword.trim())
      .filter((keyword) => {
        const normalized = keyword.toLocaleLowerCase()
        if (!normalized || seen.has(normalized)) return false
        seen.add(normalized)
        return true
      })
  }

  const handleDocumentFile = (selectedFile) => {
    if (!selectedFile) return
    const extension = selectedFile.name.split('.').pop().toLowerCase()
    if (!['pdf', 'doc', 'docx'].includes(extension)) {
      setError('Choose a PDF, DOC, or DOCX document.')
      return
    }
    if (selectedFile.size > 25 * 1024 * 1024) {
      setError('Document files must be 25MB or smaller.')
      return
    }
    setError('')
    setFile(selectedFile)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const savedKeywords = getDocumentKeywords()
      if (isEdit) {
        await adminApi.updateDocument(id, {
          title: form.title, description: form.description,
          keywords: savedKeywords,
          course: form.course, price: Number(form.price),
          currency: form.currency, status: form.status, thumbnailUrl: form.thumbnailUrl,
        })
        if (file) await adminApi.replaceDocumentFile(id, buildFileForm())
      } else {
        if (!file) throw new Error('Please attach the document file (PDF, DOC or DOCX).')
        await adminApi.createDocument(buildCreateForm(savedKeywords))
      }
      navigate('/admin/documents')
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  const buildFileForm = () => {
    const fd = new FormData()
    fd.append('file', file)
    return fd
  }

  const buildCreateForm = (savedKeywords) => {
    const fd = new FormData()
    Object.entries(form).forEach(([k, v]) => {
      if (v !== '') fd.append(k, v)
    })
    savedKeywords.forEach((keyword) => fd.append('keywords', keyword))
    fd.append('file', file)
    return fd
  }

  const addKeywords = (value) => {
    const additions = value.split(',').map((keyword) => keyword.trim()).filter(Boolean)
    if (additions.length) {
      setKeywords((current) => {
        const seen = new Set(current.map((keyword) => keyword.toLocaleLowerCase()))
        return [...current, ...additions.filter((keyword) => {
          const normalized = keyword.toLocaleLowerCase()
          if (seen.has(normalized)) return false
          seen.add(normalized)
          return true
        })]
      })
    }
    setKeywordInput('')
  }

  if (!loaded) return <div className="admin-page"><div className="skeleton" style={{ height: 300 }} /></div>

  return (
    <div className="admin-page admin-document-page">
      <div className="admin-document-heading">
        <div>
          <h2>{isEdit ? 'Edit document' : 'Upload Documents'}</h2>
        </div>
      </div>

      {error && <p className="form-error admin-document-error" role="alert">{error}</p>}

      <form className="admin-document-form" onSubmit={handleSubmit}>
        <section className="admin-upload-card" aria-labelledby="document-upload-heading">
          <div className="admin-upload-card-heading">
            <h3 id="document-upload-heading">{isEdit ? 'Update your document' : 'Make money from your notes'}</h3>
            <div className="admin-upload-heading-icons" aria-hidden="true">
              <ChevronDown size={15} />
              <RefreshCw size={14} />
              <X size={15} />
            </div>
          </div>
          <div className="admin-upload-card-body">
            <div className="form-field">
              <label className="admin-upload-label" htmlFor="document-title">Document Title <span aria-hidden="true">*</span></label>
              <input id="document-title" required value={form.title} onChange={(e) => set('title', e.target.value)} />
            </div>

            <div className="form-field">
              <label className="admin-upload-label">Associated Textbook</label>
              <div className="admin-textbook-panel">
                <strong>Connect this document to its textbook</strong>
                <p>If this resource belongs to a textbook, select it below. This helps students discover other resources for the same book.</p>
                <span className="admin-optional-chip">Optional</span>
                <label htmlFor="textbook-search">Search for a different book</label>
                <input
                  id="textbook-search"
                  value={textbookSearch}
                  onChange={(event) => { setTextbookSearch(event.target.value); setTextbookSearchMessage('') }}
                  placeholder="Search by book title, author or ISBN"
                />
                <button
                  className="admin-textbook-search"
                  type="button"
                  onClick={() => setTextbookSearchMessage('Textbook search is a visual preview and is not connected to a book catalog yet.')}
                >
                  SEARCH BOOKS
                </button>
                {textbookSearchMessage && <p className="admin-preview-note" role="status">{textbookSearchMessage}</p>}
              </div>
            </div>

            <div className="form-field">
              <label className="admin-upload-label" htmlFor="document-description">Document Description</label>
              <textarea id="document-description" rows={10} value={form.description} onChange={(e) => set('description', e.target.value)} />
            </div>

            <div className="form-field">
              <label className="admin-upload-label" htmlFor="document-course">Select Course <span aria-hidden="true">*</span></label>
              <select id="document-course" required value={form.course} onChange={(e) => set('course', e.target.value)}>
                <option value="">Select course</option>
                {form.course && !courses.some((course) => course.name === form.course) && (
                  <option value={form.course}>{form.course} (current)</option>
                )}
                {courses.map((course) => <option key={course.id} value={course.name}>{course.name}</option>)}
              </select>
              {coursesLoading
                ? <div className="form-hint">Loading course list…</div>
                : coursesLoadError
                  ? <p className="form-error" role="alert">Courses couldn’t be loaded: {coursesLoadError}</p>
                  : <div className="form-hint">{courses.length ? `${courses.length.toLocaleString()} courses available.` : 'No courses are available in the catalog yet.'}</div>}
            </div>

            <div className="form-field">
              <label className="admin-upload-label" htmlFor="document-category">Select Category <span aria-hidden="true">*</span></label>
              <select id="document-category" required disabled={isEdit} value={form.categoryId} onChange={(e) => set('categoryId', e.target.value)}>
                <option value="">Select category</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              {categoriesLoading
                ? <div className="form-hint">Loading categories…</div>
                : categoriesLoadError
                  ? <p className="form-error" role="alert">Categories couldn’t be loaded: {categoriesLoadError}</p>
                  : <div className="form-hint">{categories.length ? `${categories.length.toLocaleString()} categories available.` : 'No categories are available in the catalog yet.'}</div>}
            </div>

            <div className="form-field">
              <label className="admin-upload-label" htmlFor="document-keywords">
                Name as many keywords as possible describing your document <span aria-hidden="true">*</span>
              </label>
              <input
                id="document-keywords"
                value={keywordInput}
                onChange={(event) => {
                  const parts = event.target.value.split(',')
                  if (parts.length > 1) {
                    addKeywords(parts.slice(0, -1).join(','))
                    setKeywordInput(parts[parts.length - 1])
                  } else {
                    setKeywordInput(event.target.value)
                  }
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ',') {
                    event.preventDefault()
                    event.stopPropagation()
                    addKeywords(keywordInput)
                    event.currentTarget.focus()
                  } else if (event.key === 'Backspace' && !keywordInput && keywords.length) {
                    setKeywords((current) => current.slice(0, -1))
                  }
                }}
                onBlur={() => addKeywords(keywordInput)}
                placeholder="Separate each keyword with a comma or by pressing Enter"
              />
              {keywords.length > 0 && (
                <div className="admin-keyword-list" aria-label="Document keywords">
                  {keywords.map((keyword, index) => (
                    <span className="admin-keyword" key={`${keyword}-${index}`}>
                      {keyword}
                      <button
                        type="button"
                        aria-label={`Remove keyword ${keyword}`}
                        onClick={() => setKeywords((current) => current.filter((_, itemIndex) => itemIndex !== index))}
                      >
                        <X size={14} />
                      </button>
                    </span>
                  ))}
                </div>
              )}
              <div className="form-hint">Keywords are saved with the document and used by the public search.</div>
            </div>

            <div className="form-field">
              <label className="admin-upload-label" htmlFor="document-price">Price <span aria-hidden="true">*</span></label>
              <div className="admin-price-stepper">
                <button type="button" aria-label="Decrease price" onClick={() => set('price', Math.max(0, (Number(form.price) || 0) - 0.1).toFixed(2))}>
                  <Minus size={16} />
                </button>
                <span aria-hidden="true">$</span>
                <input id="document-price" type="number" min="0" step="0.01" required value={form.price} onChange={(e) => set('price', e.target.value)} />
                <button type="button" aria-label="Increase price" onClick={() => set('price', ((Number(form.price) || 0) + 0.1).toFixed(2))}>
                  <Plus size={16} />
                </button>
              </div>
            </div>

            <div className="form-field admin-earnings-field">
              <label className="admin-upload-label">Earnings per Sale</label>
              <div className="admin-earnings-preview">Not configured</div>
              <div className="form-hint">Payout amounts aren’t configured in this admin app.</div>
            </div>

            <div className="form-field">
              <label className="admin-upload-label">{isEdit ? 'Replace Document File (optional)' : 'Attach File'} {!isEdit && <span aria-hidden="true">*</span>}</label>
              <input
                id="document-file"
                className="admin-native-file-input"
                type="file"
                accept=".pdf,.doc,.docx"
                aria-label="Choose document file"
                onChange={(event) => handleDocumentFile(event.target.files[0])}
              />
              {file && <div className="admin-selected-file">{file.name}</div>}
              <div className="form-hint">Accepted format: PDF, DOC, or DOCX. Maximum 25MB. The first three pages are prepared automatically for the public preview.</div>
            </div>

            <div className="admin-form-actions">
              <button className="btn btn-primary" disabled={submitting}>
                {submitting ? 'Uploading…' : isEdit ? 'Save changes' : 'Upload Document'}
                {!submitting && <Send size={16} />}
              </button>
            </div>
          </div>
        </section>
      </form>
    </div>
  )
}
