import React, { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, BookOpen, FileText, Layers3, Pause, Play } from 'lucide-react'
import { Link } from 'react-router-dom'
import './study-showcase.css'

const formats = [
  { label: 'Past papers', type: 'Past Paper', title: 'Introduction to Economics', code: 'ECO 101', icon: FileText, number: '01' },
  { label: 'Lecture notes', type: 'Lecture Notes', title: 'Data Structures', code: 'CSC 210', icon: Layers3, number: '02' },
  { label: 'Study guides', type: 'Study Guide', title: 'Calculus I', code: 'MAT 110', icon: BookOpen, number: '03' },
]

export default function StudyShowcase() {
  const [selected, setSelected] = useState(0)
  const [playing, setPlaying] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const [resumeRequested, setResumeRequested] = useState(false)
  const [inView, setInView] = useState(true)
  const artwork = useRef(null)
  const frame = useRef(0)
  const format = formats[selected]

  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  useEffect(() => {
    if (!artwork.current || !('IntersectionObserver' in window)) return undefined
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting))
    observer.observe(artwork.current)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const stopForReducedMotion = () => { if (preference.matches) setPlaying(false) }
    preference.addEventListener('change', stopForReducedMotion)
    return () => preference.removeEventListener('change', stopForReducedMotion)
  }, [])

  useEffect(() => {
    if (!playing || !inView || ((hovered || focused) && !resumeRequested)) return undefined
    const timer = window.setInterval(() => setSelected((index) => (index + 1) % formats.length), 6000)
    return () => window.clearInterval(timer)
  }, [playing, hovered, focused, resumeRequested, inView])

  function tilt(event) {
    if (event.pointerType !== 'mouse' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const element = artwork.current
    if (!element) return
    const bounds = element.getBoundingClientRect()
    const x = (event.clientX - bounds.left) / bounds.width - 0.5
    const y = (event.clientY - bounds.top) / bounds.height - 0.5
    cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(() => {
      element.style.setProperty('--tilt-x', `${-y * 12}deg`)
      element.style.setProperty('--tilt-y', `${x * 14}deg`)
    })
  }

  function resetTilt() {
    cancelAnimationFrame(frame.current)
    artwork.current?.style.setProperty('--tilt-x', '0deg')
    artwork.current?.style.setProperty('--tilt-y', '0deg')
  }

  return (
    <div
      className="study-showcase"
      data-in-view={inView}
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse') {
          setHovered(true)
          setResumeRequested(false)
        }
      }}
      onPointerLeave={() => { setHovered(false); resetTilt() }}
      onFocus={(event) => {
        setFocused(true)
        if (!event.target.closest('.showcase-playback')) setResumeRequested(false)
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setFocused(false)
          setResumeRequested(false)
        }
      }}
    >
      <div className="showcase-art" ref={artwork} onPointerMove={tilt} onPointerLeave={resetTilt}>
        <div className="showcase-orbit" aria-hidden="true" />
        <svg className="showcase-spark" viewBox="0 0 48 48" aria-hidden="true">
          <path d="M24 2c1 13 7 19 22 22-15 2-21 9-22 22C22 33 15 26 2 24 15 21 22 15 24 2Z" fill="currentColor" />
        </svg>
        <div className="showcase-sheet-back" aria-hidden="true" />
        <div className="showcase-sheet-mid" aria-hidden="true" />
        <div className="showcase-sheet">
          <div className="sheet-content" key={selected}>
          <div className="sheet-top"><span>COURSEBASE</span><span>STUDY FILE</span></div>
          <div className="sheet-rule" />
          <div className="sheet-type">{format.type}</div>
          <div className="sheet-title">{format.title}</div>
          <div className="sheet-code">{format.code} · UNIVERSITY RESOURCE</div>
          <div className={`sheet-figure figure-${selected}`} aria-hidden="true">
            {selected === 0 ? (
              <svg viewBox="0 0 180 66" preserveAspectRatio="none">
                <path d="M12 7v48h154" fill="none" stroke="currentColor" strokeWidth="1.5" />
                <path d="M16 47 48 36 78 39 112 20 161 9" pathLength="1" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M16 31 47 36 80 25 113 33 161 19" fill="none" stroke="#8A9FFF" strokeWidth="2" strokeDasharray="4 4" />
              </svg>
            ) : selected === 1 ? (
              <div className="figure-notes"><i /><i /><i /><i /></div>
            ) : (
              <div className="figure-steps"><span>01</span><i /><span>02</span><i /><span>03</span></div>
            )}
          </div>
          <div className="sheet-lines" aria-hidden="true"><i /><i /><i /></div>
          </div>
        </div>
        <div className="showcase-sticker" aria-hidden="true"><span>STUDY</span><strong>#{format.number}</strong></div>
      </div>
      <div className="showcase-controls">
        <span className="showcase-caption">Example formats</span>
        <div className="showcase-options" aria-label="Example study formats">
          {formats.map(({ label, icon: Icon }, index) => (
            <button key={label} type="button" aria-pressed={selected === index} onClick={() => { setSelected(index); setPlaying(false) }}>
              <Icon size={15} aria-hidden="true" /> {label}
            </button>
          ))}
        </div>
        <Link className="showcase-link" to={`/browse?documentType=${encodeURIComponent(format.type)}`}>
          Browse {format.label.toLowerCase()} <ArrowUpRight size={15} aria-hidden="true" />
        </Link>
        <button
          className="showcase-playback"
          type="button"
          onClick={() => {
            setResumeRequested(!playing)
            setPlaying(!playing)
          }}
          aria-label={playing ? 'Pause automatic preview' : 'Play automatic preview'}
          title={playing ? 'Pause automatic preview' : 'Play automatic preview'}
        >
          {playing ? <Pause size={13} /> : <Play size={13} />}
        </button>
      </div>
    </div>
  )
}
