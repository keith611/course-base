import React, { useEffect, useState } from 'react'
import { Check, MessageCircle, RotateCcw } from 'lucide-react'
import studyDesk from '../assets/study-notes.jpg'
import library from '../assets/hero-optimized.jpg'

export default function StudyStory() {
  const [stage, setStage] = useState('problem')
  const [playing, setPlaying] = useState(true)
  const [run, setRun] = useState(0)

  useEffect(() => {
    if (!playing) return undefined
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setStage('solution')
      setPlaying(false)
      return undefined
    }
    const timer = window.setTimeout(() => {
      setStage('solution')
      setPlaying(false)
    }, 4200)
    return () => window.clearTimeout(timer)
  }, [playing, run])

  function show(next) {
    setPlaying(false)
    setStage(next)
  }

  function replay() {
    setStage('problem')
    setPlaying(true)
    setRun((current) => current + 1)
  }

  return (
    <div className="study-story" data-stage={stage}>
      <div className="story-window" data-stage={stage}>
        <img
          key={stage}
          className="story-photo"
          src={stage === 'problem' ? studyDesk : library}
          alt={stage === 'problem' ? 'A student sorting through printed study notes at a desk.' : 'A student working in a campus library.'}
        />
        <div className="story-photo-shade" aria-hidden="true" />
        <div className="story-window-bar">
          <span>Coursebase field note</span>
          <span className="story-window-mark">{stage === 'solution' ? <Check size={15} /> : '01'}</span>
        </div>
        <div className="story-photo-caption" aria-live="polite">
          <span>{stage === 'problem' ? 'Before' : 'After'}</span>
          <strong>{stage === 'problem' ? 'The search takes over.' : 'Your next step is in reach.'}</strong>
          {stage === 'problem' && <small><MessageCircle size={14} /> “Anyone have the past paper?”</small>}
        </div>
      </div>
      <div className="story-controls" aria-label="Explore the study story">
        <div className="story-stage-buttons">
          <button type="button" aria-pressed={stage === 'problem'} onClick={() => show('problem')}><span>01</span> The problem</button>
          <button type="button" aria-pressed={stage === 'solution'} onClick={() => show('solution')}><span>02</span> The solution</button>
        </div>
        <button className="story-replay" type="button" onClick={replay} aria-label="Replay study story" title="Replay study story"><RotateCcw size={17} /></button>
      </div>
      <p className="story-description" aria-live="polite">
        <span className="story-description-text" key={stage}>
          {stage === 'problem' ? 'Notes in folders, papers in chats, and no idea where to look.' : 'Find papers, notes and guides together in the Coursebase catalogue.'}
        </span>
      </p>
    </div>
  )
}
