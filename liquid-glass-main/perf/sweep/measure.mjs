// The sweep on a phone, measured: the landing page's slide pulled to the end with a finger, the
// page turned to the docs, then back and the same again (the first trigger and a repeat are
// counted apart). Real clocks, the processor slowed six times (perf/lib/cdp.mjs, PHONE).
//
//   node perf/sweep/measure.mjs --url http://127.0.0.1:5180
//   node perf/sweep/measure.mjs --url <new> --vs <old> --rounds 5            # alternating, old against new
//   node perf/sweep/measure.mjs --url <a> --vs <a> --rounds 5                # the same code against itself: the noise
//   node perf/sweep/measure.mjs --url <a> --scenario moving                  # something moves behind the lean
//   node perf/sweep/measure.mjs --url <a> --off take --rounds 3              # a suspect switched off (see switches.mjs)
//   node perf/sweep/measure.mjs --url <a> --trace                            # and what Chrome did, per window
//   node perf/sweep/measure.mjs --url <a> --profile --profile-window pull    # the main thread by function, while the slide is pulled
//   node perf/sweep/measure.mjs --url <a> --profile --save-trace /tmp/t/a    # traces kept for freeze.mjs
//   node perf/sweep/measure.mjs --url <a> --scenario theme --page /docs      # the header's theme switch (theme.mjs)
//   node perf/sweep/measure.mjs --url <a> --scenario theme --desktop         # on a laptop (DESKTOP in perf/lib/cdp.mjs)
//
// Prints a table per window; --out writes every number (and the frame strips) as JSON.
import { CATEGORIES, DESKTOP, PHONE, needWebSocket, connect, launch, openTab, sleep, trace } from '../lib/cdp.mjs'
needWebSocket()
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { analyze, invalidationsOf, median, profileOf, traceOf, windowsOf } from './analyze.mjs'
import { SWITCHES } from './switches.mjs'
import { READY, themeOnce } from './theme.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const PROBE = readFileSync(path.join(here, 'probe.js'), 'utf8')

const args = process.argv.slice(2)
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`)
  return i < 0 ? fallback : args[i + 1]
}
const flag = (name) => args.includes(`--${name}`)
const url = opt('url', 'http://127.0.0.1:5180').replace(/\/$/, '')
const vs = opt('vs', null)?.replace(/\/$/, '')
const rounds = Number(opt('rounds', vs ? 5 : 1))
const scenario = opt('scenario', 'landing')
/** The theme switch: which page it is pressed on (the slide's scenarios are always on the landing page). */
const page = opt('page', '/')
/** A laptop's profile in place of the phone's (no throttling, a mouse). */
const desktop = flag('desktop')
const theme = scenario === 'theme'
const off = opt('off', null)
const offVs = opt('off-vs', null)
const out = opt('out', null)
const withProfile = flag('profile')
/** The window the profile is cut to (`--profile-window pull`: the finger on the slide); the turn's burst by default. */
const profileWindow = opt('profile-window', 'burst')
/** And, per long style pass, the invalidations that made it (Chrome's invalidation tracking: slows the page, numbers only for the cause). */
const withInvalidations = flag('invalidations')
/** The renderer's own events of each traced trigger, kept for a closer look: `<prefix>-<side><round>-<trigger>.json` ({ dump, events }), for freeze.mjs. */
const saveTrace = opt('save-trace', null)
const withTrace = flag('trace') || withProfile || withInvalidations || !!saveTrace
const repeats = Number(opt('repeats', 1))
/** A production build: its code is bundled, so the pictures of the page are counted (createRange), not timed. */
const prod = flag('prod')
/** A real phone, its Chrome forwarded to this port (adb): no emulation and no throttling, the phone is the phone. */
const device = opt('device', null)

/** Times the picture of the page: dom-snapshot.ts as served, its drawDom wrapped. Measuring only. */
const TIMED_DRAWDOM = {
  file: 'dom-snapshot.ts',
  replace: [
    ['export function drawDom(ctx, root, options) {', 'function __drawDomInner(ctx, root, options) {'],
    [
      '//# sourceMappingURL=',
      'export function drawDom(ctx, root, options) { const t = performance.now(); try { return __drawDomInner(ctx, root, options) } finally { window.__probe?.drawDom(performance.now() - t, new Error().stack, options) } }\n//# sourceMappingURL=',
    ],
  ],
}

/** Something that moves by itself behind the lean, near the slide: the lean takes its picture again every 120 ms. */
const MOVING = `(() => {
  const s = document.querySelector(':is([data-glass-value],[role="slider"])').getBoundingClientRect()
  const el = document.createElement('div')
  el.id = '__moving'
  el.style.cssText = 'position:absolute;left:' + (s.left + 20) + 'px;top:' + (s.top + scrollY - 150) + 'px;width:80px;height:80px;border-radius:40px;background:#2f6bff;z-index:0'
  document.body.appendChild(el)
  el.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(200px)' }], { duration: 900, iterations: Infinity, direction: 'alternate' })
})()`

const ease = (t) => t * t * (3 - 2 * t)

/** Where the thumb is, once it has stood still for a moment (the slide's idle nudge moves it every 4.2 s). */
export const THUMB_AT_REST = `(async () => {
  const s = document.querySelector(':is([data-glass-value],[role="slider"])')
  const t = s.querySelector('[data-glass-slide="thumb"]')
  let last = null
  for (let i = 0; i < 100; i++) {
    const b = t.getBoundingClientRect()
    if (last && Math.abs(b.left - last.left) < 0.3) break
    last = b
    await new Promise((r) => setTimeout(r, 90))
  }
  const a = s.getBoundingClientRect(), b = t.getBoundingClientRect()
  return { x0: b.left + b.width / 2, y: b.top + b.height / 2, x1: a.right - 6 }
})()`

/** Pull the slide to its end with a finger, and wait for the page to have turned. */
async function slideOnce(tab) {
  await tab.waitFor(`!!document.querySelector(':is([data-glass-value],[role="slider"]) [data-glass-slide="thumb"]') && document.fonts.status === 'loaded'`)
  await sleep(scenario === 'moving' ? 600 : 0)
  if (scenario === 'moving') await tab.evaluate(MOVING)
  // A scripted touch on a slowed page is now and then not taken by the slide (its pointer capture
  // does not hold, and nothing moves): the drag is tried again. Nothing has started then.
  for (let attempt = 1; ; attempt++) {
    await tab.evaluate('__probe.start()')
    await sleep(1000)
    // The thumb at rest: the slide nudges it now and then, and a press that misses it starts nothing.
    const g = await tab.evaluate(THUMB_AT_REST)
    await tab.touch('touchStart', g.x0, g.y)
    const steps = 32
    for (let i = 1; i <= steps; i++) {
      await tab.touch('touchMove', g.x0 + (g.x1 - g.x0) * ease(i / steps), g.y)
      await sleep(22)
    }
    await sleep(150)
    await tab.touch('touchEnd')
    const moved = await tab.evaluate(`__probe.marks.some((m) => m.name === 'lean-in') || Number(((s) => s?.getAttribute('data-glass-value') ?? s?.getAttribute('aria-valuenow'))(document.querySelector(':is([data-glass-value],[role="slider"])'))) > 0`)
    if (moved) break
    if (attempt >= 6) throw new Error('the slide never took the touch')
    process.stdout.write(` (touch not taken, again)`)
    await sleep(1000)
  }
  try {
    await tab.waitFor(`__probe.marks.some((m) => m.name === 'wave-out')`, 40000)
  } catch (e) {
    const state = await tab.evaluate(`({ marks: __probe.marks.map((m) => m.name).join(' '), path: location.pathname, value: ((s) => s?.getAttribute('data-glass-value') ?? s?.getAttribute('aria-valuenow'))(document.querySelector(':is([data-glass-value],[role="slider"])')), sweep: document.documentElement.hasAttribute('data-sweep'), canvases: document.querySelectorAll('canvas[data-sweep-band], canvas[data-glass-gather]').length })`).catch(() => null)
    console.error(`\nno turn: ${JSON.stringify(state)}`)
    throw e
  }
  await sleep(700)
  return tab.evaluate('__probe.dump()')
}

/** The events of the page's renderer (and the names of every thread), around one trigger. */
function keep(events, dump, file) {
  const sync = events.find((e) => e.name === 'TimeStamp' && e.args?.data?.message === '__probe_sync')
  if (!sync) return
  const [from, to] = windowsOf(dump).all
  const offset = sync.ts / 1000 - dump.sync
  const lo = (from + offset - 500) * 1000
  const hi = (to + offset + 500) * 1000
  const mine = events.filter((e) => e.ph === 'M' || e.name === 'Profile' || (e.pid === sync.pid && (e.name === 'ProfileChunk' || e === sync || (e.ts >= lo && e.ts <= hi))))
  writeFileSync(file, JSON.stringify({ dump, events: mine }))
}

let round = 0
let sideNow = 'a'

/** One run in a browser of its own: the first trigger on a fresh page, then `repeats` more after going back. */
async function runOnce(base, offName) {
  const browser = device ? await connect({ port: Number(device) }) : await launch()
  try {
    const patch = prod ? [] : [TIMED_DRAWDOM]
    if (offName) {
      const sw = SWITCHES[offName]
      if (!sw) throw new Error(`no switch ${offName}: ${Object.keys(SWITCHES).join(', ')}`)
      if (!(prod ? sw.prod : sw.dev)) throw new Error(`the switch ${offName} is for ${prod ? 'a dev server' : 'a production build (--prod)'} only`)
      patch.push(...(prod ? sw.prod : sw.dev))
    }
    const tab = await openTab(browser, { inject: [PROBE], patch, phone: device ? null : desktop ? DESKTOP : PHONE })
    await tab.goto(`${base}${theme ? page : '/'}`)
    await tab.waitFor(theme ? READY : `!!document.querySelector(':is([data-glass-value],[role="slider"])')`)
    // The entrance plays once a session (2.8 s); then the page is still.
    await sleep(3500)
    if (!device) await tab.throttle()
    await sleep(1500)
    const triggers = []
    const once = theme ? () => themeOnce(tab, { desktop }) : () => slideOnce(tab)
    for (let i = 0; i <= repeats; i++) {
      // (The theme is pressed again where it is: it turns back, and on, with the kit fetched.)
      if (i > 0 && theme) await sleep(1500)
      else if (i > 0) {
        // (A switch that keeps the page from turning leaves it where it was: it is loaded again.)
        await tab.evaluate(`location.pathname === '/' ? location.reload() : history.back()`)
        await tab.waitFor(`location.pathname === '/' && !!document.querySelector(':is([data-glass-value],[role="slider"]) [data-glass-slide="thumb"]')`)
        await sleep(3000)
      }
      let dump
      let traced = null
      if (withTrace) {
        const t = await trace(tab, once, withInvalidations ? [...CATEGORIES, 'disabled-by-default-devtools.timeline.invalidationTracking'] : withProfile ? undefined : null)
        dump = t.result
        traced = traceOf(t.events, dump, windowsOf(dump))
        if (saveTrace) keep(t.events, dump, `${saveTrace}-${sideNow}${round}-${i}.json`)
        if (withProfile && traced) traced.profile = profileOf(t.events, dump, windowsOf(dump)[profileWindow])
        if (withInvalidations && traced) traced.invalidations = invalidationsOf(t.events, dump, windowsOf(dump))
      } else dump = await once()
      const a = analyze(dump)
      a.trace = traced
      triggers.push(a)
    }
    for (const [file, n] of tab.applied) if (!n) throw new Error(`patch ${file} never applied`)
    if (!prod && !tab.applied.get('dom-snapshot.ts')) throw new Error('drawDom was not wrapped: is this a dev server? (--prod for a build)')
    await tab.close()
    return triggers
  } finally {
    await browser.close()
  }
}

const KEYS = ['late', 'longest', 'jank', 'dd', 'ddMs', 'ddSweep', 'ddLean', 'ddGlass', 'tex', 'texMB', 'mip', 'draws', 'size', 'compile', 'linkMs', 'loaf', 'loafMax']
const fmt = (v) => (Number.isInteger(v) ? String(v) : v.toFixed(1))

function table(label, runs) {
  // runs: [triggers], one per round
  const lines = []
  for (let t = 0; t < runs[0].length; t++) {
    lines.push(`\n${label} · ${t === 0 ? 'first trigger' : `repeat ${t}`} · vsync ${fmt(median(runs.map((r) => r[t].vsync)))} ms`)
    lines.push(['window', ...KEYS].map((k) => k.padStart(8)).join(''))
    for (const w of ['pull', 'wait', 'burst', 'run', 'end', 'after', 'all']) {
      const cells = KEYS.map((k) => {
        const xs = runs.map((r) => r[t].windows[w][k])
        return `${fmt(median(xs))}/${fmt(Math.max(...xs))}`.padStart(8)
      })
      lines.push([w.padStart(8), ...cells].join(''))
    }
    lines.push(`   burst strips: ${runs.map((r) => r[t].burstStrip).join('  ')}`)
  }
  return lines.join('\n')
}

const results = { url, vs, rounds, scenario, page: theme ? page : '/', profile: device ? 'device' : desktop ? 'desktop' : 'phone', off, offVs, a: [], b: [] }
for (let r = 0; r < rounds; r++) {
  round = r
  const order = vs ? (r % 2 ? ['b', 'a'] : ['a', 'b']) : ['a']
  for (const side of order) {
    sideNow = side
    const base = side === 'a' ? url : vs
    process.stdout.write(`\rround ${r + 1}/${rounds} ${side === 'a' ? 'A' : 'B'} ${base}        `)
    results[side].push(await runOnce(base, side === 'a' ? off : offVs))
  }
}
process.stdout.write('\n')
if (theme) console.log(`the theme switch on ${page}, ${results.profile}; pull is the press (from the reach to the lift), wait the lean, burst the swap, after the second past the band.`)
console.log('cells: median/worst over rounds. late: frames > 1.5 vsync apart. longest: ms. jank: ms past vsync, summed. dd: pictures of the page (sweep/lean/glass), ddMs their time. tex: uploads, texMB their size.')
console.log(table(`A ${url}${off ? ` (off: ${off})` : ''}`, results.a))
if (vs) console.log(table(`B ${vs}${offVs ? ` (off: ${offVs})` : ''}`, results.b))
if (withTrace)
  for (const side of vs ? ['a', 'b'] : ['a'])
    for (const [t, trig] of results[side][0].entries()) {
      console.log(`\ntrace ${side.toUpperCase()} ${t === 0 ? 'first' : 'repeat'} · burst main: ${JSON.stringify(trig.trace?.burst?.main)}`)
      console.log(`  burst steps: ${JSON.stringify(trig.trace?.burst?.steps)}`)
      console.log(`  burst gpu: ${JSON.stringify(trig.trace?.burst?.gpu?.slice(0, 5))}`)
      console.log(`  wait steps: ${JSON.stringify(trig.trace?.wait?.steps)}  run steps: ${JSON.stringify(trig.trace?.run?.steps)}`)
      console.log(`  style passes (count, ms, elements median / most): wait ${JSON.stringify(trig.trace?.wait?.stylePasses)} burst ${JSON.stringify(trig.trace?.burst?.stylePasses)} run ${JSON.stringify(trig.trace?.run?.stylePasses)}`)
      console.log(`  longest passes in the burst: ${JSON.stringify(trig.trace?.burst?.passes)}`)
      console.log(`  longest passes in the run: ${JSON.stringify(trig.trace?.run?.passes)}`)
      if (trig.trace?.profile) console.log(`  ${profileWindow} profile: ${JSON.stringify(trig.trace.profile, null, 1)}`)
      if (trig.trace?.invalidations) console.log(`  long style passes and what made them: ${JSON.stringify(trig.trace.invalidations, null, 1)}`)
    }
if (out) writeFileSync(out, JSON.stringify(results, null, 1))
