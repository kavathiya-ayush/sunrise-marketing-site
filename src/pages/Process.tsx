import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { PRODUCTS, PROCESS_FILM, STEPS } from '@/data/site'
import { Crumbs, Cta } from '@/components/Sections'
import { ProductShot } from '@/components/ProductShot'
import { HeatFilm, type FilmFrame } from '@/components/process/HeatFilm'
import { cn, fmtTemp, tempColor } from '@/lib/heat'
import { scrollToY } from '@/lib/scroll'
import '@/styles/process.css'

export function Process() {
  return (
    <>
      <HeatRun />
      <LeavesTheYard />
      <Cta />
    </>
  )
}

const TEMPS = STEPS.map((s) => s.temp)
const LAST = STEPS.length - 1
const F_MAX = LAST + 0.3
const LEAD = 0.25
const SPAN = F_MAX + LEAD + 0.2
const HOT = 1620, COLD = 35

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const ss = (a: number, b: number, x: number) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k) }
/** Temperature along the run; the burn between photos follows the same curve. */
const tempAtF = (f: number) => TEMPS.reduce((t, v, k) => (k ? t + ss(k - 0.62, k - 0.12, f) * (v - TEMPS[k - 1]) : t), TEMPS[0])
const stageOf = (f: number) => Math.min(LAST, Math.max(0, Math.floor(f + 0.45)))
const heatOf = (t: number) => clamp((t - COLD) / (HOT - COLD))

const hasWebGL2 = () => {
  try { return !!document.createElement('canvas').getContext('webgl2') } catch { return false }
}

/**
 * One heat, start to finish, as a pinned film of real photographs (HeatFilm). Scroll drives the stage;
 * the readout's width follows the temperature, the way hot steel is longer than cold. The Thermal view button
 * shows the photo in false colour, estimated from its brightness.
 */
function HeatRun() {
  const track = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const num = useRef<HTMLSpanElement>(null)
  const still = !!useReducedMotion()
  const [gl, setGl] = useState(hasWebGL2)
  const [idx, setIdx] = useState(0)
  const [thermal, setThermal] = useState(false)
  const frame = useRef<FilmFrame>({ f: 0, thermal: 0, still })
  const shots = useMemo(() => PROCESS_FILM.map((p, i) => ({ src: p.src, pan: p.pan, temp: TEMPS[i] })), [])
  const want = useRef({ thermal: 0, still })
  useEffect(() => { want.current = { thermal: thermal ? 1 : 0, still }; frame.current.still = still }, [thermal, still])

  useEffect(() => {
    let raf = 0, lastIdx = -1, lastShown = '', prev = performance.now()
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick)
      const dt = Math.min(0.1, (now - prev) / 1000)
      prev = now
      const el = track.current, st = stage.current
      if (!el || !st) return
      const r = el.getBoundingClientRect()
      if (r.bottom < -100 || r.top > window.innerHeight + 100) return
      const prog = clamp(-r.top / Math.max(1, r.height - window.innerHeight))
      let f = clamp(prog * SPAN - LEAD, 0, F_MAX)
      if (still) f = Math.min(LAST, Math.round(f))
      const temp = tempAtF(f)
      const fr = frame.current
      fr.f = f
      fr.thermal = want.current.still ? want.current.thermal : fr.thermal + (want.current.thermal - fr.thermal) * Math.min(1, dt * 4)

      const i = stageOf(f)
      if (i !== lastIdx) { lastIdx = i; setIdx(i) }
      const shown = fmtTemp(temp)
      if (shown !== lastShown && num.current) { lastShown = shown; num.current.textContent = shown }
      const s = st.style
      s.setProperty('--heat', heatOf(temp).toFixed(3))
      s.setProperty('--tc', tempColor(temp))
      s.setProperty('--intro', clamp(1 - f / 0.34).toFixed(3))
      s.setProperty('--fy', (Math.min(f, LAST) / LAST).toFixed(4))
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [still])

  /** Scroll so stage k sits settled on screen. */
  const goTo = (k: number) => {
    const el = track.current
    if (!el) return
    const r = el.getBoundingClientRect()
    scrollToY(r.top + window.scrollY + ((k + LEAD) / SPAN) * (r.height - window.innerHeight) + 2, still)
  }

  const s = STEPS[idx]

  return (
    <section className="hf" aria-labelledby="hf-h">
      <div className="hf-track" ref={track}>
        <div className={cn('hf-stage', !gl && 'no-gl')} ref={stage} style={{ '--heat': 1, '--tc': tempColor(TEMPS[0]), '--intro': 1, '--fy': 0 } as CSSProperties}>
          {gl ? (
            <HeatFilm shots={shots} frame={frame} className="hf-canvas" onFail={() => setGl(false)} />
          ) : (
            <img className="hf-still" src={`${PROCESS_FILM[idx].src}-1280.webp`} alt="" />
          )}
          <div className="hf-scrim" aria-hidden="true" />

          <div className="wrap hf-ui">
            <div className="hf-top">
              <Crumbs items={[['Home', '/'], ['Process']]} light />
              {gl && (
                <button type="button" className={cn('hf-thermal', thermal && 'is-on')} aria-pressed={thermal} onClick={() => setThermal((v) => !v)}>
                  <span className="hf-thermal-dot" aria-hidden="true" />
                  Thermal view
                </button>
              )}
            </div>

            <div className="hf-intro">
              <h1 id="hf-h" className="hf-title">Follow one heat.</h1>
              <p className="hf-lead">
                Seven stages on one site near Wankaner. Scroll to follow a heat of steel from the test furnace to the
                dispatch yard.
              </p>
            </div>

            <div className="hf-copy" aria-hidden="true">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={idx}
                  className="hf-copy-in"
                  initial={still ? false : { opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={still ? undefined : { opacity: 0, y: -10 }}
                  transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                >
                  <p className="hf-n num">Stage {idx + 1} of {STEPS.length}</p>
                  <h2 className="hf-t">{s.title}</h2>
                  <p className="hf-where">{s.where}</p>
                  <p className="hf-d">{s.text}</p>
                  {idx === LAST && <Link className="hf-see" to="/products">See what we roll</Link>}
                </motion.div>
              </AnimatePresence>
            </div>

            <p className="hf-temp num" aria-hidden="true"><span ref={num}>{fmtTemp(TEMPS[0])}</span><small>°C</small></p>

            <nav className="hf-rail" aria-label="Process stages">
              <svg className="hf-curve" viewBox="0 0 100 600" preserveAspectRatio="none" aria-hidden="true">
                <polyline points={TEMPS.map((t, k) => `${heatOf(t) * 100},${(k / LAST) * 600}`).join(' ')} />
              </svg>
              <span className="hf-mark" aria-hidden="true" />
              <ol>
                {STEPS.map((x, k) => (
                  <li key={x.title} style={{ '--y': k / LAST, '--x': heatOf(x.temp), '--sc': tempColor(x.temp) } as CSSProperties}>
                    <button type="button" className={cn('hf-node', k === idx && 'is-on')} onClick={() => goTo(k)} aria-current={k === idx ? 'step' : undefined}>
                      <span className="hf-node-dot" aria-hidden="true" />
                      <span className="hf-node-t">{x.title}</span>
                      <span className="hf-node-c num">{fmtTemp(x.temp)}°</span>
                    </button>
                  </li>
                ))}
              </ol>
            </nav>
          </div>
        </div>
      </div>

      {/* the same seven stages for screen readers and for anyone not watching the film */}
      <ol className="sr-only">
        {STEPS.map((x) => <li key={x.title}><h2>{x.title}</h2><p>{x.where}, about {fmtTemp(x.temp)} °C. {x.text}</p></li>)}
      </ol>
      <p className="wrap hf-fine">
        Photos are stock images from Unsplash, not our Wankaner plant. The thermal view is an illustration estimated from each
        photo's brightness, not a measurement. Temperatures are typical values for each stage; only the rolling figure comes
        from our plant records.
      </p>
    </section>
  )
}

/** Every product starts as a billet from our caster: the billet leads, the six rolled products sit beside it (bars, then sections). */
function LeavesTheYard() {
  const billet = PRODUCTS.find((p) => p.slug === 'billets')!
  const rolled = [...PRODUCTS.filter((p) => p.kind === 'Bars'), ...PRODUCTS.filter((p) => p.kind === 'Structural')]
  return (
    <section className="sec sec-zinc yard" aria-labelledby="yard-h">
      <div className="wrap">
        <div className="sec-head">
          <h2 id="yard-h" className="h2">What leaves the yard</h2>
          <p className="lead">Seven products, every one of them started as a billet from our own caster. Open one for sizes and grades.</p>
        </div>
        <ul className="yard-grid">
          <li className="yard-lead">
            <Link className="yard-item yard-item-lead heats" to={`/products/${billet.slug}`}>
              <ProductShot slug={billet.slug} large className="yard-shot" />
              <span className="yard-text">
                <span className="yard-name">{billet.name}</span>
                <span className="yard-range">{billet.range}</span>
                <span className="yard-note">Cast on our own caster, sold as it is or rolled into the three bars and three sections beside it.</span>
              </span>
            </Link>
          </li>
          {rolled.map((p) => (
            <li key={p.slug}>
              <Link className="yard-item heats" to={`/products/${p.slug}`}>
                <ProductShot slug={p.slug} className="yard-shot" />
                <span className="yard-text">
                  <span className="yard-name">{p.name}</span>
                  <span className="yard-range">{p.range}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
