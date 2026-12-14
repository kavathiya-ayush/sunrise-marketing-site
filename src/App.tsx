import { lazy, Suspense, useEffect, useRef } from 'react'
import { lowEnd } from '@/lib/device'
import { Route, Routes, useLocation } from 'react-router-dom'
import { motion } from 'motion/react'
import Lenis from 'lenis'
import { Header } from '@/components/Header'
import { Footer } from '@/components/Footer'
import { SparkCursor } from '@/components/SparkCursor'
import Home from '@/pages/Home'
import NotFound from '@/pages/NotFound'
import { productBySlug } from '@/data/site'
import { useMedia } from '@/lib/hooks'
import { setLenis } from '@/lib/scroll'
import { useHead } from '@/lib/head'

// Home is the usual landing page, so it ships in the main bundle; every other page
// is its own chunk, fetched when first opened (and prefetched once the browser is idle).
const PAGES = {
  products: () => import('@/pages/Products'),
  product: () => import('@/pages/Product'),
  about: () => import('@/pages/About'),
  mdDesk: () => import('@/pages/MdDesk'),
  process: () => import('@/pages/Process').then((m) => ({ default: m.Process })),
  enquiry: () => import('@/pages/Enquiry'),
  contact: () => import('@/pages/Contact'),
}
const Products = lazy(PAGES.products)
const Product = lazy(PAGES.product)
const About = lazy(PAGES.about)
const MdDesk = lazy(PAGES.mdDesk)
const Process = lazy(PAGES.process)
const Enquiry = lazy(PAGES.enquiry)
const Contact = lazy(PAGES.contact)

/** Fetch the other pages in the background after the first one has settled, so later clicks are instant. */
function usePrefetchPages() {
  useEffect(() => {
    const run = () => Object.values(PAGES).forEach((load) => load().catch(() => {}))
    const save = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData
    if (save) return
    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(run, { timeout: 4000 })
      return () => window.cancelIdleCallback(id)
    }
    const id = setTimeout(run, 2500)
    return () => clearTimeout(id)
  }, [])
}

let lenis: Lenis | null = null

function useSmoothScroll(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return
    lenis = new Lenis({ autoRaf: true, lerp: 0.11, anchors: { offset: -90 } })
    setLenis(lenis)
    return () => { lenis?.destroy(); lenis = null; setLenis(null) }
  }, [enabled])
}

function useScrollOnRoute() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    let tries = 0, timer = 0
    const toHash = () => {
      const el = document.getElementById(hash.slice(1))
      if (el) {
        timer = window.setTimeout(() => {
          if (!lenis) return el.scrollIntoView()
          // Lenis still has the previous page's height and would stop the scroll at its old bottom
          lenis.resize()
          lenis.scrollTo(el, { offset: -90 })
        }, 60)
        return
      }
      // a lazily loaded page may not be on screen yet: look again for up to ~3 s
      if (++tries < 30) timer = window.setTimeout(toHash, 100)
    }
    if (lenis) lenis.scrollTo(0, { immediate: true, force: true })
    else window.scrollTo(0, 0)
    if (hash) toHash()
    return () => window.clearTimeout(timer)
  }, [pathname, hash])
}

/** Dark-topped pages get the light logo and nav. */
function isDark(path: string) {
  if (path === '/' || path === '/process' || path === '/about' || path === '/md-desk' || path === '/contact' || path === '/enquiry') return true
  const m = path.match(/^\/products\/(.+)$/)
  if (m) return true
  return path !== '/products'
}

export default function App() {
  const loc = useLocation()
  const reduced = useMedia('(prefers-reduced-motion: reduce)')
  const first = useRef(true)
  useSmoothScroll(!reduced && !lowEnd)   // native scrolling is smoother on weak devices
  useScrollOnRoute()
  useHead(loc.pathname)
  usePrefetchPages()
  useEffect(() => { first.current = false }, [])
  // unknown product slugs render the 404, which is dark
  const dark = isDark(loc.pathname) || (loc.pathname.startsWith('/products/') && !productBySlug(loc.pathname.split('/')[2]))

  return (
    <>
      <Header dark={dark} />
      {/* Outside the keyed <main>: React Router wraps navigations in transitions, so the old page
          stays up until the next page's chunk arrives instead of flashing this fallback. */}
      <Suspense fallback={<main id="main" className={dark ? 'route-wait is-dark' : 'route-wait'} aria-busy="true" />}>
      <motion.main
        id="main"
        key={loc.pathname}
        initial={first.current || reduced ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.35, delay: 0.25 }}
      >
        <Routes location={loc}>
          <Route path="/" element={<Home />} />
          <Route path="/products" element={<Products />} />
          <Route path="/products/:slug" element={<Product />} />
          <Route path="/about" element={<About />} />
          <Route path="/md-desk" element={<MdDesk />} />
          <Route path="/process" element={<Process />} />
          <Route path="/enquiry" element={<Enquiry />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </motion.main>
      </Suspense>
      <Footer />
      {!first.current && !reduced && (
        // a sheet of hot steel slides up off the screen between pages
        <motion.div
          key={`wipe-${loc.pathname}`}
          className="wipe"
          aria-hidden="true"
          initial={{ y: '0%' }}
          animate={{ y: '-105%' }}
          transition={{ duration: 0.75, ease: [0.76, 0, 0.24, 1] }}
        />
      )}
      <SparkCursor />
    </>
  )
}
