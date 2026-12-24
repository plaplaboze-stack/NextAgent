// What a run of the probe says: windows of the sweep, and per window the frames, the late ones,
// the pictures of the page, the uploads and the draws. With a trace, what Chrome did in them.

const median = (xs) => {
  if (!xs.length) return 0
  const s = [...xs].sort((a, b) => a - b)
  const m = s.length >> 1
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}
export { median }

/** The first mark of a name at or after `after`. */
const markOf = (dump, name, after = -Infinity) => dump.marks.find((m) => m.name === name && m.t >= after)?.t

/**
 * The windows of one trigger. pull: the finger on the slide. wait: from the finger lifted to the
 * turn (the lean while the work runs, then the blow). burst: the turn (the page's picture, the
 * transition, the new page) to a quarter of a second into the wave. run: the rest of the wave.
 * end: the frames around the end of the view transition, which comes while the wave still runs
 * (the browser lets go of its pictures of the pages, and the sweep takes off its marks). after: the
 * second after the wave (or the band) has gone, where the glass takes the pictures it put off.
 * For the theme switch, `pull` is the press: from the hand reaching for the button to the lift.
 */
export function windowsOf(dump) {
  const start = startOf(dump) ?? dump.frames[0]?.ts ?? 0
  const lift = markOf(dump, 'touchend', start) ?? markOf(dump, 'pointerup', start) ?? start
  // (The view transition's start, where the page is not marked: the `mark` switch.)
  const turn = markOf(dump, 'turn', lift) ?? markOf(dump, 'sweep-on', lift) ?? markOf(dump, 'vt-start', lift) ?? lift
  const ready = markOf(dump, 'vt-ready', turn) ?? markOf(dump, 'vt-skipped', turn) ?? turn
  const out = markOf(dump, 'wave-out', turn) ?? dump.frames.at(-1)?.ts ?? ready
  const end = markOf(dump, 'vt-end', ready) ?? markOf(dump, 'sweep-off', ready) ?? out
  return {
    pull: [start, lift],
    wait: [lift, turn],
    burst: [turn, ready + 250],
    run: [ready + 250, out],
    end: [end - 20, end + 300],
    after: [out, out + 1000],
    all: [start, out + 300],
  }
}

/** The numbers of one window: every frame that overlaps it. */
export function statsOf(dump, [from, to], vsync) {
  const late = 1.5 * vsync
  const frames = dump.frames.filter((f) => f.ts < to && f.ts + f.gap > from)
  const s = {
    frames: frames.length,
    late: 0,
    longest: 0,
    jank: 0,
    dd: 0,
    ddMs: 0,
    ddSweep: 0,
    ddLean: 0,
    ddGlass: 0,
    tex: 0,
    texMB: 0,
    mip: 0,
    draws: 0,
    size: 0,
    gbcr: 0,
    gcs: 0,
    compile: 0,
    linkMs: 0,
    script: 0,
  }
  for (const f of frames) {
    if (f.gap > late) s.late++
    s.longest = Math.max(s.longest, f.gap)
    s.jank += Math.max(0, f.gap - vsync)
    s.dd += f.dd
    s.ddMs += f.ddMs
    s.tex += f.tex
    s.texMB += f.texBytes / 1e6
    s.mip += f.mip
    s.draws += f.draws
    s.size += f.size
    s.gbcr += f.gbcr
    s.gcs += f.gcs
    s.compile += f.compile
    s.linkMs += f.linkMs
    s.script += f.script
  }
  for (const d of dump.dd) {
    if (d.t < from || d.t >= to) continue
    if (d.who === 'sweep') s.ddSweep++
    else if (d.who === 'lean') s.ddLean++
    else s.ddGlass++
  }
  const loafs = dump.loaf.filter((l) => l.t < to && l.t + l.ms > from)
  s.loaf = loafs.length
  s.loafMax = Math.max(0, ...loafs.map((l) => l.ms))
  return s
}

/** Where a trigger starts: the hand reaching for the control (`reach`, the theme switch), or the finger or the mouse coming down. */
const startOf = (dump) => markOf(dump, 'reach') ?? markOf(dump, 'touchstart') ?? markOf(dump, 'pointerdown')

/** The page's refresh interval: the median gap between frames before the finger came down. */
export function vsyncOf(dump) {
  const start = startOf(dump) ?? Infinity
  const gaps = dump.frames.filter((f) => f.ts + f.gap < start).map((f) => f.gap)
  return median(gaps) || 1000 / 60
}

/** The frames of a window as a line: one character a frame, by how late it is (· on time, 1–9 frames missed, # more). */
export function strip(dump, [from, to], vsync) {
  return dump.frames
    .filter((f) => f.ts < to && f.ts + f.gap > from)
    .map((f) => {
      const missed = Math.round(f.gap / vsync) - 1
      return missed <= 0 ? '·' : missed > 9 ? '#' : String(missed)
    })
    .join('')
}

/** One trigger: its windows, and the numbers of each. */
export function analyze(dump) {
  const vsync = vsyncOf(dump)
  const win = windowsOf(dump)
  const out = { vsync, windows: {} }
  for (const [name, w] of Object.entries(win)) out.windows[name] = { ...statsOf(dump, w, vsync), at: w }
  out.marks = dump.marks.filter((m) => m.t >= win.all[0] && m.t < win.all[1]).map((m) => [m.name, Math.round(m.t - win.burst[0])])
  out.fonts = (dump.fonts ?? []).map((f) => [f.name, Math.round(f.t - win.burst[0]), Math.round(f.end - win.burst[0])])
  out.strip = strip(dump, win.all, vsync)
  out.burstStrip = strip(dump, win.burst, vsync)
  out.order = dump.frames.filter((f) => f.ts < win.burst[1] && f.ts + f.gap > win.burst[0] - 50).map((f) => f.order || '-')
  out.loaf = dump.loaf
    .filter((l) => l.t < win.all[1] && l.t + l.ms > win.all[0])
    .sort((a, b) => b.ms - a.ms)
    .slice(0, 6)
    .map((l) => ({ at: Math.round(l.t - win.burst[0]), ms: Math.round(l.ms), render: Math.round(l.render), style: Math.round(l.style), scripts: l.scripts.filter((s) => s.ms >= 5).slice(0, 6) }))
  out.links = (dump.links ?? []).filter((l) => l.t >= win.all[0] && l.t < win.all[1]).map((l) => ({ at: Math.round(l.t - win.burst[0]), ms: Math.round(l.ms), who: l.who }))
  out.dd = dump.dd.filter((d) => d.t >= win.all[0] && d.t < win.all[1]).map((d) => ({ at: Math.round(d.t - win.burst[0]), ms: +d.ms.toFixed(1), who: d.who, px: d.px, from: d.from }))
  // The late frames of the pull (the finger on the slide), each with what it held, and the long animation frames there.
  const [p0, p1] = win.pull
  out.pullLate = dump.frames
    .filter((f) => f.ts < p1 && f.ts + f.gap > p0 && f.gap > 1.5 * vsync)
    .map((f) => ({ at: Math.round(f.ts - p0), gap: Math.round(f.gap), script: Math.round(f.script), dd: f.dd, ddMs: +f.ddMs.toFixed(1), who: f.ddWho, tex: f.tex, texMB: +(f.texBytes / 1e6).toFixed(1), compile: f.compile, linkMs: Math.round(f.linkMs), order: f.order }))
  out.pullLoaf = dump.loaf
    .filter((l) => l.t < p1 && l.t + l.ms > p0)
    .map((l) => ({ at: Math.round(l.t - p0), ms: Math.round(l.ms), render: Math.round(l.render), style: Math.round(l.style), scripts: l.scripts.filter((s) => s.ms >= 3).slice(0, 6) }))
  return out
}

/** What Chrome did in a window of a trace: time by event, on the page's main thread and in the GPU process. */
export function traceOf(events, dump, windows, top = 8) {
  const sync = events.find((e) => e.name === 'TimeStamp' && e.args?.data?.message === '__probe_sync')
  if (!sync) return null
  const offset = sync.ts / 1000 - dump.sync
  const pid = sync.pid
  const names = new Map()
  for (const e of events) if (e.ph === 'M' && e.name === 'thread_name') names.set(`${e.pid}:${e.tid}`, e.args.name)
  const procs = new Map()
  for (const e of events) if (e.ph === 'M' && e.name === 'process_name') procs.set(e.pid, e.args.name)
  const gpuPid = [...procs].find(([, n]) => /GPU/i.test(n))?.[0]
  const main = [...names].find(([k, n]) => k.startsWith(`${pid}:`) && n === 'CrRendererMain')?.[0]
  const out = {}
  for (const [wname, [from, to]] of Object.entries(windows)) {
    const lo = (from + offset) * 1000
    const hi = (to + offset) * 1000
    const sum = { main: new Map(), gpu: new Map() }
    for (const e of events) {
      if (e.ph !== 'X' || !e.dur || e.ts + e.dur < lo || e.ts > hi) continue
      const key = `${e.pid}:${e.tid}`
      const side = key === main ? 'main' : e.pid === gpuPid ? 'gpu' : null
      if (!side) continue
      const ms = (Math.min(hi, e.ts + e.dur) - Math.max(lo, e.ts)) / 1000
      sum[side].set(e.name, (sum[side].get(e.name) ?? 0) + ms)
    }
    const pick = (m) =>
      [...m]
        .sort((a, b) => b[1] - a[1])
        .slice(0, top)
        .map(([n, ms]) => [n, Math.round(ms)])
    out[wname] = { main: pick(sum.main), gpu: pick(sum.gpu) }
    // Each style and layout pass of the window, the longest first: how many elements or objects it touched.
    out[wname].passes = events
      .filter((e) => e.ph === 'X' && e.dur && `${e.pid}:${e.tid}` === main && (e.name === 'Layout' || e.name === 'UpdateLayoutTree') && e.ts + e.dur >= lo && e.ts <= hi)
      .sort((a, b) => b.dur - a.dur)
      .slice(0, 6)
      .map((e) => ({ name: e.name, at: Math.round(e.ts / 1000 - offset - from), ms: Math.round(e.dur / 1000), elements: e.args?.elementCount ?? e.args?.beginData?.dirtyObjects, of: e.args?.beginData?.totalObjects, forced: !!e.args?.beginData?.stackTrace }))
    // Every style pass of the window, in short: how many, and how many elements the middle one touched
    // (a pass that touches the whole page each frame is an invalidation that reaches too far).
    const styles = events.filter((e) => e.ph === 'X' && e.dur && `${e.pid}:${e.tid}` === main && e.name === 'UpdateLayoutTree' && e.ts + e.dur >= lo && e.ts <= hi)
    out[wname].stylePasses = { count: styles.length, ms: Math.round(styles.reduce((a, e) => a + e.dur, 0) / 1000), elements: median(styles.map((e) => e.args?.elementCount ?? 0)), most: Math.max(0, ...styles.map((e) => e.args?.elementCount ?? 0)) }
    // The rendering steps the brief asks for, by name, on the main thread.
    out[wname].steps = Object.fromEntries(['UpdateLayoutTree', 'Layout', 'PrePaint', 'Paint', 'Layerize', 'Commit', 'FunctionCall', 'v8.compile', 'ParseHTML'].map((n) => [n, Math.round(sum.main.get(n) ?? 0)]))
  }
  return out
}

/**
 * Where the main thread's time went in a window, from the trace's CPU profile (`--profile`):
 * self time by function and by file, and time by file including what it called (each file once a sample).
 */
export function profileOf(events, dump, [from, to], top = 15) {
  const sync = events.find((e) => e.name === 'TimeStamp' && e.args?.data?.message === '__probe_sync')
  if (!sync) return null
  const offset = sync.ts / 1000 - dump.sync
  const lo = (from + offset) * 1000
  const hi = (to + offset) * 1000
  const profiles = new Map()
  for (const e of events) {
    if (e.name === 'Profile' && e.pid === sync.pid) profiles.set(e.id, { t: e.args.data.startTime, nodes: new Map() })
  }
  const self = new Map()
  const fileSelf = new Map()
  const fileIncl = new Map()
  let total = 0
  for (const e of events) {
    if (e.name !== 'ProfileChunk' || e.pid !== sync.pid) continue
    const p = profiles.get(e.id)
    if (!p) continue
    const cp = e.args.data.cpuProfile ?? {}
    for (const n of cp.nodes ?? []) p.nodes.set(n.id, n)
    const deltas = e.args.data.timeDeltas ?? []
    const samples = cp.samples ?? []
    for (let i = 0; i < samples.length; i++) {
      p.t += deltas[i] ?? 0
      const next = p.t + (deltas[i + 1] ?? 0)
      if (p.t < lo || p.t > hi) continue
      const ms = Math.max(0, next - p.t) / 1000
      const node = p.nodes.get(samples[i])
      if (!node) continue
      const f = node.callFrame
      const file = (f.url || '').split('/').pop().split('?')[0] || `(${f.functionName || 'program'})`
      const key = `${f.functionName || '(anonymous)'} ${file}:${f.lineNumber + 1}`
      self.set(key, (self.get(key) ?? 0) + ms)
      fileSelf.set(file, (fileSelf.get(file) ?? 0) + ms)
      total += ms
      const seen = new Set()
      for (let n = node; n; n = p.nodes.get(n.parent)) {
        const fl = (n.callFrame.url || '').split('/').pop().split('?')[0]
        if (!fl || seen.has(fl)) continue
        seen.add(fl)
        fileIncl.set(fl, (fileIncl.get(fl) ?? 0) + ms)
      }
    }
  }
  const pick = (m) =>
    [...m]
      .sort((a, b) => b[1] - a[1])
      .slice(0, top)
      .map(([k, ms]) => [k, Math.round(ms)])
  return { total: Math.round(total), self: pick(self), fileSelf: pick(fileSelf), fileIncl: pick(fileIncl) }
}

/**
 * What made the long style passes (`--invalidations`): for each style pass over 40 ms on the main
 * thread, the invalidations Chrome recorded since the frame before it (the trace's invalidation
 * tracking), by kind, reason and what changed, the most frequent first.
 */
export function invalidationsOf(events, dump, windows, top = 8) {
  const sync = events.find((e) => e.name === 'TimeStamp' && e.args?.data?.message === '__probe_sync')
  if (!sync) return null
  const offset = sync.ts / 1000 - dump.sync
  const [from, to] = windows.all
  const lo = (from + offset) * 1000
  const hi = (to + offset) * 1000
  const names = new Map()
  for (const e of events) if (e.ph === 'M' && e.name === 'thread_name') names.set(`${e.pid}:${e.tid}`, e.args.name)
  const main = [...names].find(([k, n]) => k.startsWith(`${sync.pid}:`) && n === 'CrRendererMain')?.[0]
  const onMain = (e) => `${e.pid}:${e.tid}` === main
  const styles = events.filter((e) => onMain(e) && e.ph === 'X' && e.name === 'UpdateLayoutTree' && e.ts >= lo && e.ts <= hi).sort((a, b) => a.ts - b.ts)
  const tracked = events.filter((e) => onMain(e) && /InvalidationTracking$/.test(e.name) && e.ts >= lo && e.ts <= hi)
  const out = []
  let last = lo
  for (const s of styles) {
    if (s.dur >= 40000) {
      const why = new Map()
      for (const e of tracked) {
        if (e.ts < last || e.ts > s.ts + s.dur) continue
        const d = e.args?.data ?? {}
        const what = d.changedAttribute ?? d.changedClass ?? d.changedId ?? d.changedPseudo ?? (d.selectors ? d.selectors.map((x) => x.selector).join(', ') : '') ?? ''
        const key = [e.name.replace('InvalidationTracking', ''), d.reason ?? d.invalidationSet?.type ?? '', String(what).slice(0, 80), d.subtree ? 'subtree' : ''].filter(Boolean).join(' · ')
        const row = why.get(key) ?? { n: 0, nodes: new Set() }
        row.n++
        if (row.nodes.size < 4 && d.nodeName) row.nodes.add(d.nodeName)
        why.set(key, row)
      }
      out.push({
        at: Math.round(s.ts / 1000 - offset - windows.burst[0]),
        ms: Math.round(s.dur / 1000),
        elements: s.args?.elementCount,
        why: [...why].sort((a, b) => b[1].n - a[1].n).slice(0, top).map(([k, v]) => `${v.n}× ${k}${v.nodes.size ? ` (${[...v.nodes].join(', ')})` : ''}`),
      })
    }
    last = s.ts + s.dur
  }
  return out
}
