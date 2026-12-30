import React from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight, Home } from 'lucide-react'

export default function PageHeading({ label, title, children }) {
  return (
    <div className="store-page-heading">
      <nav className="store-breadcrumb" aria-label="Breadcrumb">
        <Link to="/"><Home size={14} /> Home</Link><ChevronRight size={14} aria-hidden="true" />
        <span aria-current="page">{label}</span>
      </nav>
      <p className="section-kicker">Coursebase</p>
      <h1>{title}</h1>
      {children && <p className="store-heading-description">{children}</p>}
    </div>
  )
}
