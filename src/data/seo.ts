// Search and sharing: one title, description and preview image per page.
// Read in the browser (lib/head.ts keeps <head> in step as you move around) and at build time
// (vite.config.ts writes a page of HTML per route, the sitemap, robots.txt and the Netlify redirects),
// so a link shared on WhatsApp or LinkedIn shows the right page even though those apps don't run JavaScript.
// No imports from outside src/data: vite.config.ts loads this file in Node.

import { CONTACT, PRODUCTS } from './site.ts'

/** The live address. Change it here (or set SITE_URL when building) if the site moves. */
export const SITE_URL = 'https://sunrisesteel.co'
export const SITE_NAME = 'Sunrise Multi Steel'

export interface PageMeta {
  path: string
  title: string
  description: string
  /** preview image under /og/, 1200 x 630 (made by scripts/make-og.py) */
  image: string
  imageAlt: string
  /** breadcrumb trail for search results, home first; omit on the home page */
  crumbs?: [string, string][]
  noindex?: boolean
}

const og = (name: string) => `/og/${name}.jpg`
const home: [string, string] = ['Home', '/']

export const PAGE_META: PageMeta[] = [
  {
    path: '/',
    title: 'Sunrise Multi Steel | Billets, bars and structural steel from Gujarat',
    description: 'We melt, cast and roll billets, round, square and hex bars, angles, channels and I beams in MS and EN8D at our own plant near Wankaner, Gujarat.',
    image: og('home'), imageAlt: 'Sunrise Multi Steel: from melt to mill, under one roof',
  },
  {
    path: '/about',
    title: 'About us | Sunrise Multi Steel',
    description: 'One site near Wankaner melts, casts and rolls our steel, with chemistry checked in our own lab before the melt and again before dispatch.',
    image: og('about'), imageAlt: 'Sunrise Multi Steel: we melt it, we cast it, we roll it',
    crumbs: [home, ['About', '/about']],
  },
  {
    path: '/md-desk',
    title: "From the MD's desk | Sunrise Multi Steel",
    description: 'Sanjay V. Pan, Managing Director, on how Sunrise Multi Steel runs its plant and what buyers can expect from every heat.',
    image: og('md-desk'), imageAlt: "From the MD's desk at Sunrise Multi Steel",
    crumbs: [home, ['About', '/about'], ["MD's desk", '/md-desk']],
  },
  {
    path: '/products',
    title: 'Products: billets, bars and sections | Sunrise Multi Steel',
    description: 'Seven products from one plant: billets, round, square and hexagonal bars, angles, channels and I beams. Sizes, grades and uses for each.',
    image: og('products'), imageAlt: 'Seven steel products from Sunrise Multi Steel',
    crumbs: [home, ['Products', '/products']],
  },
  ...PRODUCTS.map((p): PageMeta => ({
    path: `/products/${p.slug}`,
    title: `${p.name}, ${p.range} | Sunrise Multi Steel`,
    description: `${p.short} ${p.range}, ${p.grades} grade${p.grades.includes(',') ? 's' : ''}. Made at our plant near Wankaner, Gujarat. Ask for a price.`,
    image: og(p.slug), imageAlt: `${p.name}, ${p.range}`,
    crumbs: [home, ['Products', '/products'], [p.name, `/products/${p.slug}`]],
  })),
  {
    path: '/process',
    title: 'Our process: from melt to mill | Sunrise Multi Steel',
    description: 'Follow one heat of steel through our plant: test furnace, melting, ladle treatment, billet casting, hot rolling, lab testing and dispatch.',
    image: og('process'), imageAlt: 'Molten steel being poured at the melting stage',
    crumbs: [home, ['Process', '/process']],
  },
  {
    path: '/enquiry',
    title: 'Request a quote | Sunrise Multi Steel',
    description: 'Pick the product, give the size and tonnage, and our sales team in Rajkot replies with availability and a price.',
    image: og('enquiry'), imageAlt: 'Request a quote from Sunrise Multi Steel',
    crumbs: [home, ['Request a quote', '/enquiry']],
  },
  {
    path: '/contact',
    title: 'Contact | Sunrise Multi Steel',
    description: `Call ${CONTACT.phone}, WhatsApp or email our Rajkot office. Plant at Garida, Wankaner, Gujarat.`,
    image: og('contact'), imageAlt: 'Talk straight to the mill: contact Sunrise Multi Steel',
    crumbs: [home, ['Contact', '/contact']],
  },
]

export const NOT_FOUND_META: PageMeta = {
  path: '/404',
  title: 'Page not found | Sunrise Multi Steel',
  description: 'This page has moved or never existed. Pick a product or head back to the home page.',
  image: og('home'), imageAlt: 'Sunrise Multi Steel',
  noindex: true,
}

/** The meta for a path ("/about", "/products/billets/"), or the not-found meta. */
export function metaFor(path: string): PageMeta {
  const clean = path.length > 1 ? path.replace(/\/+$/, '') : path
  return PAGE_META.find((m) => m.path === clean) ?? NOT_FOUND_META
}

const abs = (base: string, path: string) => base.replace(/\/+$/, '') + path

/** Structured data for search engines: the company on every page, plus the breadcrumb trail. */
export function structuredData(m: PageMeta, base = SITE_URL) {
  const org = {
    '@type': 'Organization',
    '@id': abs(base, '/#org'),
    name: SITE_NAME,
    legalName: 'Sunrise Multi Steel Pvt. Ltd.',
    url: abs(base, '/'),
    logo: abs(base, '/logo-sunrise.png'),
    email: CONTACT.email,
    telephone: CONTACT.phone.replace(/\s/g, ''),
    address: {
      '@type': 'PostalAddress',
      streetAddress: '4th Floor, PAN Empire, Nana Mava Road, opp. Silver Heights Road, Karan Park',
      addressLocality: 'Rajkot', addressRegion: 'Gujarat', postalCode: '360001', addressCountry: 'IN',
    },
    location: {
      '@type': 'Place',
      name: 'Sunrise Multi Steel plant',
      address: {
        '@type': 'PostalAddress',
        streetAddress: 'Survey No. 68/2P1, 68/2P2, 68/2P3 & 70 P1, Village Garida',
        addressLocality: 'Wankaner', addressRegion: 'Gujarat', postalCode: '363621', addressCountry: 'IN',
      },
      geo: { '@type': 'GeoCoordinates', latitude: CONTACT.factoryGeo.lat, longitude: CONTACT.factoryGeo.lng },
      hasMap: CONTACT.factoryMap,
    },
    contactPoint: { '@type': 'ContactPoint', contactType: 'sales', telephone: CONTACT.phone.replace(/\s/g, ''), email: CONTACT.email, areaServed: 'IN' },
  }
  const graph: object[] = [org]
  if (m.path === '/') graph.push({ '@type': 'WebSite', '@id': abs(base, '/#site'), name: SITE_NAME, url: abs(base, '/'), publisher: { '@id': abs(base, '/#org') }, inLanguage: 'en-IN' })
  if (m.crumbs) {
    graph.push({
      '@type': 'BreadcrumbList',
      itemListElement: m.crumbs.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: abs(base, path) })),
    })
  }
  return { '@context': 'https://schema.org', '@graph': graph }
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** The <head> tags for a page, as HTML. Used at build time; the browser keeps the same tags current. */
export function headTags(m: PageMeta, base = SITE_URL) {
  const url = abs(base, m.path)
  const lines = [
    `<title>${esc(m.title)}</title>`,
    `<meta name="description" content="${esc(m.description)}" />`,
    m.noindex ? `<meta name="robots" content="noindex" />` : `<link rel="canonical" href="${url}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${SITE_NAME}" />`,
    `<meta property="og:locale" content="en_IN" />`,
    `<meta property="og:title" content="${esc(m.title)}" />`,
    `<meta property="og:description" content="${esc(m.description)}" />`,
    m.noindex ? '' : `<meta property="og:url" content="${url}" />`,
    `<meta property="og:image" content="${abs(base, m.image)}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="${esc(m.imageAlt)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    m.noindex ? '' : `<script type="application/ld+json">${JSON.stringify(structuredData(m, base)).replace(/</g, '\\u003c')}</script>`,
  ]
  return lines.filter(Boolean).join('\n    ')
}

/** Pages of the old sunrisesteel.co site (indexed by Google) and where each now lives: sent as permanent 301 redirects. */
export const OLD_URLS: Record<string, string> = {
  '/index.html': '/', '/index.php': '/', '/templates/*': '/',
  '/overview.html': '/about', '/awards-and-recognition.html': '/about',
  '/md-desk.html': '/md-desk', '/our-process.html': '/process',
  '/products.html': '/products', '/steel-bars.html': '/products', '/oil-gas.html': '/products',
  '/billets.html': '/products/billets', '/round-bars.html': '/products/round-bars',
  '/square-bars.html': '/products/square-bars', '/hexagonal-bars.html': '/products/hexagonal-bars',
  '/hexagonal.html': '/products/hexagonal-bars', '/angles.html': '/products/angles',
  '/channels.html': '/products/channels', '/i-beams.html': '/products/i-beams',
  '/contact-us.html': '/contact', '/inquiry.html': '/enquiry',
}
