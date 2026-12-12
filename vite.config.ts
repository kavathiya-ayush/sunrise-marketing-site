import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, URL } from 'node:url'
import { headTags, NOT_FOUND_META, PAGE_META, SITE_URL } from './src/data/seo.ts'

/** Preload the Latin Archivo file in the built HTML, so headline text doesn't wait for the CSS to discover it. */
function preloadFont(match: RegExp): Plugin {
  return {
    name: 'preload-font',
    apply: 'build',
    transformIndexHtml(_html, ctx) {
      const file = Object.keys(ctx.bundle ?? {}).find((f) => match.test(f))
      if (!file) return
      return [{ tag: 'link', attrs: { rel: 'preload', href: `/${file}`, as: 'font', type: 'font/woff2', crossorigin: '' }, injectTo: 'head' }]
    },
  }
}

/**
 * Search and sharing, after the build (data in src/data/seo.ts):
 *  - one HTML file per route with that page's title, description, canonical, preview tags and structured data,
 *    because WhatsApp, LinkedIn and Facebook read only the HTML, never the JavaScript
 *  - 404.html for any other address (served with a real 404 status, marked noindex)
 *  - _redirects (Netlify) pointing each route at its file, sitemap.xml and robots.txt
 * Set SITE_URL when building to use another address than the one in seo.ts.
 */
function seoPages(): Plugin {
  let out = ''
  const base = (process.env.SITE_URL || SITE_URL).replace(/\/+$/, '')
  return {
    name: 'seo-pages',
    apply: 'build',
    configResolved(c) { out = resolve(c.root, c.build.outDir) },
    closeBundle() {
      const write = (file: string, text: string) => { const p = resolve(out, file); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, text) }
      const shell = readFileSync(resolve(out, 'index.html'), 'utf8')
      const slot = /<!--seo-->[\s\S]*?<!--\/seo-->/
      if (!slot.test(shell)) throw new Error('seo-pages: index.html has no <!--seo--> ... <!--/seo--> block')
      const page = (m: (typeof PAGE_META)[number]) => shell.replace(slot, headTags(m, base))

      rmSync(resolve(out, '_pages'), { recursive: true, force: true })
      const rules: string[] = []
      for (const m of PAGE_META) {
        if (m.path === '/') { write('index.html', page(m)); continue }
        const file = `_pages${m.path}.html`
        write(file, page(m))
        rules.push(`${m.path}  /${file}  200!`)
      }
      write('404.html', page(NOT_FOUND_META))
      write('_redirects', `# Written by vite.config.ts (seo-pages). Each route gets its own HTML; anything else is a real 404.\n${rules.join('\n')}\n/*  /404.html  404\n`)

      const today = new Date().toISOString().slice(0, 10)
      write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${PAGE_META.map((m) => `  <url><loc>${base}${m.path}</loc><lastmod>${today}</lastmod></url>`).join('\n')}\n</urlset>\n`)
      write('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${base}/sitemap.xml\n`)
    },
  }
}

export default defineConfig({
  plugins: [react(), preloadFont(/archivo-latin-wdth-normal-[\w-]+\.woff2$/), seoPages()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
})
