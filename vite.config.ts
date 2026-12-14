import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, URL } from 'node:url'
import { headTags, NOT_FOUND_META, PAGE_META, OLD_URLS, SITE_URL } from './src/data/seo.ts'

/** Content security policy: the site loads nothing from other servers, so only its own files may run or load. */
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; worker-src 'self' blob:; frame-ancestors 'self'; base-uri 'self'; object-src 'none'; upgrade-insecure-requests"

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
 *  - 301s from the old site's .html addresses (OLD_URLS) so Google moves their ranking to the new pages
 *  - .htaccess doing the same on Apache hosting, plus HTTPS, security headers, caching and compression
 * Set SITE_URL when building to use another address than the one in seo.ts.
 */
/** Apache version of _redirects and _headers, for hosting on the current cPanel/Apache server instead of Netlify. */
function htaccess(base: string) {
  const host = new URL(base).hostname.replace(/\./g, '\\.')
  const esc = (p: string) => p.replace(/^\//, '').replace(/\./g, '\\.').replace(/\*$/, '.*')
  const moved = Object.entries(OLD_URLS).map(([from, to]) => `RewriteCond %{ENV:REDIRECT_STATUS} ^$\nRewriteRule ^${esc(from)}$ ${to} [R=301,L,NC]`)
  const routes = PAGE_META.filter((m) => m.path !== '/').map((m) => `RewriteRule ^${esc(m.path)}/?$ /_pages${m.path}.html [L]`)
  return `# Written by vite.config.ts (seo-pages) for Apache hosting. On Netlify, _redirects and _headers do this instead.
Options -Indexes -MultiViews
DirectoryIndex index.html
ErrorDocument 404 /404.html

<IfModule mod_rewrite.c>
RewriteEngine On
# Always HTTPS, always ${base.replace('https://', '')} (no www).
# Needs an SSL certificate on the domain first (cPanel > SSL/TLS Status > Run AutoSSL).
# If the site will not open after upload, the certificate is missing: put # in front of the next 3 lines.
RewriteCond %{HTTPS} !=on [OR]
RewriteCond %{HTTP_HOST} !^${host}$ [NC]
RewriteRule ^(.*)$ ${base}/$1 [R=301,L]

# Old site addresses, moved for good (only for the visitor's own request: Apache maps / to index.html internally)
${moved.join('\n')}

# Each route has its own HTML file
${routes.join('\n')}
</IfModule>

<IfModule mod_headers.c>
Header always set Strict-Transport-Security "max-age=31536000; includeSubDomains"
Header always set X-Content-Type-Options "nosniff"
Header always set X-Frame-Options "SAMEORIGIN"
Header always set Referrer-Policy "strict-origin-when-cross-origin"
Header always set Permissions-Policy "camera=(), microphone=(), geolocation=(), payment=()"
Header always set Content-Security-Policy "${CSP}"
Header unset X-Powered-By
# Pages: always check for a new version. Built JS/CSS/fonts have a hash in their names: keep for a year.
# Images and 3D data: a week. (By file type, which works on Apache 2.2 as well as 2.4.)
<FilesMatch "\\.(html|txt|xml)$">
Header set Cache-Control "no-cache"
</FilesMatch>
<FilesMatch "\\.(js|css|woff2)$">
Header set Cache-Control "public, max-age=31536000, immutable"
</FilesMatch>
<FilesMatch "\\.(webp|png|jpe?g|svg|ico|bin|ktx2|json)$">
Header set Cache-Control "public, max-age=604800"
</FilesMatch>
</IfModule>

<IfModule mod_deflate.c>
AddOutputFilterByType DEFLATE text/html text/css text/plain text/xml application/javascript application/json application/xml image/svg+xml
</IfModule>
AddType image/webp .webp
AddType font/woff2 .woff2
`
}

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
      const moved = Object.entries(OLD_URLS).map(([from, to]) => `${from}  ${to}  301!`)
      write('_redirects', `# Written by vite.config.ts (seo-pages).\n# Old site addresses, moved for good:\n${moved.join('\n')}\n# Each route gets its own HTML; anything else is a real 404.\n${rules.join('\n')}\n/*  /404.html  404\n`)
      write('.htaccess', htaccess(base))
      const headers = readFileSync(resolve(out, '_headers'), 'utf8')
      write('_headers', headers.replace('__CSP__', CSP))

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
