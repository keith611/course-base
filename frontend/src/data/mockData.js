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

export const documents = [
  {
    id: 'd1', uuid: 'doc-uuid-1', title: 'Database Systems Past Paper',
    universityId: 'uon', categoryId: 'cs', documentType: 'Past Paper',
    course: 'Database Systems', courseCode: 'CSC 301', year: 2025, semester: 'Semester 1',
    price: 2.0, currency: 'USD', purchaseCount: 214, status: 'Published',
    description: 'Full end-of-semester past paper covering relational design, normalization, SQL and transaction management, as examined in Semester 1, 2025.',
  },
  {
    id: 'd2', uuid: 'doc-uuid-2', title: 'Data Structures & Algorithms Lecture Notes',
    universityId: 'ku', categoryId: 'cs', documentType: 'Lecture Notes',
    course: 'Data Structures', courseCode: 'CS 214', year: 2024, semester: 'Semester 2',
    price: 3.5, currency: 'USD', purchaseCount: 341, status: 'Published',
    description: 'Complete lecture set covering arrays, trees, graphs, hashing and complexity analysis, with worked examples.',
  },
  {
    id: 'd3', uuid: 'doc-uuid-3', title: 'Contract Law Revision Guide',
    universityId: 'mak', categoryId: 'law', documentType: 'Revision Guide',
    course: 'Contract Law', courseCode: 'LAW 205', year: 2025, semester: 'Semester 1',
    price: 4.0, currency: 'USD', purchaseCount: 128, status: 'Published',
    description: 'Condensed revision guide covering offer, acceptance, consideration and remedies with case summaries.',
  },
  {
    id: 'd4', uuid: 'doc-uuid-4', title: 'Human Anatomy CAT 1',
    universityId: 'uct', categoryId: 'med', documentType: 'CAT',
    course: 'Human Anatomy', courseCode: 'MED 110', year: 2024, semester: 'Semester 1',
    price: 2.5, currency: 'USD', purchaseCount: 96, status: 'Published',
    description: 'CAT 1 covering the musculoskeletal and cardiovascular systems.',
  },
  {
    id: 'd5', uuid: 'doc-uuid-5', title: 'Macroeconomics Study Guide',
    universityId: 'oxf', categoryId: 'econ', documentType: 'Study Guide',
    course: 'Macroeconomics', courseCode: 'ECON 201', year: 2025, semester: 'Michaelmas',
    price: 5.0, currency: 'USD', purchaseCount: 402, status: 'Published',
    description: 'Comprehensive study guide covering IS-LM, aggregate demand and monetary policy.',
  },
  {
    id: 'd6', uuid: 'doc-uuid-6', title: 'Organic Chemistry Exam 2023',
    universityId: 'harv', categoryId: 'med', documentType: 'Exam',
    course: 'Organic Chemistry', courseCode: 'CHEM 30A', year: 2023, semester: 'Fall',
    price: 3.0, currency: 'USD', purchaseCount: 187, status: 'Published',
    description: 'Full final exam with all questions, covering reaction mechanisms and stereochemistry.',
  },
  {
    id: 'd7', uuid: 'doc-uuid-7', title: 'Financial Accounting Assignment Set',
    universityId: 'uon', categoryId: 'bus', documentType: 'Assignment',
    course: 'Financial Accounting', courseCode: 'BUS 150', year: 2025, semester: 'Semester 2',
    price: 2.0, currency: 'USD', purchaseCount: 73, status: 'Published',
    description: 'Full assignment set with journal entries, ledgers and trial balance exercises.',
  },
  {
    id: 'd8', uuid: 'doc-uuid-8', title: 'Calculus II Quiz Bank',
    universityId: 'ku', categoryId: 'math', documentType: 'Quiz',
    course: 'Calculus II', courseCode: 'MATH 202', year: 2024, semester: 'Semester 1',
    price: 1.5, currency: 'USD', purchaseCount: 251, status: 'Published',
    description: 'Ten quizzes covering integration techniques, series and multivariable limits.',
  },
]

export function withNames(doc) {
  return { ...doc, universityName: uniName(doc.universityId), categoryName: catName(doc.categoryId) }
}
