import React, { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ImagePlus, Minus, Plus, Send, ChevronDown, RefreshCw, X } from 'lucide-react'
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
  const [previewFile, setPreviewFile] = useState(null)
  const [previewImageUrl, setPreviewImageUrl] = useState('')
  const [savedPreviewUrl, setSavedPreviewUrl] = useState('')
  const [coverPage, setCoverPage] = useState('1')
  const [textbookSearch, setTextbookSearch] = useState('')
  const [textbookSearchMessage, setTextbookSearchMessage] = useState('')
  const [keywords, setKeywords] = useState('')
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
      setSavedPreviewUrl(d.previewUrl || d.thumbnailUrl || '')
      setLoaded(true)
    }).catch((e) => setError(e.message))
  }, [id])

  useEffect(() => {
    if (!previewFile) {
      setPreviewImageUrl('')
      return
    }
    const objectUrl = URL.createObjectURL(previewFile)
    setPreviewImageUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [previewFile])

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }))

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
    setPreviewFile(null)
    setCoverPage('1')
  }

  const handlePreviewFile = (selectedFile) => {
    if (!selectedFile) return
    const extension = selectedFile.name.split('.').pop().toLowerCase()
    if (!['jpg', 'jpeg', 'png', 'webp'].includes(extension)) {
      setError('Choose a JPG, PNG, or WebP image for the title-page preview.')
      return
    }
    if (selectedFile.size > 5 * 1024 * 1024) {
      setError('Preview images must be 5MB or smaller.')
      return
    }
    setError('')
    setPreviewFile(selectedFile)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      if (isEdit) {
        await adminApi.updateDocument(id, {
          title: form.title, description: form.description,
          course: form.course, price: Number(form.price),
          currency: form.currency, status: form.status, thumbnailUrl: form.thumbnailUrl,
        })
        if (file) await adminApi.replaceDocumentFile(id, buildFileForm())
        else if (previewFile) await adminApi.replaceDocumentPreview(id, buildPreviewForm())
      } else {
        if (!file) throw new Error('Please attach the document file (PDF, DOC or DOCX).')
        if (!file.name.toLowerCase().endsWith('.pdf') && !previewFile) {
          throw new Error('Please attach an image title-page preview for DOC or DOCX files.')
        }
        await adminApi.createDocument(buildCreateForm())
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
    fd.append('coverPage', coverPage)
    if (previewFile) fd.append('previewFile', previewFile)
    return fd
  }

  const buildPreviewForm = () => {
    const fd = new FormData()
    fd.append('previewFile', previewFile)
    return fd
  }

  const buildCreateForm = () => {
    const fd = new FormData()
    Object.entries(form).forEach(([k, v]) => {
      if (v !== '') fd.append(k, v)
    })
    fd.append('file', file)
    fd.append('coverPage', coverPage)
    if (previewFile) fd.append('previewFile', previewFile)
    return fd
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
                value={keywords}
                onChange={(event) => setKeywords(event.target.value)}
                placeholder="Separate each keyword with a comma or by pressing Enter"
              />
              <div className="form-hint">Keywords are shown for layout preview only and are not saved yet.</div>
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
              <div className="form-hint">Accepted format: PDF, DOC, or DOCX. Maximum 25MB.</div>
            </div>

            {file?.name.toLowerCase().endsWith('.pdf') && (
              <div className="form-field">
                <label className="admin-upload-label" htmlFor="cover-page-number">PDF sample page</label>
                <input id="cover-page-number" type="number" min="1" step="1" required value={coverPage} onChange={(e) => setCoverPage(e.target.value)} />
                <div className="form-hint">Choose which page from the PDF will appear as the public sample.</div>
              </div>
            )}

            <div className="form-field">
              <label className="admin-upload-label">{isEdit ? 'Title-page preview image (optional)' : 'Title-page preview image'}</label>
              <UploadDropzone
                id="title-page-image"
                title="Choose a preview image"
                hint="JPG, PNG, or WebP · maximum 5MB"
                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                file={previewFile}
                imageUrl={previewImageUrl || savedPreviewUrl}
                imageAlt="Selected title-page preview"
                Icon={ImagePlus}
                onFile={handlePreviewFile}
              />
              <div className="form-hint">
                For PDFs, the selected page is used unless you add an image. DOC and DOCX files need an image preview.
              </div>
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

function UploadDropzone({ id, title, hint, accept, file, imageUrl, imageAlt, Icon, onFile }) {
  const [dragging, setDragging] = useState(false)

  const receiveFile = (event) => {
    event.preventDefault()
    setDragging(false)
    onFile(event.dataTransfer.files[0])
  }

  return (
    <div
      className={`admin-dropzone ${dragging ? 'is-dragging' : ''} ${file ? 'has-file' : ''}`}
      onDragEnter={(event) => { event.preventDefault(); setDragging(true) }}
      onDragOver={(event) => { event.preventDefault(); setDragging(true) }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setDragging(false)
      }}
      onDrop={receiveFile}
    >
      <input
        id={id}
        className="admin-dropzone-input"
        type="file"
        accept={accept}
        aria-label={title}
        onChange={(event) => onFile(event.target.files[0])}
      />
      <label className="admin-dropzone-target" htmlFor={id}>
        {imageUrl
          ? <img className="admin-dropzone-image" src={imageUrl} alt={imageAlt} />
          : <span className="admin-dropzone-icon"><Icon size={22} /></span>}
        <span className="admin-dropzone-copy">
          <strong>{file?.name || title}</strong>
          <span>{hint}</span>
        </span>
      </label>
    </div>
  )
}
