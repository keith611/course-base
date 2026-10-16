import React from 'react'
import FaqList from '../components/FaqList.jsx'

export default function FaqPage() {
  return (
    <div className="container section">
      <div className="faq-page">
        <div className="section-head">
          <div>
            <h1>Frequently asked questions</h1>
            <p>Quick answers about browsing, purchases, and document access.</p>
          </div>
        </div>
        <FaqList />
      </div>
    </div>
  )
}