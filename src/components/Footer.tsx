import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CONTACT, PRODUCTS } from '@/data/site'
import { Arrow } from './Profile'

// Maker's credit: a plain "Designed by" button in the footer opens the full line.
const MAKER = 'Designed and built by Shivam Dynamic: Ayush Kavathiya and Darsh Bhalodi'

export function Footer() {
  const [credit, setCredit] = useState(false)
  const openCredit = () => {
    const next = !credit
    setCredit(next)
    // bring the names into view once the line is shown
    if (next) requestAnimationFrame(() => document.getElementById('foot-maker')?.scrollIntoView({ behavior: 'smooth', block: 'end' }))
  }
  return (
    <>
      <footer className="site-footer">
        <div className="wrap">
          <div className="foot-top">
            <p className="foot-line">Melted, cast and rolled at Wankaner. Sold from Rajkot.</p>
            <Link className="link foot-link" to="/enquiry">Request a quote <Arrow /></Link>
          </div>
          <div className="foot-grid">
            <div><img src="/logo-sunrise-white.png" alt="Sunrise Multi Steel" width={156} height={47} loading="lazy" /></div>
            <div>
              <h2 className="foot-h">Products</h2>
              <ul className="foot-list">
                {PRODUCTS.map((p) => <li key={p.slug}><Link to={`/products/${p.slug}`}>{p.name}</Link></li>)}
              </ul>
            </div>
            <div>
              <h2 className="foot-h">Company</h2>
              <ul className="foot-list">
                <li><Link to="/about">About</Link></li>
                <li><Link to="/md-desk">MD's desk</Link></li>
                <li><Link to="/process">Process</Link></li>
                <li><Link to="/products">Compare products</Link></li>
                <li><Link to="/enquiry">Request a quote</Link></li>
                <li><Link to="/contact">Contact</Link></li>
              </ul>
            </div>
            <div>
              <h2 className="foot-h">Reach us</h2>
              <address className="foot-addr">
                <p><strong>Office</strong><br />{CONTACT.office}</p>
                <p><strong>Plant</strong><br />{CONTACT.factory}</p>
                <p><a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a><br /><a className="num" href={CONTACT.phoneHref}>{CONTACT.phone}</a></p>
              </address>
            </div>
          </div>
          <div className="foot-bottom">
            <p>
              <span className="foot-credit" role="button" tabIndex={0} aria-expanded={credit} aria-controls="foot-maker" onClick={openCredit}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openCredit() } }}>Designed by</span> © 2026 Sunrise Multi Steel Pvt. Ltd.
            </p>
            <a href="#main" className="to-top" onClick={(e) => { e.preventDefault(); window.scrollTo({ top: 0 }) }}>Back to top</a>
          </div>
          <p id="foot-maker" className="foot-maker" hidden={!credit}>{MAKER}.</p>
        </div>
      </footer>
      <a className="wa" href={CONTACT.wa} target="_blank" rel="noopener noreferrer" aria-label="Chat with sales on WhatsApp">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12.04 2a9.9 9.9 0 0 0-8.5 14.98L2 22l5.17-1.5A9.9 9.9 0 1 0 12.04 2Zm0 18.1a8.2 8.2 0 0 1-4.18-1.15l-.3-.18-3.07.89.9-3-.2-.31a8.2 8.2 0 1 1 6.85 3.75Zm4.5-6.14c-.25-.12-1.46-.72-1.69-.8-.23-.08-.39-.12-.55.12-.16.25-.63.8-.78.97-.14.16-.29.18-.53.06-.25-.12-1.04-.38-1.98-1.22-.73-.65-1.23-1.46-1.37-1.7-.14-.25-.02-.38.11-.5.11-.11.25-.29.37-.43.12-.14.16-.25.25-.41.08-.16.04-.31-.02-.43-.06-.12-.55-1.33-.76-1.82-.2-.48-.4-.41-.55-.42h-.47a.9.9 0 0 0-.65.31c-.23.25-.86.84-.86 2.05s.88 2.38 1 2.54c.12.16 1.73 2.64 4.2 3.7.59.25 1.05.4 1.4.52.6.19 1.13.16 1.56.1.48-.07 1.46-.6 1.67-1.18.2-.58.2-1.07.14-1.18-.06-.1-.22-.16-.47-.29Z"/></svg>
        <span>WhatsApp</span>
      </a>
    </>
  )
}
