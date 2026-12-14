# Sunrise Multi Steel — React site

Vite + React 19 + TypeScript, React Router, Motion, Lenis and React Three Fiber. Plain CSS, no CSS framework.

```
npm install
npm run dev        # http://localhost:5173
npm run build      # outputs dist/
```

## Where things live

- `src/data/site.ts` — all products, specs, process stages and contact details. Edit content here.
- `src/lib/heat.ts` — temperature → steel colour.
- `src/components/SteelSparks.tsx` — home hero: each product drawn as sparks sampled from its photo,
  in plain WebGL2. The cursor grinds the steel, a click strikes it, and switching product pours one
  into the next. Idea from [Particle Text](https://21st.dev/@luv-jeri_c92deb60/components/particle-text) on 21st.dev.
- `src/components/ProductShot.tsx` — a product cut out of its photo, with a heat layer masked to the steel.
  Used everywhere a product is pictured: the home product list (a large picture follows the pointer),
  the Products menu (each hovered product comes in glowing and cools), the Products page cards, the
  related products on each product page, and the 404 page.
- `src/pages/About.tsx`, `src/pages/MdDesk.tsx` and `src/styles/about.css` — the About and MD's desk pages.
  `src/components/Forge.tsx` holds their effects: poured headline type, words that heat on scroll, and
  figures stamped into billet ends. The MD's portrait is read from `public/img/md-sanjay-pan.jpg`;
  until that file exists a stamped monogram is shown.
- `src/pages/Contact.tsx` and `src/styles/contact.css` — the Contact page: a live Rajkot clock, big
  call / WhatsApp / email rows with copy buttons, and the animated route between office and plant.
- `src/pages/Enquiry.tsx` and `src/styles/enquiry.css` — the quote request: product tiles with the
  real cut-outs, size chips, a bar comparing the tonnage with one day at the plant (500 t), and a mill
  slip that fills in beside the form and is stamped on the last step. Sending still opens the buyer's
  own email or WhatsApp with the details filled in; there is no backend.
- The office address and map link live in `CONTACT` in `src/data/site.ts`.
- Home, below the rolling mill (`src/pages/Home.tsx`, styles in `src/styles/index.css`): the lab as an
  instrument screen (spectrum, tensile curve, section gauge, grade stamps; the peaks and curve are
  schematic, not readings), plant photos behind roll-up furnace doors (`GALLERY` in `site.ts`; free Unsplash
  stock photos, not the Wankaner plant; swap them when plant photos exist). Originals live in `assets-src/plant/`;
  `python scripts/make-photos.py` writes the 800/1200/1600 px WebP copies to `public/img/plant/` that the page picks from with `srcset`, and the MD block reusing the portrait from the MD's desk page.
- `src/pages/Process.tsx` and `src/styles/process.css` — the Process page: one heat followed down the page as a pinned
  film of real photographs, one per stage (`src/components/process/HeatFilm.tsx`, one WebGL2 shader, no three.js;
  shared maths in `film.ts`). Each photo pushes in slowly, hot areas shimmer and throw embers, and the next stage burns
  through the current one starting from its own hottest pixels. The Thermal view button turns the frame false-colour,
  estimated from each photo's brightness. The readout's width follows the temperature on
  Archivo's width axis. Without WebGL2 it shows a still photo per stage.
  Photos: `PROCESS_FILM` in `src/data/site.ts` (free Unsplash photos, not the plant). Originals live in
  `assets-src/process/`; `python scripts/make-process.py` writes the 720/1280/2048 px WebP copies to `public/img/process/` (720 for the Home strip).
- `public/products/` — transparent product cut-outs (large and small), written by `scripts/make-sparks.py`.
- `public/sparks/` — the spark points for each product. Rebuild with `python scripts/make-sparks.py`
  (needs numpy, scipy, Pillow and `rembg[cpu]`). The photo used for each product is listed in that script.
- `src/components/HeatStrip.tsx` — the Home page's process teaser: the seven stage photos side by side, the hovered
  one opening out (a swipeable row on phones), all linking to the Process page.
- `src/components/stage/` — the 3D product stage on product pages (lazy-loaded; only product pages download three.js).
  On phones and with data saver on, the product photo shows first and the 3D view loads when "View in 3D" is tapped.
  `sections.ts` holds each real cross-section (fillets, chamfers, proportions taken from the reference photos),
  `textures.ts` loads the photo textures, `heatMaterial.ts` adds the heat glow.
- `public/tex/` — surface textures cut from the product photos in `../image` (colour, roughness and
  normal maps). Rebuild after changing a photo: `python scripts/make-textures.py` (needs numpy, scipy,
  Pillow). The crop corners for each photo are at the top of that script.
- `src/styles/base.css` — design system carried over from the static 2026 site; `src/styles/index.css` — new effects.

## Performance

- Home ships in the main bundle; every other page is its own chunk (`PAGES` in `src/App.tsx`), prefetched once the browser is idle.
- three.js loads only on product pages, and on phones only after a tap; the Process page draws with its own small WebGL2 shader and loads 1280 px photos on phones, 2048 px on large screens, the first two stages first.
- Archivo is self-hosted from `@fontsource-variable/archivo` (width and weight axes); the Latin file is preloaded by a small plugin in `vite.config.ts`.
- `public/_headers` sets long-lived caching for hashed build files and a week for images and 3D data (Netlify).

## Search and sharing

- `src/data/seo.ts` — one title, description, preview image and breadcrumb trail per page, plus the company
  details for search engines (structured data). Edit page descriptions here. `SITE_URL` is the live address
  (set to `https://sunrisesteel.co`, from the email domain; change it there or set `SITE_URL` when building).
- `src/lib/head.ts` keeps `<head>` in step while moving around in the browser.
- At build time `vite.config.ts` (`seoPages`) writes `dist/_pages/<route>.html` with each page's own tags, so
  links shared on WhatsApp, LinkedIn or Facebook show the right title and picture (those apps don't run
  JavaScript). It also writes `404.html` (served with a real 404, marked noindex), `sitemap.xml`, `robots.txt`
  and `_redirects`. Adding a page means adding it to `PAGE_META` in `seo.ts`, or it will get the 404 page.
- `public/favicon.ico` and `public/apple-touch-icon.png` — the tab and home-screen icons (the hex S mark on the
  dark tile). Rebuild with `python scripts/make-icons.py` from `assets-src/logo/`.
- `public/og/` — the 1200 x 630 preview images. Rebuild with `python scripts/make-og.py` (needs Pillow,
  fontTools and brotli) after changing a product's name or range, a page headline or a photo.

## Motion and accessibility

Every effect checks `prefers-reduced-motion`: the hero renders a still frame, the Home photo strip
stops animating, the spark cursor and page wipe are off, and smooth scrolling is disabled.

## Deploying

Built for Netlify: the generated `dist/_redirects` points each clean URL (`/products/billets`) at its own
HTML file and sends every other address to `404.html` with a 404 status. On another host, reproduce those
rules (each route to `_pages/<route>.html`, everything else to `404.html` with status 404).
After the first deploy, submit `https://sunrisesteel.co/sitemap.xml` in Google Search Console.

## Before launch

Same as the static site: real photos in `public/img/`, confirm specs and the 1.4 lakh MT figure,
confirm or remove the typical process temperatures, and connect the quote form to a backend if
submissions should be stored (it currently opens the visitor's email app or WhatsApp).
"# sunrise-marketing-site" 

## Going live on sunrisesteel.co

The old site (PHP 5.4 on Apache, no HTTPS) is replaced by the `dist/` folder from `npm run build`.
Each build also writes everything both kinds of hosting need:

- **Netlify (recommended):** `_redirects` and `_headers`. Connect this GitHub repo, build command `npm run build`,
  publish folder `dist`, add the domain `sunrisesteel.co` and point the DNS records at Netlify. Netlify issues the HTTPS
  certificate itself and redirects http and www.
- **The current Apache/cPanel host (the plan for launch):** `.htaccess`. See "Replacing the old site" below.

Both include: permanent 301 redirects from the old site's pages (`billets.html`, `contact-us.html` and the rest, see
`OLD_URLS` in `src/data/seo.ts`) so Google carries their ranking over, and security headers (HSTS, a strict
Content-Security-Policy, no framing by other sites, no camera/mic/location access).

After launch: add the site to Google Search Console, submit `https://sunrisesteel.co/sitemap.xml`, and use
"URL inspection > Request indexing" on the home page. Claim the company's Google Business Profile with the same name,
address and phone as the site.

Weak devices (2 GB of memory or less, 2 CPU cores or fewer, or data saver on; see `src/lib/device.ts`) get the same
design with lighter work: canvases at 1x resolution, native scrolling instead of smooth scrolling, no cursor sparks,
and the product photo before the 3D view.

### Replacing the old site on the current host

1. `npm run build`, then package `dist/` (without the Netlify-only `_redirects` and `_headers`) as
   `upload/sunrise-website.zip`.
2. cPanel > File Manager > `public_html`: select all (turn on "Show hidden files" in Settings), Compress to a zip,
   Download it. That is the backup of the old site.
3. cPanel > SSL/TLS Status > Run AutoSSL, and wait until sunrisesteel.co shows a green padlock. If the old site had an
   `.htaccess` forcing http, it is removed in the next step.
4. Delete everything in `public_html` (keep `cgi-bin` and `.well-known` if they are there).
5. Upload `sunrise-website.zip` into `public_html`, Extract it, then delete the zip. Check that `.htaccess`,
   `index.html` and the `assets` folder sit directly in `public_html`, not in a subfolder.
6. Open https://sunrisesteel.co, a product page, and http://sunrisesteel.co/billets.html (should land on
   /products/billets). If nothing opens at all, the SSL certificate is missing: edit `.htaccess` and put `#` in front
   of the three "Always HTTPS" lines, then finish step 3.
7. Google Search Console: add the site, submit https://sunrisesteel.co/sitemap.xml, request indexing of the home page.
