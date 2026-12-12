import type Lenis from 'lenis'

// The smooth-scroll instance App creates, shared so pages can scroll without fighting it.
let current: Lenis | null = null
export const setLenis = (l: Lenis | null) => { current = l }

/** Scroll the window to y px, through Lenis when it is running. */
export function scrollToY(y: number, immediate = false) {
  if (current) {
    // Lenis measures the page lazily; after a route change it can still hold the previous page's height
    current.resize()
    current.scrollTo(y, { immediate, force: true })
  }
  else window.scrollTo({ top: y, behavior: immediate ? 'auto' : 'smooth' })
}
