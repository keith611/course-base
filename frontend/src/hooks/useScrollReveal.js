import { useEffect } from 'react'

export default function useScrollReveal(root) {
  useEffect(() => {
    const container = root.current
    if (!container || !('IntersectionObserver' in window)) return undefined
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined

    const sections = [...container.querySelectorAll(':scope > .section')]
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.dataset.reveal = 'visible'
          observer.unobserve(entry.target)
        }
      })
    }, { threshold: 0.06, rootMargin: '0px 0px 40px 0px' })

    sections.forEach((section) => {
      if (section.getBoundingClientRect().top > window.innerHeight) {
        section.dataset.reveal = 'pending'
        observer.observe(section)
      }
    })
    return () => {
      observer.disconnect()
      sections.forEach((section) => delete section.dataset.reveal)
    }
  }, [root])
}
