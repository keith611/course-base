import React from 'react'
import { Link } from 'react-router-dom'

const photos = [
  ['Students researching in a library', 'Kampus Production', 'https://www.pexels.com/photo/multiethnic-students-doing-research-together-in-library-5940844/'],
  ['Students studying together', 'Monstera Production', 'https://www.pexels.com/photo/black-diligent-students-doing-studies-together-6281833/'],
  ['Student writing notes', 'Polina Tankilevitch', 'https://www.pexels.com/photo/student-doing-her-homework-6929198/'],
]

export default function ImageCredits() {
  return (
    <div className="container section" style={{ maxWidth: 800 }}>
      <Link className="page-back" to="/">← Back to home</Link>
      <p className="section-kicker">About the imagery</p>
      <h1>Photo credits</h1>
      <p>Campus photographs are provided by the following creators on Pexels.</p>
      <ul>
        {photos.map(([title, creator, url]) => (
          <li key={url}><a href={url}>{title}</a> by {creator}</li>
        ))}
      </ul>
      <p>See the <a href="https://www.pexels.com/license/">Pexels license</a> for usage terms.</p>
    </div>
  )
}
