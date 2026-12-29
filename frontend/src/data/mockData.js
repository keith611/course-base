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

// Fictional examples for local UI development. Production uses the API.
export const documents = [
  {
    id: 'demo-data-structures', title: 'Data Structures & Algorithms',
    universityId: 'uon', categoryId: 'cs', course: 'Data Structures',
    courseCode: 'CSC 210', documentType: 'Past Paper', year: 2024,
    price: 3.5, currency: 'USD', purchaseCount: 84, status: 'Published',
    description: 'A practice paper covering trees, graphs, sorting and complexity.',
    keywords: ['algorithms', 'data structures'],
  },
  {
    id: 'demo-contract-law', title: 'Introduction to Contract Law',
    universityId: 'ku', categoryId: 'law', course: 'Contract Law',
    courseCode: 'LAW 102', documentType: 'Lecture Notes', year: 2023,
    price: 2.75, currency: 'USD', purchaseCount: 67, status: 'Published',
    description: 'Study notes on offer, acceptance and the formation of contracts.',
    keywords: ['law', 'contracts'],
  },
  {
    id: 'demo-human-anatomy', title: 'Human Anatomy Revision Guide',
    universityId: 'mak', categoryId: 'med', course: 'Human Anatomy',
    courseCode: 'MED 201', documentType: 'Revision Guide', year: 2024,
    price: 4.25, currency: 'USD', purchaseCount: 59, status: 'Published',
    description: 'A revision guide to the major anatomical systems.',
    keywords: ['anatomy', 'medicine'],
  },
  {
    id: 'demo-microeconomics', title: 'Microeconomics Practice Paper',
    universityId: 'uct', categoryId: 'econ', course: 'Microeconomics',
    courseCode: 'ECO 101', documentType: 'Past Paper', year: 2024,
    price: 3, currency: 'USD', purchaseCount: 48, status: 'Published',
    description: 'Practice questions on markets, elasticity and consumer choice.',
    keywords: ['economics', 'markets'],
  },
  {
    id: 'demo-calculus', title: 'Calculus I Study Guide',
    universityId: 'uon', categoryId: 'math', course: 'Calculus',
    courseCode: 'MAT 110', documentType: 'Study Guide', year: 2025,
    price: 2.5, currency: 'USD', purchaseCount: 32, status: 'Published',
    description: 'Study notes on limits, derivatives and integration.',
    keywords: ['calculus', 'mathematics'],
  },
  {
    id: 'demo-operations', title: 'Operations Management Notes',
    universityId: 'harv', categoryId: 'bus', course: 'Operations Management',
    courseCode: 'BUS 204', documentType: 'Lecture Notes', year: 2025,
    price: 3.25, currency: 'USD', purchaseCount: 24, status: 'Published',
    description: 'An introduction to process design and inventory planning.',
    keywords: ['business', 'operations'],
  },
]

export function withNames(doc) {
  return { ...doc, universityName: uniName(doc.universityId), categoryName: catName(doc.categoryId) }
}
