// The theme switch in the site header, for the sweep's tools (`--scenario theme`): the header's
// button pressed as a person presses it, which turns the theme behind glimm's band (`turnTheme` in
// src/site/theme.ts, `sweepPage` with `look: 'band'`). On a phone a finger taps it (the touch's
// pointerenter is what fetches the kit, as on a real phone); on a desktop the mouse comes onto it,
// rests there as a hand does before it clicks, and clicks. The first press on a page also fetches
// the kit, and is counted apart from the presses after it.
import { sleep } from '../lib/cdp.mjs'

/** The header's own theme button (the phone menu has one too, but only while it is open), by its label in either language (`ui.ts`). */
export const BUTTON = `document.querySelector('header button[aria-label="Toggle theme"], header button[aria-label="Temayı değiştir"]')`

/** The button's middle, in CSS px of the viewport. */
export const CENTER = `(() => { const b = ${BUTTON}.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 } })()`

/** The page is up, its fonts in, and the button there to press. */
export const READY = `!!${BUTTON} && document.fonts.status === 'loaded'`

/** How long a mouse rests on the button before it clicks (ms). */
const HOVER = 300

/**
 * One press of the button, as a finger or a mouse: `reach` is marked first (the mouse coming onto
 * it, or the finger coming down), so that what the reach sets off (the kit fetched) is in the window.
 */
export async function press(tab, { desktop }) {
  const at = await tab.evaluate(CENTER)
  await tab.evaluate(`__probe.mark('reach')`)
  if (desktop) {
    await tab.mouse('mouseMoved', at.x, at.y)
    await sleep(HOVER)
    await tab.mouse('mousePressed', at.x, at.y)
    await sleep(60)
    await tab.mouse('mouseReleased', at.x, at.y)
  } else {
    await tab.touch('touchStart', at.x, at.y)
    await sleep(60)
    await tab.touch('touchEnd')
  }
}

/** The theme on the page now. */
export const THEME = `document.documentElement.getAttribute('data-theme')`

/** One turn of the theme: the press, then the band across the screen and gone. */
export async function themeOnce(tab, { desktop }) {
  await tab.waitFor(READY)
  await tab.evaluate('__probe.start()')
  // Frames before the press, for the refresh interval.
  await sleep(1000)
  const before = await tab.evaluate(THEME)
  await press(tab, { desktop })
  try {
    await tab.waitFor(`__probe.marks.some((m) => m.name === 'wave-out')`, 30000)
  } catch (e) {
    const state = await tab.evaluate(`({ marks: __probe.marks.map((m) => m.name).join(' '), theme: ${THEME}, sweep: document.documentElement.hasAttribute('data-sweep') })`).catch(() => null)
    console.error(`\nno turn: ${JSON.stringify(state)}`)
    throw e
  }
  // And what the page does once the band has gone (the glass takes the pictures it put off).
  await sleep(1200)
  const after = await tab.evaluate(THEME)
  if (after === before) throw new Error(`the theme did not change (${before})`)
  return tab.evaluate('__probe.dump()')
}
