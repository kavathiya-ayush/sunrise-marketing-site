import { useEffect, useRef, type RefObject } from 'react'
import { burnState, filmShift, kenBurns } from './film'
import { canvasDpr, lowEnd } from '@/lib/device'

/**
 * The Process page's picture: real photographs of each stage, run through one WebGL2 shader.
 *
 *  - between stages the next photo burns through the current one, starting from its own hottest pixels
 *  - hot areas shimmer with heat haze, and embers rise from wherever the photo is glowing
 *  - the Thermal view switch turns the frame false-colour (estimated from brightness)
 *  - every photo gets the same grade so stock shots from different places read as one film
 *
 * Stage position comes from `frame.f` (same scale as the page: 0 = first stage … LAST).
 */

export interface FilmFrame {
  f: number
  thermal: number      // 0..1, whole frame in thermal view
  still: boolean
}
export interface FilmShot { src: string; temp: number; pan: [number, number] }

const VS = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() { vUv = vec2(aPos.x * .5 + .5, .5 - aPos.y * .5); gl_Position = vec4(aPos, 0., 1.); }`

const FS = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uA, uB;
uniform vec2 uRes;
uniform vec3 uKA, uKB;           // zoom, pan x, pan y
uniform float uMix, uTime, uThermal, uStill, uHeatA, uHeatB, uLoadA, uLoadB;

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) { float v = 0., a = .5; for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + 17.1; a *= .5; } return v; }

vec2 cover(vec2 uv, vec3 kb) {
  float s = uRes.x / uRes.y, img = 1.5;
  if (s > img) uv.y = (uv.y - .5) * (img / s) + .5; else uv.x = (uv.x - .5) * (s / img) + .5;
  return (uv - .5) / kb.x + .5 + kb.yz;
}
float luma(vec3 c) { return dot(c, vec3(.2126, .7152, .0722)); }
float hotness(vec3 c) { float l = luma(c); return pow(smoothstep(.3, .9, l), .7) * max(smoothstep(-.02, .22, c.r - c.b), smoothstep(.78, .96, l)); }

// ironbow: black, indigo, magenta, red, orange, yellow, white
vec3 ironbow(float t) {
  t = clamp(t, 0., 1.);
  vec3 c0 = vec3(0., 0., .02), c1 = vec3(.12, .02, .38), c2 = vec3(.55, .04, .55), c3 = vec3(.9, .2, .12), c4 = vec3(1., .55, .02), c5 = vec3(1., .88, .25), c6 = vec3(1., 1., .92);
  if (t < .16) return mix(c0, c1, t / .16);
  if (t < .34) return mix(c1, c2, (t - .16) / .18);
  if (t < .52) return mix(c2, c3, (t - .34) / .18);
  if (t < .7) return mix(c3, c4, (t - .52) / .18);
  if (t < .86) return mix(c4, c5, (t - .7) / .16);
  return mix(c5, c6, (t - .86) / .14);
}
// the thermal reading of a photo pixel at a stage of temperature heat (0..1)
float thermalOf(vec3 c, float heat) { float l = luma(c); return (.25 * l + .75 * hotness(c)) * (.25 + .75 * heat) + .12 * l; }

vec3 shot(sampler2D tex, vec2 uv, vec3 kb, float heat, float t) {
  vec2 iuv = cover(uv, kb);
  if (uStill < .5) {
    float h = hotness(texture(tex, iuv).rgb);
    iuv += (vec2(noise(uv * vec2(9., 6.) + vec2(0., -t * 1.4)), noise(uv * vec2(9., 6.) + vec2(4.2, -t * 1.2))) - .5) * .009 * h * (.3 + heat);
  }
  // past the photo's edges (after the layout shift) fade to black instead of showing the mirrored repeat
  float edgeFade = smoothstep(-.01, .1, iuv.x) * smoothstep(1.01, .9, iuv.x) * smoothstep(1.01, .84, iuv.y);
  return texture(tex, iuv).rgb * edgeFade;
}

// one film look: lifted blacks crushed back down, cool shadows, warm highlights
vec3 grade(vec3 c) {
  float l = luma(c);
  c = mix(vec3(l), c, 1.12);
  c = mix(c * vec3(.86, .93, 1.04), c * vec3(1.06, 1., .9), smoothstep(.2, .8, l));
  c = pow(max(c, 0.), vec3(1.12));
  return c;
}

void main() {
  vec2 uv = vUv;
  float t = uTime;
  float aspect = uRes.x / uRes.y;

  vec3 A = shot(uA, uv, uKA, uHeatA, t) * uLoadA;
  vec3 B = shot(uB, uv, uKB, uHeatB, t) * uLoadB;

  // burn-through: the next photo appears through its own hottest pixels first
  vec3 col = A;
  float edge = 0.;
  if (uMix > 0.) {
    float hotB = hotness(B);
    float key = fbm(uv * vec2(3.2 * aspect, 3.2)) * .62 + (1. - hotB) * .38;
    float thr = uMix * 1.32 - .16;
    float shown = smoothstep(thr + .012, thr - .012, key);
    float char = smoothstep(.16, 0., key - thr) * (1. - shown);
    A *= 1. - .78 * char;
    col = mix(A, B, shown);
    edge = smoothstep(.05, 0., abs(key - thr)) * step(.001, uMix) * step(uMix, .999);
  }
  float heat = mix(uHeatA, uHeatB, uMix);

  col = grade(col);

  // embers rising off whatever in the photo is glowing
  if (uStill < .5 && heat > .2) {
    vec3 emb = vec3(0.);
    for (int i = 0; i < 26; i++) {
      float fi = float(i);
      float h1 = hash(vec2(fi, 3.1)), h2 = hash(vec2(fi, 7.7)), h3 = hash(vec2(fi, 1.3));
      float life = fract(t * (.08 + h3 * .12) + h1);
      vec2 home = vec2(h2, .35 + .6 * hash(vec2(fi, 9.2)));
      float src = hotness(uMix > .5 ? texture(uB, cover(home, uKB)).rgb : texture(uA, cover(home, uKA)).rgb);
      vec2 pos = home + vec2(sin(life * 9. + h1 * 6.) * .02 + (h3 - .5) * .06 * life, -life * (.35 + .3 * h2));
      vec2 dv = (uv - pos) * vec2(aspect, 1.);
      float r = .0016 + .0022 * h3;
      emb += vec3(1., .55, .18) * smoothstep(r * 2.5, 0., length(dv)) * (1. - life) * src * 1.6;
    }
    col += emb * smoothstep(.2, .6, heat);
  }

  // the burning edge
  col += vec3(1., .5, .12) * edge * 1.6 + vec3(1., .85, .6) * edge * edge * 1.2;

  // thermal view (the button)
  if (uThermal > 0.) {
    vec3 raw = mix(A, B, uMix > 0. ? smoothstep(.45, .55, uMix) : 0.);
    vec3 tc = ironbow(thermalOf(raw, heat) + (noise(uv * 220. + t * 30.) - .5) * .015);
    tc *= .92 + .08 * sin(uv.y * uRes.y * 1.6);           // sensor scanlines
    col = mix(col, tc, uThermal);
  }

  // vignette and grain
  vec2 q = uv - .5;
  col *= 1. - .55 * dot(q * vec2(aspect * .7, 1.), q * vec2(aspect * .7, 1.));
  col += (hash(uv * uRes + fract(t * 7.) * 91.) - .5) * .035;
  outColor = vec4(col, 1.);
}`

function compile(gl: WebGL2RenderingContext) {
  const sh = (type: number, src: string) => {
    const s = gl.createShader(type)!
    gl.shaderSource(s, src)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader')
    return s
  }
  const prog = gl.createProgram()!
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS))
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS))
  gl.linkProgram(prog)
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) ?? 'link')
  return prog
}

export function HeatFilm({ shots, frame, className, onFail }: {
  shots: FilmShot[]
  frame: RefObject<FilmFrame>
  className?: string
  onFail?: () => void
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const fail = useRef(onFail)
  useEffect(() => { fail.current = onFail }, [onFail])

  useEffect(() => {
    const canvas = ref.current!
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' })
    if (!gl) { fail.current?.(); return }
    let prog: WebGLProgram
    try { prog = compile(gl) } catch (e) { console.error(e); fail.current?.(); return }

    const buf = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const vao = gl.createVertexArray()
    gl.bindVertexArray(vao)
    const loc = gl.getAttribLocation(prog, 'aPos')
    gl.enableVertexAttribArray(loc)
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
    gl.useProgram(prog)
    const u = (n: string) => gl.getUniformLocation(prog, n)
    const U = {
      A: u('uA'), B: u('uB'), res: u('uRes'), KA: u('uKA'), KB: u('uKB'), mix: u('uMix'), time: u('uTime'),
      thermal: u('uThermal'), still: u('uStill'), heatA: u('uHeatA'), heatB: u('uHeatB'), loadA: u('uLoadA'), loadB: u('uLoadB'),
    }
    gl.uniform1i(U.A, 0)
    gl.uniform1i(U.B, 1)

    // ---- photos: a texture each ----
    const wide = window.innerWidth >= 900 && (window.devicePixelRatio || 1) * window.innerWidth > 1300
    const size = wide ? 2048 : 1280
    const blank = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, blank)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]))
    const tex: (WebGLTexture | null)[] = shots.map(() => null)
    const fade = shots.map(() => 0)
    let alive = true
    const load = (i: number) => new Promise<void>((resolve) => {
      const img = new Image()
      img.decoding = 'async'
      img.src = `${shots[i].src}-${size}.webp`
      img.onload = () => {
        if (!alive) return resolve()
        const t = gl.createTexture()
        gl.bindTexture(gl.TEXTURE_2D, t)
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img)
        gl.generateMipmap(gl.TEXTURE_2D)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT)
        tex[i] = t
        resolve()
      }
      img.onerror = () => resolve()
    })
    // the first two stages first, then the rest in order
    void (async () => { await Promise.all([load(0), load(1)]); for (let i = 2; i < shots.length; i++) await load(i) })()

    // ---- size: adaptive resolution ----
    let quality = lowEnd ? 0.75 : window.innerWidth < 700 ? 0.85 : 1
    let W = 1, H = 1
    const resize = () => {
      const dpr = canvasDpr(1.5) * quality
      W = Math.max(1, Math.round(canvas.clientWidth * dpr))
      H = Math.max(1, Math.round(canvas.clientHeight * dpr))
      canvas.width = W; canvas.height = H
      gl.viewport(0, 0, W, H)
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)

    // ---- pointer: a little parallax on the photo ----
    const mouse = { x: 0.5, y: 0.5, sx: 0.5, sy: 0.5 }
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      const r = canvas.getBoundingClientRect()
      mouse.x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width))
      mouse.y = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))
    }
    window.addEventListener('pointermove', onMove, { passive: true })

    let visible = true
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting })
    io.observe(canvas)

    const last = shots.length - 1
    const heatOf = (temp: number) => Math.min(1, Math.max(0, (temp - 35) / (1620 - 35)))
    let raf = 0, prev = performance.now(), clock = 0, slow = 0, quick = 0
    const start = prev
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop)
      const dt = Math.min(0.1, (now - prev) / 1000)
      prev = now
      if (!visible) return
      const fr = frame.current
      if (!fr) return
      if (now - start > 1500) {
        if (dt > 0.024) { slow++; quick = 0 } else if (dt < 0.013) { quick++; slow = Math.max(0, slow - 1) }
        if (slow > 40 && quality > 0.5) { quality *= 0.8; slow = 0; resize() }
        if (quick > 240 && quality < 1) { quality = Math.min(1, quality * 1.12); quick = 0; resize() }
      }
      clock += fr.still ? 0 : dt
      const k = Math.min(1, dt * 6)
      mouse.sx += (mouse.x - mouse.sx) * (fr.still ? 1 : k)
      mouse.sy += (mouse.y - mouse.sy) * (fr.still ? 1 : k)

      const { a, b, mix } = burnState(fr.f, last)
      for (const i of [a, b]) if (tex[i]) fade[i] = Math.min(1, fade[i] + dt * 2.5)
      const m: [number, number] = fr.still ? [0.5, 0.5] : [mouse.sx, mouse.sy]
      const sh = filmShift(canvas.clientWidth)
      const ka = kenBurns(a, fr.f, shots[a].pan, m, sh), kb = kenBurns(b, fr.f, shots[b].pan, m, sh)

      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex[a] ?? blank)
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex[b] ?? blank)
      gl.uniform2f(U.res, W, H)
      gl.uniform3f(U.KA, ka[0], ka[1], ka[2])
      gl.uniform3f(U.KB, kb[0], kb[1], kb[2])
      gl.uniform1f(U.mix, mix)
      gl.uniform1f(U.time, clock + 10)
      gl.uniform1f(U.thermal, fr.thermal)
      gl.uniform1f(U.still, fr.still ? 1 : 0)
      gl.uniform1f(U.heatA, heatOf(shots[a].temp))
      gl.uniform1f(U.heatB, heatOf(shots[b].temp))
      gl.uniform1f(U.loadA, tex[a] ? (fr.still ? 1 : fade[a]) : 0)
      gl.uniform1f(U.loadB, tex[b] ? (fr.still ? 1 : fade[b]) : 0)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
    raf = requestAnimationFrame(loop)

    return () => {
      alive = false
      cancelAnimationFrame(raf)
      ro.disconnect()
      io.disconnect()
      window.removeEventListener('pointermove', onMove)
      tex.forEach((t) => t && gl.deleteTexture(t))
      gl.deleteTexture(blank)
      gl.deleteBuffer(buf)
      gl.deleteVertexArray(vao)
      gl.deleteProgram(prog)
    }
  }, [shots, frame])

  return <canvas ref={ref} className={className} aria-hidden="true" />
}
