// Spotting weak devices, so heavy effects can draw at lower resolution there. The design stays the same.
type Nav = Navigator & { deviceMemory?: number; connection?: { saveData?: boolean; effectiveType?: string } }
const nav = (typeof navigator !== 'undefined' ? navigator : {}) as Nav

/** Data saver on, or a slow 2G/3G connection. */
export const saveData = (): boolean => !!nav.connection?.saveData || /(^|-)(2g|3g)$/.test(nav.connection?.effectiveType ?? '')

/** 2 GB of memory or less (3 GB phones report 2), 2 CPU cores or fewer, or saving data: budget phones and very old PCs. */
export const lowEnd: boolean = (nav.deviceMemory ?? 8) <= 2 || (nav.hardwareConcurrency ?? 8) <= 2 || saveData()

/** Canvas pixel ratio: sharp on capable screens, 1 on weak devices (a quarter of the pixels to fill on a 2x phone). */
export const canvasDpr = (max: number) => (lowEnd ? 1 : Math.min(window.devicePixelRatio || 1, max))
