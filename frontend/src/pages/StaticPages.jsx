import React, { useState } from 'react'
import { useToast } from '../components/Toast.jsx'
import PageHeading from '../components/PageHeading.jsx'

function StaticPage({ title, children }) {
  return (
    <div className="container section" style={{ maxWidth: 720 }}>
      <PageHeading label={title} title={title} />
      {children}
    </div>
  )
}

export function About() {
  return (
    <StaticPage title="About Coursebase">
      <p>
        Coursebase is a digital academic marketplace where students discover and purchase university past papers,
        lecture notes, revision guides and other study materials. All materials are uploaded, reviewed and
        published by the Coursebase team — there is no student marketplace or seller program.
      </p>
      <p>
        Our aim is simple: help students quickly find the right academic resource for their course and get secure
        access to it in minutes.
      </p>
    </StaticPage>
  )
}

export function Contact() {
  const [sent, setSent] = useState(false)
  const { showToast } = useToast()
  const handleSubmit = (e) => {
    e.preventDefault()
    setSent(true)
    showToast('Message queued — wired to the support inbox once the backend is connected.', 'success')
  }
  return (
    <StaticPage title="Contact us">
      <p>Have a question about an order, a document, or something else? Send us a message.</p>
      {sent ? (
        <p>Thanks — we'll get back to you by email shortly.</p>
      ) : (
        <form onSubmit={handleSubmit} style={{ maxWidth: 480 }}>
          <div className="form-field"><label htmlFor="c-name">Name</label><input id="c-name" required /></div>
          <div className="form-field"><label htmlFor="c-email">Email</label><input id="c-email" type="email" required /></div>
          <div className="form-field">
            <label htmlFor="c-message">Message</label>
            <textarea id="c-message" rows={5} required style={{ width: '100%', padding: 11, borderRadius: 6, border: '1px solid var(--paper-line)', fontFamily: 'var(--font-ui)' }} />
          </div>
          <button className="btn btn-primary">Send message</button>
        </form>
      )}
    </StaticPage>
  )
}

export function Terms() {
  return (
    <StaticPage title="Terms of service">
      <p>By purchasing a document from Coursebase, you agree to use it for personal study and revision purposes.
      Redistribution or resale of purchased materials is not permitted.</p>
      <p>Coursebase is the sole seller on this platform; documents are sourced, reviewed and published by the
      Coursebase team. We only publish materials we hold the right to distribute.</p>
    </StaticPage>
  )
}

export function Privacy() {
  return (
    <StaticPage title="Privacy policy">
      <p>We collect the email address you provide at checkout to deliver your purchase, send receipts, and allow
      purchase recovery. We do not sell your personal data.</p>
      <p>Payment details are processed directly by our card processor —
      Coursebase does not store your card or mobile money credentials.</p>
    </StaticPage>
  )
}

export function RefundPolicy() {
  return (
    <StaticPage title="Refund policy">
      <p>Because documents are delivered digitally and instantly, refunds are considered on a case-by-case basis —
      for example, if a document was materially mislabeled or a payment was charged without access being granted.</p>
      <p>To request a refund, contact support with your order reference within 7 days of purchase.</p>
    </StaticPage>
  )
}

export function CopyrightReport() {
  const [sent, setSent] = useState(false)
  return (
    <StaticPage title="Report a copyright concern">
      <p>If you believe a document published on Coursebase infringes your copyright, let us know and we'll
      investigate promptly, including removing the material while we review it if warranted.</p>
      {sent ? <p>Thanks — your report has been received.</p> : (
        <form onSubmit={(e) => { e.preventDefault(); setSent(true) }} style={{ maxWidth: 480 }}>
          <div className="form-field"><label htmlFor="r-doc">Document title or URL</label><input id="r-doc" required /></div>
          <div className="form-field"><label htmlFor="r-email">Your email</label><input id="r-email" type="email" required /></div>
          <div className="form-field">
            <label htmlFor="r-details">Details</label>
            <textarea id="r-details" rows={5} required style={{ width: '100%', padding: 11, borderRadius: 6, border: '1px solid var(--paper-line)', fontFamily: 'var(--font-ui)' }} />
          </div>
          <button className="btn btn-primary">Submit report</button>
        </form>
      )}
    </StaticPage>
  )
}
