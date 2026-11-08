import React from 'react'

const QUESTIONS = [
  {
    question: 'Do I need an account to buy a document?',
    answer: 'You can browse without an account, but you need to sign in before checkout. Create an account with your email to buy and receive access to your documents.',
  },
  {
    question: 'What payment methods are supported?',
    answer: 'Visa and Mastercard debit or credit cards.',
  },
  {
    question: 'Can I preview a document before buying?',
    answer: "Yes. Document pages show up to three automatically generated page previews so you can inspect the document before you buy.",
  },
  {
    question: 'What if I lose my download link?',
    answer: "Use 'Recover purchases' with your email and we'll send a fresh secure access link.",
  },
]

export default function FaqList() {
  return (
    <div className="faq-list">
      {QUESTIONS.map(({ question, answer }) => (
        <details className="faq-item" key={question}>
          <summary>{question}</summary>
          <p>{answer}</p>
        </details>
      ))}
    </div>
  )
}
