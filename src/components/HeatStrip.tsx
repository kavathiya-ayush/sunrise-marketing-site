import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { PROCESS_FILM, STEPS } from '@/data/site'
import { fmtTemp, tempColor } from '@/lib/heat'

/**
 * Home page teaser for the Process page: the seven stage photos side by side. On wide screens the
 * hovered or focused stage opens out (the first one is open until then); on phones the row swipes.
 * Every stage links to /process, where the full run plays.
 */
export function HeatStrip() {
  return (
    <section className="strip" aria-labelledby="strip-h">
      <div className="wrap">
        <div className="strip-head">
          <h2 id="strip-h" className="h2 h-light">Follow one heat through the plant</h2>
          <p className="lead-dim">Seven stages on one site at Wankaner, from the test furnace to the dispatch yard.</p>
        </div>
        <ol className="strip-row">
          {STEPS.map((s, i) => (
            <li key={s.title} style={{ '--tc': tempColor(s.temp) } as CSSProperties}>
              <Link className="strip-item" to="/process">
                <img
                  src={`${PROCESS_FILM[i].src}-720.webp`}
                  srcSet={`${PROCESS_FILM[i].src}-720.webp 720w, ${PROCESS_FILM[i].src}-1280.webp 1280w`}
                  sizes="(max-width: 900px) 75vw, 45vw"
                  alt="" loading="lazy" decoding="async"
                />
                <span className="strip-n num" aria-hidden="true">{i + 1}</span>
                <span className="strip-text">
                  <span className="strip-t">{s.title}</span>
                  <span className="strip-c num">{s.where}, about {fmtTemp(s.temp)} °C</span>
                </span>
              </Link>
            </li>
          ))}
        </ol>
        <div className="strip-foot">
          <p className="fine">Photos are stock images, not our plant. Temperatures are typical values for each stage.</p>
          <Link className="btn btn-heat" to="/process">Follow the heat</Link>
        </div>
      </div>
    </section>
  )
}
