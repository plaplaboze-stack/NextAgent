import { useSyncExternalStore } from 'react'

import { BAR } from './head-script'
import { THEME_KEY } from './i18n'

export type Theme = 'light' | 'dark'

const listeners = new Set<() => void>()
const read = (): Theme => (document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light')

/** The page theme, held on <html data-theme> (set before paint by the head script). */
export function useTheme(): [Theme, (t: Theme) => void] {
  const theme = useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    read,
    () => 'light' as Theme,
  )
  return [theme, setTheme]
}

/**
 * The switch in the header turns the theme behind a band, as glimm's "Toggle the theme" demo does
 * (glimm.dev/demos/theme, MIT): the page leans in towards the switch for 620 ms, all the way and
 * with no work to wait on (its `anticipate`), the theme changes, and a band comes down the screen
 * with the new theme behind it, the old one running into it under the band (`soft`) and the page a
 * little darker while it leans (`dusk`). It is the kit's own turn, `sweepPage`, with that demo's numbers in
 * place of the landing page's (`SWEEP`), and its two palettes: orange, red, purple and indigo on
 * the way to dark; teal, cyan, blue and indigo on the way to light (its `accentChain`, a cosine
 * fitted to the four colours run through OKLCH).
 */
const TURN = {
  // The band of that demo, not the wave the kit's other turns cross the screen with.
  look: 'band' as const,
  gather: 620,
  hold: 1,
  strike: 1,
  snap: 440,
  release: 220,
  run: 2700,
  tight: 28,
  curve: 0.12,
  alpha: 1.1,
  brightness: 1.15,
  dim: 1.15,
  swell: 0.15,
  tones: 0,
  soft: 1.2,
  dusk: 0.09,
}
const PALETTE = {
  dark: { a: [0.6845, 0.4668, 0.5485], b: [0.3523, 0.3275, 0.4449], c: [0.5, 0.5, 0.5], d: [0.8777, 0.2144, 0.525] },
  light: { a: [0.2145, 0.5587, 0.8347], b: [0.258, 0.2285, 0.173], c: [0.5, 0.5, 0.5], d: [0.3511, 0.9302, 0.6401] },
}

/** The kit's turn, fetched when the switch is first reached for (not every page has the kit loaded). */
const sweep = () => import('@/components/liquid-glass/glass-sweep')
export const warmTheme = () => void sweep().catch(() => {})

/**
 * Turns the theme from a control that was pressed. Where no turn can play (reduced motion, no
 * WebGL, no view transitions, one already on the screen) the theme is set at once, as before.
 */
export function turnTheme(t: Theme, control: Element) {
  sweep().then(
    ({ sweepFrom, sweepPage }) => {
      // (The whole reach of a lean, not one cut short of the band above the header: the lean is
      // kept under that band by `above`, and lasts too briefly to matter to it otherwise.)
      // The page leans in towards the switch itself, as in glimm's demo (`center` gives its
      // middle), not towards the top of the screen its band comes from.
      const { at, keep, above } = sweepFrom(control, 'center')
      const played = sweepPage({ at, keep, above, from: 'top', colors: null, tune: { ...TURN, palette: PALETTE[t] }, work: Promise.resolve(), change: () => setTheme(t) })
      if (!played) setTheme(t)
    },
    () => setTheme(t),
  )
}

export function setTheme(t: Theme) {
  document.documentElement.setAttribute('data-theme', t)
  document.documentElement.style.colorScheme = t
  for (const m of document.querySelectorAll('meta[name="theme-color"]')) m.setAttribute('content', BAR[t])
  try {
    localStorage.setItem(THEME_KEY, t)
  } catch {}
  listeners.forEach((l) => l())
  // The colours swap at once instead of smearing: the transitions the swap starts are finished as
  // soon as they are made, before a frame is drawn. A resize observer's first answer comes in the
  // next frame after its style and layout and before its paint, which is that moment, and the
  // browser then restyles only what was finished. A stylesheet that held every transition off did
  // the same, but taking it away again restyled the whole page a second time, two frames into the
  // turn; and working the new theme's styles out at once, to find its transitions, would do in the
  // middle of the turn's own task what the frame does anyway.
  const swap = new ResizeObserver(() => {
    swap.disconnect()
    for (const a of document.getAnimations()) if (a instanceof CSSTransition) a.finish()
  })
  swap.observe(document.documentElement)
}
