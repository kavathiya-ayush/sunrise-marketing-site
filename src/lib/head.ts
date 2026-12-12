import { useEffect } from 'react'
import { metaFor, structuredData, SITE_URL } from '@/data/seo'

const set = (selector: string, make: () => HTMLElement, attr: string, value: string | null) => {
  let el = document.head.querySelector<HTMLElement>(selector)
  if (value === null) { el?.remove(); return }
  if (!el) { el = make(); document.head.appendChild(el) }
  el.setAttribute(attr, value)
}
const meta = (key: 'name' | 'property', id: string, value: string | null) =>
  set(`meta[${key}="${id}"]`, () => { const m = document.createElement('meta'); m.setAttribute(key, id); return m }, 'content', value)

/**
 * Keeps <head> in step with the page: title, description, canonical, preview tags and structured data,
 * all from src/data/seo.ts. The built HTML already carries the same tags for each route (vite.config.ts);
 * this keeps them right after moving around in the browser.
 */
export function useHead(pathname: string) {
  useEffect(() => {
    const m = metaFor(pathname)
    const url = SITE_URL + (m.path === '/' ? '/' : m.path)
    const image = SITE_URL + m.image
    document.title = m.title
    meta('name', 'description', m.description)
    meta('name', 'robots', m.noindex ? 'noindex' : null)
    set('link[rel="canonical"]', () => { const l = document.createElement('link'); l.rel = 'canonical'; return l }, 'href', m.noindex ? null : url)
    meta('property', 'og:title', m.title)
    meta('property', 'og:description', m.description)
    meta('property', 'og:url', m.noindex ? null : url)
    meta('property', 'og:image', image)
    meta('property', 'og:image:alt', m.imageAlt)
    set('script[type="application/ld+json"]', () => { const s = document.createElement('script'); s.type = 'application/ld+json'; return s }, 'data-path', m.noindex ? null : m.path)
    const ld = document.head.querySelector('script[type="application/ld+json"]')
    if (ld) ld.textContent = JSON.stringify(structuredData(m))
  }, [pathname])
}
