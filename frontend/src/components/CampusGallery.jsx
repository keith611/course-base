import React, { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react'
import group from '../assets/study-group.jpg'
import together from '../assets/study-together.jpg'
import notes from '../assets/study-notes.jpg'

const moments = [
  { image: group, alt: 'Students discussing their work in a library', title: 'Study together', position: 'center 70%' },
  { image: together, alt: 'Students working on a laptop and reading a book', title: 'Find your focus', position: 'center' },
  { image: notes, alt: 'A student writing notes beside an open book', title: 'Make revision time count', position: 'center 42%' },
]

export default function CampusGallery() {
  const [index, setIndex] = useState(0)
  const [playing, setPlaying] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [engaged, setEngaged] = useState(false)
  const moment = moments[index]
  useEffect(() => {
    if (!playing || engaged) return undefined
    const timer = window.setInterval(() => setIndex((current) => (current + 1) % moments.length), 7000)
    return () => window.clearInterval(timer)
  }, [playing, engaged])

  function change(next) {
    setIndex((next + moments.length) % moments.length)
    setPlaying(false)
  }

  return (
    <div className="campus-gallery"
      onPointerEnter={(event) => { if (event.pointerType === 'mouse') setEngaged(true) }}
      onPointerLeave={() => setEngaged(false)}
      onFocus={() => setEngaged(true)}
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setEngaged(false) }}>
      <div className="gallery-frame">
        <img key={moment.image} className="gallery-photo" src={moment.image} alt={moment.alt}
          style={{ objectPosition: moment.position }} fetchPriority={index === 0 ? 'high' : 'auto'} />
        <div className="gallery-caption">
          <span>Campus moments</span>
          <strong>{moment.title}</strong>
        </div>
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
            onClick={() => setPlaying(!playing)}>{playing ? <Pause size={15} /> : <Play size={15} />}</button>
        </div>
      </div>
    </div>
  )
}
