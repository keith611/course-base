import React, { useEffect, useState } from 'react'
import { BookOpen, Check, FileText, MessageCircle, RotateCcw, Sparkles } from 'lucide-react'

const papers = [
  { title: 'Past paper', detail: 'Exam practice', icon: FileText },
  { title: 'Lecture notes', detail: 'Class notes', icon: BookOpen },
  { title: 'Study guide', detail: 'Revision', icon: FileText },
]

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
      <div className="story-window" aria-hidden="true">
        <div className="story-window-bar">
          <span className="story-window-dots"><i /><i /><i /></span>
          <strong>{stage === 'problem' ? 'Study desk' : 'Coursebase library'}</strong>
          <span className="story-window-mark">{stage === 'solution' ? <Check size={15} /> : '···'}</span>
        </div>
        <div className="story-canvas">
          <div className="story-canvas-label">{stage === 'problem' ? 'Files everywhere' : 'Your resource library'}</div>
          {papers.map(({ title, detail, icon: Icon }, index) => (
            <div className={'story-paper story-paper-' + index} key={title}>
              <span className="story-paper-icon"><Icon size={20} /></span>
              <span className="story-paper-copy"><strong>{title}</strong><small>{detail}</small></span>
              <span className="story-paper-lines"><i /><i /><i /></span>
            </div>
          ))}
          <div className="story-message"><MessageCircle size={17} /><span>Anyone have the past paper?</span></div>
          <div className="story-success"><Sparkles size={17} /><span>Resources organized</span></div>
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
