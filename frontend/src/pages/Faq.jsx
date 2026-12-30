import React from 'react'
import FaqList from '../components/FaqList.jsx'
import PageHeading from '../components/PageHeading.jsx'
import { Link } from 'react-router-dom'

export default function FaqPage() {
  return (
    <div className="container section faq-page-wrap">
      <div className="faq-page">
        <PageHeading label="Help" title="Questions before you buy?">Quick answers about browsing, purchases and document access.</PageHeading>
        <div className="faq-detail-layout"><FaqList />
          <aside className="faq-help-card"><h2>Need a hand?</h2><p>Tell us what you’re looking for and we’ll help you find the right page.</p>
            <Link className="btn btn-primary" to="/contact">Contact Coursebase</Link></aside>
        </div>
      </div>
    </div>
  )
}
