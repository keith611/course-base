import React, { useEffect, useState } from 'react'
import { BookOpen, ChevronLeft, ChevronRight, Eye, Pause, Play } from 'lucide-react'
import library from '../assets/hero-optimized.jpg'
import group from '../assets/study-group.jpg'
import together from '../assets/study-together.jpg'
import notes from '../assets/study-notes.jpg'

const moments = [
  { image: library, alt: 'Student studying with a laptop and books in a library', title: 'Library study session', position: 'center' },
  { image: group, alt: 'Students discussing their work in a library', title: 'Study together', position: 'center 70%' },
  { image: together, alt: 'Students working on a laptop and reading a book', title: 'Find your focus', position: 'center' },
  { image: notes, alt: 'A student writing notes beside an open book', title: 'Make revision time count', position: 'center 42%' },
]

export default function CampusGallery() {
  const [index, setIndex] = useState(0)
  const [playing, setPlaying] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const [resumeRequested, setResumeRequested] = useState(false)
  const running = playing && ((!hovered && !focused) || resumeRequested)
  const moment = moments[index]
  useEffect(() => {
    if (!running) return undefined
    const timer = window.setInterval(() => setIndex((current) => (current + 1) % moments.length), 7000)
    return () => window.clearInterval(timer)
  }, [running, index])

  function change(next) {
    setIndex((next + moments.length) % moments.length)
    setPlaying(false)
    setResumeRequested(false)
  }

  return (
    <div className="campus-gallery" role="region" aria-label="Campus photo gallery"
      onPointerEnter={(event) => { if (event.pointerType === 'mouse') setHovered(true) }}
      onPointerLeave={() => { setHovered(false); setResumeRequested(false) }}
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setFocused(false)
          setResumeRequested(false)
        }
      }}>
      <div className="gallery-frame">
        <img key={moment.image} className="gallery-photo" src={moment.image} alt={moment.alt}
          style={{ objectPosition: moment.position }} fetchPriority={index === 0 ? 'high' : 'auto'} />
        <div className="gallery-caption">
          <span>Campus moments</span>
          <strong>{moment.title}</strong>
        </div>
        <div className="gallery-count" aria-hidden="true">{String(index + 1).padStart(2, '0')} / {String(moments.length).padStart(2, '0')}</div>
        <div className="gallery-progress" aria-hidden="true">
          <span key={index + '-' + running} className={running ? 'running' : ''} />
        </div>
      </div>
      <div className="gallery-badge" aria-hidden="true">
        <span><BookOpen size={19} /></span>
        <div><strong>Study collection</strong><small>Notes, papers and guides</small></div>
      </div>
      <div className="gallery-preview-badge" aria-hidden="true">
        <span><Eye size={18} /></span>
        <div><strong>Document previews</strong><small>Explore sample pages</small></div>
      </div>
      <div className="gallery-controls" aria-label="Campus photo gallery">
        <div className="gallery-dots">
          {moments.map((item, position) => (
            <button key={item.title} type="button" aria-label={`Show photo ${position + 1}: ${item.title}`}
              aria-pressed={index === position} onClick={() => change(position)} />
          ))}
        </div>
        <div className="gallery-arrows">
          <button type="button" aria-label="Previous photo" onClick={() => change(index - 1)}><ChevronLeft size={18} /></button>
          <button type="button" aria-label="Next photo" onClick={() => change(index + 1)}><ChevronRight size={18} /></button>
          <button type="button" aria-label={playing ? 'Pause photo slideshow' : 'Play photo slideshow'}
            onClick={() => {
              if (!playing) setResumeRequested(true)
              setPlaying(!playing)
            }}>{playing ? <Pause size={15} /> : <Play size={15} />}</button>
        </div>
      </div>
    </div>
  )
}
