// The longest animation frames of one window of a trigger, from the traces `measure.mjs --profile
// --save-trace <prefix>` keeps: where each one's main-thread time went, by script file and function
// (the CPU profile's samples) and by Chrome's own work (style, layout, paint…) where no script ran.
//
//   node perf/sweep/longest.mjs [--window pull] [--top 3] [--min 50] <trace.json> …
//
// Windows as in measure.mjs: pull (the finger), wait (the lean, the blow), burst (the turn), run, end.
// A frame is listed from the long animation frame the page reported (its start and length); `--min`
// leaves out shorter ones (ms). The profiler slows the page: read the shares, not the milliseconds.
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { windowsOf } from './analyze.mjs'

const args = process.argv.slice(2)
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`)
  if (i < 0) return fallback
  const v = args[i + 1]
  args.splice(i, 2)
  return v
}
const windowName = opt('window', 'pull')
const top = Number(opt('top', 3))
const min = Number(opt('min', 50))
if (!args.length) throw new Error('usage: longest.mjs [--window pull] [--top 3] [--min 50] <trace.json> …')

const CHROME = /^(UpdateLayoutTree|Layout|PrePaint|Paint|Layerize|Commit|ParseHTML|HitTest|Document::UpdateStyleAndLayout|LocalFrameView::UpdateStyleAndLayout|ViewTransition::ProcessCurrentState)$/
const fileOf = (url) => (url ? path.basename(new URL(url, 'http://x').pathname).replace(/-[A-Za-z0-9_-]{8}\.js$/, '.js') : '')

for (const file of args) {
  const { dump, events } = JSON.parse(readFileSync(file, 'utf8'))
  const sync = events.find((e) => e.name === 'TimeStamp' && e.args?.data?.message === '__probe_sync')
  if (!sync) {
    console.log(`${file}: no sync mark`)
    continue
  }
  const offset = sync.ts / 1000 - dump.sync
  const at = (us) => us / 1000 - offset
  const names = new Map()
  for (const e of events) if (e.ph === 'M' && e.name === 'thread_name') names.set(`${e.pid}:${e.tid}`, e.args.name)
  const main = [...names].find(([k, n]) => k.startsWith(`${sync.pid}:`) && n === 'CrRendererMain')?.[0]
  const [from, to] = windowsOf(dump)[windowName]
  const turn = windowsOf(dump).burst[0]
  const marks = dump.marks.filter((m) => m.t >= from - 200 && m.t <= to).map((m) => `${m.name}@${Math.round(m.t - turn)}`)
  const frames = dump.loaf.filter((l) => l.t + l.ms > from && l.t < to && l.ms >= min).sort((a, b) => b.ms - a.ms).slice(0, top)
  console.log(`\n${path.basename(file)} · ${windowName} ${Math.round(from - turn)}..${Math.round(to - turn)} ms from the turn · marks ${marks.join(' ')}`)
  if (!frames.length) {
    console.log(`  no animation frame of ${min} ms or more`)
    continue
  }

  const chrome = events
    .filter((e) => `${e.pid}:${e.tid}` === main && e.ph === 'X' && e.dur && CHROME.test(e.name))
    .map((e) => ({ name: e.name, t0: at(e.ts), t1: at(e.ts + e.dur), dur: e.dur }))
  const chromeAt = (t) => {
    let best = null
    for (const e of chrome) if (e.t0 <= t && t < e.t1 && (!best || e.dur < best.dur)) best = e
    return best?.name ?? ''
  }
  const profiles = new Map()
  for (const e of events) if (e.name === 'Profile' && e.pid === sync.pid) profiles.set(e.id, { t: e.args.data.startTime, nodes: new Map() })
  const samples = []
  for (const e of events) {
    if (e.name !== 'ProfileChunk' || e.pid !== sync.pid) continue
    const p = profiles.get(e.id)
    if (!p) continue
    const cp = e.args.data.cpuProfile ?? {}
    for (const n of cp.nodes ?? []) p.nodes.set(n.id, n)
    const deltas = e.args.data.timeDeltas ?? []
    for (let i = 0; i < (cp.samples ?? []).length; i++) {
      p.t += deltas[i] ?? 0
      const t = at(p.t)
      if (t < from - 100 || t > to) continue
      const stack = []
      for (let n = p.nodes.get(cp.samples[i]); n; n = p.nodes.get(n.parent)) stack.push(n.callFrame)
      samples.push({ t, ms: (deltas[i + 1] ?? 0) / 1000, stack })
    }
  }

  for (const f of frames) {
    const mine = samples.filter((s) => s.t >= f.t && s.t < f.t + f.ms)
    const total = mine.reduce((a, s) => a + s.ms, 0) || 1
    const byFile = new Map()
    const byFn = new Map()
    for (const s of mine) {
      const leaf = s.stack[0]
      const scripted = s.stack.find((c) => c.url)
      let file = scripted ? fileOf(scripted.url) : leaf?.functionName === '(garbage collector)' ? '(gc)' : leaf?.functionName === '(idle)' ? '(idle)' : `Chrome: ${chromeAt(s.t) || leaf?.functionName || '?'}`
      // Chrome's own work called from a script (a forced style or layout) is named apart.
      if (scripted && !leaf?.url && leaf?.functionName && !/^\(/.test(leaf.functionName)) file = `${file} → ${leaf.functionName}`
      byFile.set(file, (byFile.get(file) ?? 0) + s.ms)
      if (scripted) {
        const key = `${scripted.functionName || '(anonymous)'} ${fileOf(scripted.url)}`
        byFn.set(key, (byFn.get(key) ?? 0) + s.ms)
      }
    }
    const list = (m, n) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${Math.round((100 * v) / total)}% ${k}`)
    console.log(`  frame at ${Math.round(f.t - turn)} ms, ${Math.round(f.ms)} ms (style ${Math.round(f.style)}, render ${Math.round(f.render)}); sampled ${Math.round(total)} ms`)
    console.log(`    by file: ${list(byFile, 8).join(' · ')}`)
    console.log(`    by function (innermost script): ${list(byFn, 8).join(' · ')}`)
  }
}
