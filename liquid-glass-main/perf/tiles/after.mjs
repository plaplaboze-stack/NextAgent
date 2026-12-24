// The seconds after the sweep, on the docs index: the landing page's slide ended (End), the page
// turned to the docs by sweepPage, and then the 5 s from the wave going out (the `wave-out` mark,
// probe.js). On the phone profile (perf/lib/cdp.mjs, PHONE), a production build each side.
//
// Since 3.0.6 the docs index puts the demos of the tiles below the screen up after the turn, one
// at a time while the browser is idle (src/site/component-grid.tsx): this is where they come.
//
//   node perf/tiles/after.mjs --url <new> --vs <old> --rounds 5                  # taps, old against new
//   node perf/tiles/after.mjs --url <a> --vs <a> --rounds 5                      # the same build against itself: the noise
//   node perf/tiles/after.mjs --url <a> --vs <b> --scenario fling --at 300       # a fling 300 ms after the wave
//   node perf/tiles/after.mjs --url <a> --off pump --rounds 5                    # a suspect switched off (switches.mjs)
//   node perf/tiles/after.mjs --url <a> --trace                                  # and what Chrome did in the window
//   node perf/tiles/after.mjs --url <new> --vs <old> --repeat                    # a repeat: the page turned once, back, and again
//
// --repeat measures the second turn of a page: the first is played unmeasured (every demo shown, and
// a second more), then the back button, then the slide again. What a demo puts up the first time (UI
// SDK's styles, three.js's renderer) is there by then.
// Scenarios. taps (default): a finger taps the page's title (nothing there answers it) at 0.3, 1,
// 2, 3 and 4 s after the wave; per tap the input delay (the event's time stamp to its handler) and
// the time to the frame after it (Event Timing's own figure is kept in the JSON, `paint`, but on a
// page that draws nothing new it waits for whatever paints next, seconds later). fling: one fling up
// the page with a finger (Input.synthesizeScrollGesture, the fling let go on) at --at ms after the
// wave; how long before the page has moved (seen from the main thread: an upper bound), and the
// frames while it runs.
//
// Per run, over the window: late frames (more than 1.5 refresh intervals apart, a rAF loop of the
// probe's), the longest, long animation frames (count, longest, their time, the script time that
// blocked), pictures of the page (createRange, as probe.js counts them in a build), uploads (count,
// MB), and when each tile's demo came. --out writes it all as JSON.
import { CATEGORIES, needWebSocket, launch, openTab, sleep, trace } from '../lib/cdp.mjs'
needWebSocket()
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { median, profileOf, traceOf } from '../sweep/analyze.mjs'
import { SWITCHES } from './switches.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const PROBE = readFileSync(path.join(here, '../sweep/probe.js'), 'utf8')

const args = process.argv.slice(2)
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`)
  return i < 0 ? fallback : args[i + 1]
}
const flag = (name) => args.includes(`--${name}`)
const url = opt('url', 'http://127.0.0.1:5206').replace(/\/$/, '')
const vs = opt('vs', null)?.replace(/\/$/, '')
const rounds = Number(opt('rounds', vs ? 5 : 1))
const scenario = opt('scenario', 'taps')
const at = Number(opt('at', 300))
const off = opt('off', null)
const offVs = opt('off-vs', null)
const out = opt('out', null)
const withProfile = flag('profile')
/** And, per long layout or style pass, what marked it (Chrome's invalidation tracking: slows the page, its timings mean nothing). */
const withInvalidations = flag('invalidations')
/** Writes each run's raw trace and its window, for a closer look: <prefix>-<side><round>.json. */
const saveTrace = opt('save-trace', null)
const withTrace = flag('trace') || withProfile || withInvalidations || !!saveTrace
const repeat = flag('repeat')
const WINDOW = 5000
const TAPS = [300, 1000, 2000, 3000, 4000]

/** Beside probe.js: the taps' timings, the finger of a fling, scrollY and the tiles' demos per frame. */
const EXTRA = `(() => {
  const X = { pointer: [], events: [], touch: [], frames: [], tiles: [], sheets: [] }
  window.__after = X
  // Style sheets added to or rewritten in <head> (UI SDK's own, the kit's hoisted ones), and
  // properties registered from script: each is a pass over the whole page.
  const reg = CSS.registerProperty?.bind(CSS)
  if (reg) CSS.registerProperty = (d) => (X.sheets.push([performance.now(), 'property ' + d.name]), reg(d))
  const name = (n) => n.id || n.dataset?.href || n.getAttribute?.('href') || n.nodeName
  const sheets = new MutationObserver((list) => {
    for (const m of list) {
      const t = performance.now()
      if (m.type === 'childList') for (const n of m.addedNodes) if (n.nodeName === 'STYLE' || n.nodeName === 'LINK') X.sheets.push([t, 'add ' + name(n) + (/@layer/.test(n.textContent) ? ' (@layer)' : '')])
      if (m.type === 'characterData' || (m.type === 'childList' && m.target.nodeName === 'STYLE')) { const el = m.target.nodeName === 'STYLE' ? m.target : m.target.parentElement; X.sheets.push([t, 'rewrite ' + name(el) + (/@layer/.test(el.textContent) ? ' (@layer)' : '')]) }
    }
  })
  // (Only <head>, once there is one: the rest of the page is not watched.)
  addEventListener('DOMContentLoaded', () => sheets.observe(document.head, { childList: true, subtree: true, characterData: true }))
  // A tap's input delay (its time stamp to its handler), and the time to the frame after it (a frame
  // and a task: what the finger waits for before the screen can answer it).
  addEventListener('pointerdown', (e) => {
    const p = { t: e.timeStamp, delay: performance.now() - e.timeStamp }
    X.pointer.push(p)
    requestAnimationFrame(() => setTimeout(() => (p.frame = performance.now() - e.timeStamp)))
  }, { capture: true, passive: true })
  addEventListener('touchstart', (e) => X.touch.push({ t: e.timeStamp, delay: performance.now() - e.timeStamp }), { capture: true, passive: true })
  try {
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) X.events.push({ name: e.name, t: e.startTime, in: e.processingStart - e.startTime, run: e.processingEnd - e.processingStart, ms: e.duration, id: e.interactionId })
    }).observe({ type: 'event', durationThreshold: 16, buffered: true })
  } catch {}
  let shown = -1
  const tick = (t) => {
    const stages = document.querySelectorAll('article.group\\\\/tile > div:first-child')
    // (A demo put up held, data-held, its stage at content-visibility: auto, is not shown: below the screen it is not drawn.)
    let n = 0, h = 0
    for (const s of stages) if (s.firstElementChild) s.hasAttribute('data-held') ? h++ : n++
    if (n * 100 + h !== shown) X.tiles.push([t, n, stages.length, h]), (shown = n * 100 + h)
    X.frames.push([t, scrollY])
    if (X.frames.length > 4000) X.frames.splice(0, 1000)
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
})()`

const sleepUntil = (when) => sleep(Math.max(0, when - Date.now()))

async function runOnce(base, offName, tag) {
  const browser = await launch()
  try {
    const patch = []
    if (offName) {
      const sw = SWITCHES[offName]
      if (!sw) throw new Error(`no switch ${offName}: ${Object.keys(SWITCHES).join(', ')}`)
      patch.push(...sw)
    }
    const tab = await openTab(browser, { inject: [PROBE, EXTRA], patch })
    await tab.goto(`${base}/`)
    await tab.waitFor(`!!document.querySelector(':is([data-glass-value],[role="slider"]) [data-glass-slide="thumb"]') && document.fonts.status === 'loaded'`)
    // The entrance plays once a session (2.8 s); then the page is still.
    await sleep(3500)
    await tab.throttle()
    await sleep(1500)
    if (repeat) {
      // The first turn, not measured: every demo shown, a second more, and back.
      await tab.evaluate(`document.querySelector(':is([data-glass-value] input,[role="slider"])').focus()`)
      await tab.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'End', code: 'End', windowsVirtualKeyCode: 35 })
      await tab.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'End', code: 'End', windowsVirtualKeyCode: 35 })
      const T = `[...document.querySelectorAll('article.group\\\\/tile > div:first-child')]`
      await tab.waitFor(`location.pathname.includes('/docs') && !document.documentElement.hasAttribute('data-sweep') && ${T}.length > 0 && ${T}.every((s) => s.firstElementChild && !s.hasAttribute('data-held'))`, 90000)
      await sleep(1000)
      await tab.evaluate('history.back()')
      await tab.waitFor(`!location.pathname.includes('/docs') && !!document.querySelector(':is([data-glass-value],[role="slider"]) [data-glass-slide="thumb"]')`, 30000)
      await sleep(3000)
    }
    const body = async () => {
      await tab.evaluate('__probe.start()')
      await sleep(600)
      // The slide ended from the keyboard. On a slowed page the key is now and then not taken (the
      // slide has not got the focus yet): it is pressed again. Nothing has started then.
      let t0
      for (let attempt = 1; ; attempt++) {
        t0 = await tab.evaluate(`document.querySelector(':is([data-glass-value] input,[role="slider"])').focus(), performance.now()`)
        await tab.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'End', code: 'End', windowsVirtualKeyCode: 35 })
        await tab.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'End', code: 'End', windowsVirtualKeyCode: 35 })
        const taken = await tab.waitFor(`__probe.marks.some((m) => m.name === 'lean-in') || Number(((s) => s?.getAttribute('data-glass-value') ?? s?.getAttribute('aria-valuenow'))(document.querySelector(':is([data-glass-value],[role="slider"])'))) > 0`, 4000).catch(() => false)
        if (taken) break
        if (attempt >= 4) throw new Error('the slide never took the key')
        process.stdout.write(' (key not taken, again)')
        await sleep(800)
      }
      await tab.waitFor(`__probe.marks.some((m) => m.name === 'wave-out')`, 60000)
      // The page's clock against this one: nothing is asked of the page again until the window is over.
      const s = await tab.evaluate(`(() => {
        const h = document.querySelector('main h1')?.getBoundingClientRect()
        return { out: __probe.marks.find((m) => m.name === 'wave-out').t, now: performance.now(), title: h ? { x: h.left + h.width / 2, y: h.top + h.height / 2 } : null, path: location.pathname }
      })()`)
      const nodeOut = Date.now() - (s.now - s.out)
      if (scenario === 'taps') {
        if (!s.title) throw new Error('no title to tap')
        for (const ms of TAPS) {
          await sleepUntil(nodeOut + ms)
          await tab.touch('touchStart', s.title.x, s.title.y)
          await sleep(40)
          await tab.touch('touchEnd')
        }
      } else if (scenario === 'fling') {
        await sleepUntil(nodeOut + at)
        // (Now and then Chrome never answers a gesture: the run goes on without waiting for it.)
        await Promise.race([tab.send('Input.synthesizeScrollGesture', { x: 196, y: 600, yDistance: -600, speed: 3000, gestureSourceType: 'touch', preventFling: false }), sleep(10000)])
      }
      await sleepUntil(nodeOut + WINDOW + 400)
      // What was fetched from a second before the wave went out (a demo's code, a font).
      const fetched = await tab.evaluate(`performance.getEntriesByType('resource').filter((e) => e.startTime > ${s.out} - 1000).map((e) => [e.name.split('/').pop().split('?')[0].slice(0, 48), Math.round(e.startTime - ${s.out}), Math.round(e.responseEnd - ${s.out}), e.initiatorType])`)
      return { ...s, t0, fetched, dump: await tab.evaluate('__probe.dump()'), extra: await tab.evaluate('__after') }
    }
    let r
    let traced = null
    if (withTrace) {
      const t = await trace(tab, body, withInvalidations ? [...CATEGORIES, 'disabled-by-default-devtools.timeline.invalidationTracking'] : withProfile ? undefined : null)
      r = t.result
      const win = { after: [r.out, r.out + WINDOW] }
      traced = traceOf(t.events, r.dump, win, 12)?.after ?? null
      if (withProfile && traced) traced.profile = profileOf(t.events, r.dump, win.after, 20)
      if (withInvalidations && traced) traced.invalidations = whyOf(t.events, r.dump, win.after)
      if (saveTrace) writeFileSync(`${saveTrace}-${tag}.json`, JSON.stringify({ window: win.after, sync: r.dump.sync, tiles: r.extra.tiles, events: t.events }))
    } else r = await body()
    for (const [file, n] of tab.applied) if (!n) throw new Error(`patch ${file} never applied`)
    if (offName && !tab.applied.size) throw new Error(`the switch ${offName} was never applied`)
    const heights = await tab.evaluate(`[...document.querySelectorAll('article.group\\\\/tile')].map((a) => Math.round(a.getBoundingClientRect().height))`)
    await tab.close()
    return { ...stats(r), heights, trace: traced }
  } finally {
    await browser.close()
  }
}

/** Each layout or style pass of 30 ms and more in the window, and what marked the page for it since the pass before. */
function whyOf(events, dump, [from, to]) {
  const sync = events.find((e) => e.name === 'TimeStamp' && e.args?.data?.message === '__probe_sync')
  const offset = sync.ts / 1000 - dump.sync
  const names = new Map()
  for (const e of events) if (e.ph === 'M' && e.name === 'thread_name') names.set(`${e.pid}:${e.tid}`, e.args.name)
  const main = [...names].find(([k, n]) => k.startsWith(`${sync.pid}:`) && n === 'CrRendererMain')?.[0]
  const onMain = (e) => `${e.pid}:${e.tid}` === main
  const lo = (from + offset) * 1000
  const hi = (to + offset) * 1000
  const passes = events.filter((e) => onMain(e) && e.ph === 'X' && (e.name === 'Layout' || e.name === 'UpdateLayoutTree') && e.ts >= lo && e.ts <= hi).sort((a, b) => a.ts - b.ts)
  const tracked = events.filter((e) => onMain(e) && /InvalidationTracking$/.test(e.name) && e.ts >= lo - 2e5 && e.ts <= hi)
  const out = []
  const last = { Layout: lo - 2e5, UpdateLayoutTree: lo - 2e5 }
  for (const p of passes) {
    if (p.dur >= 30000) {
      const kind = p.name === 'Layout' ? /^Layout/ : /^(Style|ScheduleStyle)/
      const why = new Map()
      for (const e of tracked) {
        if (e.ts < last[p.name] || e.ts > p.ts || !kind.test(e.name)) continue
        const d = e.args?.data ?? {}
        const key = [e.name.replace('InvalidationTracking', ''), d.reason ?? d.invalidationSet?.type ?? '', String(d.changedAttribute ?? d.changedClass ?? d.changedId ?? d.changedPseudo ?? '').slice(0, 60)].filter(Boolean).join(' · ')
        const row = why.get(key) ?? { n: 0, nodes: new Set() }
        row.n++
        if (row.nodes.size < 4 && d.nodeName) row.nodes.add(d.nodeName.slice(0, 60))
        why.set(key, row)
      }
      out.push({ name: p.name, at: Math.round(p.ts / 1000 - offset - from), ms: Math.round(p.dur / 1000), objects: p.args?.beginData?.dirtyObjects ?? p.args?.elementCount, why: [...why].sort((a, b) => b[1].n - a[1].n).slice(0, 8).map(([k, v]) => `${v.n}x ${k}${v.nodes.size ? ` (${[...v.nodes].join(', ')})` : ''}`) })
    }
    last[p.name] = p.ts + p.dur
  }
  return out
}

/** The numbers of one run. */
function stats({ out: o, t0, dump, extra, path: where, fetched }) {
  const vsync = median(dump.frames.filter((f) => f.ts + f.gap < t0).map((f) => f.gap)) || 1000 / 60
  const [from, to] = [o, o + WINDOW]
  const frames = dump.frames.filter((f) => f.ts < to && f.ts + f.gap > from)
  const late = frames.filter((f) => f.gap > 1.5 * vsync)
  const loaf = dump.loaf.filter((l) => l.t < to && l.t + l.ms > from)
  const scripts = new Map()
  for (const l of loaf) for (const s of l.scripts) scripts.set(s.who, (scripts.get(s.who) ?? 0) + s.ms)
  const r = {
    path: where,
    vsync,
    frames: frames.length,
    late: late.length,
    longest: Math.round(Math.max(0, ...frames.map((f) => f.gap))),
    jank: Math.round(frames.reduce((a, f) => a + Math.max(0, f.gap - vsync), 0)),
    loaf: loaf.length,
    loafMax: Math.round(Math.max(0, ...loaf.map((l) => l.ms))),
    loafMs: Math.round(loaf.reduce((a, l) => a + l.ms, 0)),
    blocking: Math.round(loaf.reduce((a, l) => a + (l.blocking ?? 0), 0)),
    dd: frames.reduce((a, f) => a + f.dd, 0),
    tex: frames.reduce((a, f) => a + f.tex, 0),
    texMB: +(frames.reduce((a, f) => a + f.texBytes, 0) / 1e6).toFixed(1),
    compile: frames.reduce((a, f) => a + f.compile, 0),
    topScripts: [...scripts].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([w, ms]) => `${Math.round(ms)} ${w}`),
    strip: frames.map((f) => { const m = Math.round(f.gap / vsync) - 1; return m <= 0 ? '·' : m > 9 ? '#' : String(m) }).join(''),
    // [ms after the wave, tiles with their demo shown, tiles, demos put up held]
    tiles: extra.tiles.filter(([t]) => t >= t0).map(([t, n, of, h]) => [Math.round(t - o), n, of, h]),
    // The long animation frames of the window, the longest first: when, how long, and their scripts.
    long: loaf
      .sort((a, b) => b.ms - a.ms)
      .slice(0, 8)
      .map((l) => ({ at: Math.round(l.t - o), ms: Math.round(l.ms), blocking: Math.round(l.blocking ?? 0), render: Math.round(l.render), style: Math.round(l.style), scripts: l.scripts.filter((s) => s.ms >= 5).slice(0, 5) })),
    // Fonts fetched in the window (a font that arrives lays out again all the text set in it).
    fetched,
    // [ms after the wave, what]: style sheets added or rewritten, properties registered.
    sheets: extra.sheets.filter(([t]) => t >= o - 500 && t < to).map(([t, w]) => [Math.round(t - o), w]),
  }
  const all = extra.tiles.find(([t, n, of]) => t >= t0 && of && n === of)
  r.allShownAt = all ? Math.round(all[0] - o) : null
  if (scenario === 'taps') {
    r.taps = TAPS.map((ms) => {
      const p = extra.pointer.find((x) => x.t >= o + ms - 50 && x.t < o + ms + 900)
      if (!p) return { at: ms, missed: true }
      const ev = extra.events.filter((e) => e.t >= p.t - 5 && e.t < p.t + 400 && /pointer|click|touch|mouse/.test(e.name))
      return { at: Math.round(p.t - o), delay: Math.round(p.delay), frame: Math.round(p.frame ?? 0), paint: Math.round(Math.max(0, ...ev.map((e) => e.ms))) }
    })
  } else if (scenario === 'fling') {
    const touch = extra.touch.find((x) => x.t >= o)
    if (touch) {
      const y0 = extra.frames.find(([t]) => t >= touch.t)?.[1] ?? 0
      const moved = extra.frames.find(([t, y]) => t >= touch.t && y !== y0)
      const fl = dump.frames.filter((f) => f.ts >= touch.t && f.ts < touch.t + 1500)
      r.fling = {
        at: Math.round(touch.t - o),
        touchDelay: Math.round(touch.delay),
        movedAfter: moved ? Math.round(moved[0] - touch.t) : null,
        late: fl.filter((f) => f.gap > 1.5 * vsync).length,
        longest: Math.round(Math.max(0, ...fl.map((f) => f.gap))),
        distance: Math.round((extra.frames.at(-1)?.[1] ?? 0) - y0),
      }
    }
  }
  return r
}

const results = { url, vs, rounds, scenario, at, off, offVs, a: [], b: [] }
for (let r = 0; r < rounds; r++) {
  const order = vs ? (r % 2 ? ['b', 'a'] : ['a', 'b']) : ['a']
  for (const side of order) {
    const base = side === 'a' ? url : vs
    process.stdout.write(`\rround ${r + 1}/${rounds} ${side === 'a' ? 'A' : 'B'} ${base}        `)
    // (A run that never turned, or gave nothing in four minutes (a browser that stopped answering),
    // is run again in a fresh browser, twice at most, and said.)
    for (let attempt = 1; ; attempt++) {
      try {
        const run = runOnce(base, side === 'a' ? off : offVs, `${side}${r + 1}`)
        run.catch(() => {})
        let timer
        const limit = new Promise((_, no) => (timer = setTimeout(() => no(new Error('no result in four minutes')), 240000)))
        try {
          results[side].push(await Promise.race([run, limit]))
        } finally {
          clearTimeout(timer)
        }
        break
      } catch (e) {
        if (attempt >= 3 || /patch|switch/.test(e.message)) throw e
        process.stdout.write(` (run failed: ${e.message.slice(0, 80)}; again)`)
        results.retries = (results.retries ?? 0) + 1
      }
    }
  }
}
process.stdout.write('\n')

const fmt = (v) => (v == null ? '-' : Number.isInteger(v) ? String(v) : v.toFixed(1))
const mw = (xs) => (xs = xs.filter((x) => x != null)).length ? `${fmt(median(xs))}/${fmt(Math.max(...xs))}` : '-'
const KEYS = ['late', 'longest', 'jank', 'loaf', 'loafMax', 'loafMs', 'blocking', 'dd', 'tex', 'texMB', 'compile', 'allShownAt']
function table(label, runs) {
  const lines = [`\n${label} · ${scenario}${scenario === 'fling' ? ` at ${at} ms` : ''}${repeat ? ' · a repeat' : ' · the first turn'} · ${runs.length} runs · 5 s from the wave going out · vsync ${fmt(median(runs.map((r) => r.vsync)))} ms`]
  lines.push(KEYS.map((k) => k.padStart(11)).join(''))
  lines.push(KEYS.map((k) => mw(runs.map((r) => r[k])).padStart(11)).join(''))
  if (scenario === 'taps')
    for (const [i, ms] of TAPS.entries()) {
      const t = runs.map((r) => r.taps[i])
      lines.push(`   tap at ${String(ms).padStart(4)} ms: input delay ${mw(t.map((x) => x.delay))} ms · to the frame after it ${mw(t.map((x) => x.frame))} ms · missed ${t.filter((x) => x.missed).length}`)
    }
  if (scenario === 'fling') {
    const f = runs.map((r) => r.fling ?? {})
    lines.push(`   fling: the finger's delay ${mw(f.map((x) => x.touchDelay))} · the page seen moving after ${mw(f.map((x) => x.movedAfter))} ms · late frames in its 1.5 s ${mw(f.map((x) => x.late))} · longest ${mw(f.map((x) => x.longest))} · distance ${mw(f.map((x) => x.distance))} px`)
  }
  lines.push(`   strips: ${runs.map((r) => r.strip).join('  ')}`)
  lines.push(`   top scripts in long frames (first run): ${JSON.stringify(runs[0].topScripts)}`)
  lines.push(`   longest frames (first run): ${runs[0].long.slice(0, 5).map((l) => `${l.ms} ms at ${l.at} (render ${l.render}, style+layout ${l.style}; ${l.scripts.map((x) => `${x.ms} ${x.who}`).join(', ')})`).join(' · ')}`)
  lines.push(`   fetched from a second before the wave (first run: name, start, end, by): ${JSON.stringify(runs[0].fetched)}`)
  lines.push(`   sheets and properties (first run, ms after the wave): ${runs[0].sheets.map(([t, w]) => `${t} ${w}`).join(' · ')}`)
  lines.push(`   tiles with their demo, as it changed (first run, ms after the wave): ${runs[0].tiles.map(([t, n, , h]) => `${n}${h ? `(+${h} held)` : ''}@${t}`).join(' ')}`)
  const pages = new Set(runs.map((r) => r.path))
  lines.push(`   page: ${[...pages].join(', ')} · heights at the end the same in every run: ${new Set(runs.map((r) => JSON.stringify(r.heights))).size === 1}`)
  return lines.join('\n')
}
console.log(table(`A ${url}${off ? ` (off: ${off})` : ''}`, results.a))
if (vs) console.log(table(`B ${vs}${offVs ? ` (off: ${offVs})` : ''}`, results.b))
if (withTrace)
  for (const side of vs ? ['a', 'b'] : ['a']) {
    const t = results[side][0].trace
    console.log(`\ntrace ${side.toUpperCase()} (first run) · main thread, ms by event: ${JSON.stringify(t?.main)}`)
    console.log(`  steps: ${JSON.stringify(t?.steps)} · style passes: ${JSON.stringify(t?.stylePasses)}`)
    console.log(`  longest passes: ${JSON.stringify(t?.passes)}`)
    console.log(`  gpu: ${JSON.stringify(t?.gpu?.slice(0, 6))}`)
    if (t?.profile) console.log(`  profile: ${JSON.stringify(t.profile, null, 1)}`)
    if (t?.invalidations) console.log(`  long passes and what made them: ${JSON.stringify(t.invalidations, null, 1)}`)
  }
if (out) writeFileSync(out, JSON.stringify(results, null, 1))
