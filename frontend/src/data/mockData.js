// Development seed data. Marked clearly as demo data — replace by wiring
// src/services/api.js to the real backend once it's available.

export const countries = [
  { id: 'ke', name: 'Kenya' },
  { id: 'ug', name: 'Uganda' },
  { id: 'za', name: 'South Africa' },
  { id: 'uk', name: 'United Kingdom' },
  { id: 'us', name: 'United States' },
]

export const universities = [
  { id: 'uon', name: 'University of Nairobi', countryId: 'ke', slug: 'university-of-nairobi' },
  { id: 'ku', name: 'Kenyatta University', countryId: 'ke', slug: 'kenyatta-university' },
  { id: 'mak', name: 'Makerere University', countryId: 'ug', slug: 'makerere-university' },
  { id: 'uct', name: 'University of Cape Town', countryId: 'za', slug: 'university-of-cape-town' },
  { id: 'oxf', name: 'University of Oxford', countryId: 'uk', slug: 'university-of-oxford' },
  { id: 'harv', name: 'Harvard University', countryId: 'us', slug: 'harvard-university' },
]

export const categories = [
  { id: 'cs', name: 'Computer Science' },
  { id: 'it', name: 'Information Technology' },
  { id: 'med', name: 'Medicine' },
  { id: 'nur', name: 'Nursing' },
  { id: 'law', name: 'Law' },
  { id: 'bus', name: 'Business' },
  { id: 'eng', name: 'Engineering' },
  { id: 'econ', name: 'Economics' },
  { id: 'math', name: 'Mathematics' },
  { id: 'edu', name: 'Education' },
]

export const documentTypes = [
  'Past Paper', 'Lecture Notes', 'Assignment', 'Revision Guide',
  'Exam', 'CAT', 'Quiz', 'Study Guide', 'Research Material', 'Other',
]

const uniName = (id) => universities.find(u => u.id === id)?.name ?? id
const catName = (id) => categories.find(c => c.id === id)?.name ?? id

export const documents = []

export function withNames(doc) {
  return { ...doc, universityName: uniName(doc.universityId), categoryName: catName(doc.categoryId) }
}
