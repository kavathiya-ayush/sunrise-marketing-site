// Shared maths for the Process film: which photos are on screen and how each one moves.

const ss = (a: number, b: number, x: number) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k) }

/** Which two photos are on screen and how far the burn between them has gone. */
export function burnState(f: number, last: number) {
  const k = Math.min(last, Math.max(0, Math.floor(f + 0.62)))
  if (k === 0) return { a: 0, b: 0, mix: 0 }
  return { a: k - 1, b: k, mix: ss(k - 0.62, k - 0.12, f) }
}

/** Slow push-in and drift for photo i at stage position f, a little pointer parallax, and the layout shift. */
export function kenBurns(i: number, f: number, pan: [number, number], mouse: [number, number], shift: readonly [number, number] = [0, 0]) {
  const local = Math.min(1.6, Math.max(0, f - (i - 0.62))) / 1.6
  const zoom = 1.07 + 0.09 * local
  return [zoom, pan[0] * local + (mouse[0] - 0.5) * 0.014 - shift[0], pan[1] * local + (mouse[1] - 0.5) * 0.01 + shift[1]] as const
}

/** On wide screens the photo slides right so its subject clears the text column; on narrow ones it slides up above the copy.
 *  The edge it uncovers fades into the dark. */
export const filmShift = (width: number) => (width >= 900 ? [0.12, 0] as const : [0, 0.16] as const)
