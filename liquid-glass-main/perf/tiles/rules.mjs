// The rules of the docs index's tiles when the landing page's slide opens it (src/site/component-grid.tsx):
//   - no frame with a tile on the screen without its demo;
//   - never a tile's demo before the demos of the tiles above it;
//   - the heights at the end are the server page's (/docs loaded as it is, every demo put up at once).
// Every frame of the docs index is checked (a rAF loop of the page's own), on the phone profile
// (perf/lib/cdp.mjs, PHONE; --desktop: 1440 × 900 at 2, the processor not slowed).
//
//   node perf/tiles/rules.mjs <url>                 # the slide, then nothing
//   node perf/tiles/rules.mjs <url> --jump          # and a jump to the bottom as soon as the sweep is over
//   node perf/tiles/rules.mjs <url> --jump --mid    # a jump to the middle
//   node perf/tiles/rules.mjs <url> --desktop
//
// Exits with 1 when a rule is broken. Frames are main-thread frames: what the compositor shows of a
// fling between two of them is not seen here.
import { needWebSocket, launch, openTab, sleep } from '../lib/cdp.mjs'
needWebSocket()

const url = process.argv[2]?.replace(/\/$/, '')
if (!url?.startsWith('http')) throw new Error('usage: rules.mjs <url> [--jump [--mid]] [--desktop]')
const jump = process.argv.includes('--jump')
const desktop = process.argv.includes('--desktop')
const TILES = `[...document.querySelectorAll('article.group\\\\/tile')]`
const PROBE = `(() => {
  const log = []; window.__frames = log
  const tick = () => {
    const st = ${TILES}.map((a) => a.firstElementChild)
    if (st.length) {
      // (A demo put up held, data-held, its stage at content-visibility: auto, is not shown: below the screen it is not drawn.)
      const shown = st.map((s) => !!s.firstElementChild && !s.hasAttribute('data-held'))
      const emptyOnScreen = st.map((s, i) => { const r = s.getBoundingClientRect(); return !shown[i] && r.bottom > 0 && r.top < innerHeight ? i : -1 }).filter((i) => i >= 0)
      const order = shown.indexOf(false) < 0 || shown.slice(shown.indexOf(false)).every((x) => !x)
      log.push({ t: Math.round(performance.now()), sweep: document.documentElement.hasAttribute('data-sweep'), y: Math.round(scrollY), shown: shown.filter(Boolean).length, emptyOnScreen, order })
    }
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
})()`
const size = (tab) => (desktop ? tab.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 2, mobile: false }) : null)

const browser = await launch()
let broken = false
try {
  const tab = await openTab(browser, desktop ? { phone: null, inject: [PROBE] } : { inject: [PROBE] })
  await size(tab)
  await tab.goto(`${url}/`)
  await tab.waitFor(`!!document.querySelector(':is([data-glass-value],[role="slider"]) [data-glass-slide="thumb"]') && document.fonts.status === 'loaded'`)
  await sleep(1500)
  if (!desktop) await tab.throttle()
  await tab.evaluate(`document.querySelector(':is([data-glass-value] input,[role="slider"])').focus()`)
  await tab.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'End', code: 'End', windowsVirtualKeyCode: 35 })
  await tab.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'End', code: 'End', windowsVirtualKeyCode: 35 })
  await tab.waitFor(`location.pathname.includes('/docs') && !!document.querySelector('article')`, 30000)
  if (jump) {
    await tab.waitFor(`!document.documentElement.hasAttribute('data-sweep')`, 30000)
    await tab.evaluate(process.argv.includes('--mid') ? `scrollTo(0, 5000)` : `scrollTo(0, document.documentElement.scrollHeight)`)
  }
  await tab.waitFor(`${TILES}.every((a) => a.firstElementChild.firstElementChild && !a.firstElementChild.hasAttribute('data-held'))`, 60000)
  await sleep(1500)
  await tab.throttle(1)
  const frames = await tab.evaluate('__frames')
  const heights = await tab.evaluate(`${TILES}.map((a) => Math.round(a.getBoundingClientRect().height))`)
  const total = await tab.evaluate('document.documentElement.scrollHeight')
  const where = await tab.evaluate('location.pathname')
  const bad = frames.filter((f) => f.emptyOnScreen.length || !f.order)
  let last = -1
  const changes = frames.filter((f) => f.shown !== last && ((last = f.shown), true))
  console.log(`${frames.length} frames on the docs index; frames with an empty tile on the screen or out of order: ${bad.length}`)
  for (const b of bad.slice(0, 10)) console.log('  BAD', JSON.stringify(b))
  console.log('tiles shown, as it changed:', changes.map((f) => `${f.shown}@${f.t - frames[0].t}ms${f.sweep ? '(sweep)' : ''} y${f.y}`).join('  '))
  console.log('heights at the end:', JSON.stringify(heights), 'page', total)
  await tab.close()
  // The server's page (the one the slide opened, in its language), for the heights.
  const ssr = await openTab(browser, desktop ? { phone: null } : {})
  await size(ssr)
  await ssr.goto(`${url}${where}`)
  await sleep(3000)
  const h2 = await ssr.evaluate(`${TILES}.map((a) => Math.round(a.getBoundingClientRect().height))`)
  const total2 = await ssr.evaluate('document.documentElement.scrollHeight')
  const same = JSON.stringify(h2) === JSON.stringify(heights) && total2 === total
  console.log(`server page (${where}) heights:`, JSON.stringify(h2), 'page', total2, same ? 'SAME' : 'DIFFERENT')
  broken = bad.length > 0 || !same
  await ssr.close()
} finally {
  await browser.close()
}
process.exit(broken ? 1 : 0)
