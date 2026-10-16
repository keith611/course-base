import React, { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ImagePlus, UploadCloud } from 'lucide-react'
import * as adminApi from '../adminApi.js'

const EMPTY = {
  title: '', description: '', universityId: '', categoryId: '', documentTypeId: '', countryId: '',
  faculty: '', course: '', courseCode: '', subject: '', year: new Date().getFullYear(), semester: '',
  price: '', currency: 'USD', status: 'published', thumbnailUrl: '',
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
  const [universities, setUniversities] = useState([])
  const [categories, setCategories] = useState([])
  const [documentTypes, setDocumentTypes] = useState([])
  const [countries, setCountries] = useState([])
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [loaded, setLoaded] = useState(!isEdit)

  useEffect(() => {
    Promise.all([adminApi.listUniversities(), adminApi.listCategories(), adminApi.listDocumentTypes(), adminApi.listCountries()])
      .then(([u, c, t, co]) => { setUniversities(u); setCategories(c); setDocumentTypes(t); setCountries(co) })
      .catch((e) => setError(e.message))
  }, [])

  useEffect(() => {
    if (!isEdit) return
    adminApi.getDocument(id).then((d) => {
      setForm({
        title: d.title, description: d.description || '', universityId: d.universityId, categoryId: d.categoryId,
        documentTypeId: '', countryId: '', faculty: d.faculty || '', course: d.course, courseCode: d.courseCode || '',
        subject: d.subject || '', year: d.year, semester: d.semester || '', price: d.price, currency: d.currency,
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
          title: form.title, description: form.description, faculty: form.faculty,
          course: form.course, courseCode: form.courseCode, subject: form.subject,
          year: Number(form.year), semester: form.semester, price: Number(form.price),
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
    Object.entries(form).forEach(([k, v]) => fd.append(k, v))
    fd.append('file', file)
    fd.append('coverPage', coverPage)
    if (previewFile) fd.append('previewFile', previewFile)
    return fd
  }

  if (!loaded) return <div className="admin-page"><div className="skeleton" style={{ height: 300 }} /></div>

  return (
    <div className="admin-page" style={{ maxWidth: 720 }}>
      <h2 style={{ marginTop: 0 }}>{isEdit ? 'Edit document' : 'Add document'}</h2>
      {error && <p className="form-error">{error}</p>}

      <form onSubmit={handleSubmit}>
        <div className="form-field">
          <label>Title</label>
          <input required value={form.title} onChange={(e) => set('title', e.target.value)} />
        </div>
        <div className="form-field">
          <label>Description</label>
          <textarea rows={3} value={form.description} onChange={(e) => set('description', e.target.value)}
            style={{ width: '100%', padding: 11, border: '1px solid var(--paper-line)', borderRadius: 6, fontFamily: 'var(--font-ui)' }} />
        </div>

        <div className="grid grid-2">
          <div className="form-field">
            <label>University</label>
            <select required disabled={isEdit} value={form.universityId} onChange={(e) => set('universityId', e.target.value)}>
              <option value="">Select…</option>
              {universities.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select>
          </div>
          <div className="form-field">
            <label>Category</label>
            <select required disabled={isEdit} value={form.categoryId} onChange={(e) => set('categoryId', e.target.value)}>
              <option value="">Select…</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
        </div>

        {!isEdit && (
          <div className="grid grid-2">
            <div className="form-field">
              <label>Document type</label>
              <select required value={form.documentTypeId} onChange={(e) => set('documentTypeId', e.target.value)}>
                <option value="">Select…</option>
                {documentTypes.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>
            <div className="form-field">
              <label>Country</label>
              <select required value={form.countryId} onChange={(e) => set('countryId', e.target.value)}>
                <option value="">Select…</option>
                {countries.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
          </div>
        )}

        <div className="grid grid-2">
          <div className="form-field"><label>Faculty</label><input value={form.faculty} onChange={(e) => set('faculty', e.target.value)} /></div>
          <div className="form-field"><label>Subject</label><input value={form.subject} onChange={(e) => set('subject', e.target.value)} /></div>
        </div>
        <div className="grid grid-2">
          <div className="form-field"><label>Course</label><input required value={form.course} onChange={(e) => set('course', e.target.value)} /></div>
          <div className="form-field"><label>Course code</label><input value={form.courseCode} onChange={(e) => set('courseCode', e.target.value)} /></div>
        </div>
        <div className="grid grid-3">
          <div className="form-field"><label>Year</label><input type="number" required value={form.year} onChange={(e) => set('year', e.target.value)} /></div>
          <div className="form-field"><label>Semester</label><input value={form.semester} onChange={(e) => set('semester', e.target.value)} /></div>
          <div className="form-field"><label>Price (USD)</label><input type="number" step="0.01" required value={form.price} onChange={(e) => set('price', e.target.value)} /></div>
        </div>

        <div className="form-field">
          <label>Status</label>
          <select value={form.status} onChange={(e) => set('status', e.target.value)}>
            <option value="draft">Draft</option>
            <option value="published">Published</option>
            <option value="unpublished">Unpublished</option>
            <option value="archived">Archived</option>
          </select>
        </div>

        <div className="form-field">
          <label>{isEdit ? 'Replace document file (optional)' : 'Document file'}</label>
          <UploadDropzone
            id="document-file"
            title="Drop a document here or browse files"
            hint="PDF, DOC, or DOCX · maximum 25MB"
            accept=".pdf,.doc,.docx"
            file={file}
            Icon={UploadCloud}
            onFile={handleDocumentFile}
          />
        </div>

        {file?.name.toLowerCase().endsWith('.pdf') && (
          <div className="form-field">
            <label htmlFor="cover-page-number">PDF cover page number</label>
            <input
              id="cover-page-number"
              type="number"
              min="1"
              step="1"
              required
              value={coverPage}
              onChange={(e) => setCoverPage(e.target.value)}
            />
            <div className="form-hint">Choose which page from the PDF will appear as the public sample.</div>
          </div>
        )}

        <div className="form-field">
          <label>Title-page preview image {isEdit ? '(optional)' : ''}</label>
          <UploadDropzone
            id="title-page-image"
            title="Drop a title-page image or browse files"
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

        <button className="btn btn-primary" disabled={submitting}>
          {submitting ? 'Saving…' : isEdit ? 'Save changes' : 'Create document'}
        </button>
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
