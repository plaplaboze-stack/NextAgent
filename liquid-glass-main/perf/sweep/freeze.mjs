// The frame the screen stands still in, broken down by who pays: from the frame the sweep asks
// for its view transition in to the first frame after the transition's pictures are up. Reads the
// traces `measure.mjs --save-trace <prefix>` keeps (with `--profile`, for the script's part).
//
//   node perf/sweep/measure.mjs --url <a> --prod --profile --rounds 3 --save-trace /tmp/t/old
//   node perf/sweep/freeze.mjs /tmp/t/old-a*-0.json            # the first triggers
//   node perf/sweep/freeze.mjs /tmp/t/old-a*-1.json            # the repeats
//
// Every sample of the main thread's CPU profile inside the frame goes to one payer, by what is on
// its stack (the script's files, so a dev server and a production build read alike), and the
// samples outside any script by what Chrome was doing then (the trace's own events). A trace
// with the profiler on runs slower than the page does without it: the shares are what to read,
// the milliseconds are those of the traced run.
import { readFileSync } from 'node:fs'
import { median } from './analyze.mjs'

/** The payers, in the order they are printed. */
const PAYERS = [
  ['oldPicture', 'sweep: picture of the old page (drawDom, before the transition)'],
  ['oldUpload', 'sweep: its upload and blur (setScreen)'],
  ['unnameOld', 'sweep: unname, old page'],
  ['sweepOther', 'sweep: the rest of its frame'],
  ['glass', 'other glass in the same frame (the slide)'],
  ['forcedVt', 'style forced after startViewTransition (Chrome restyles the whole page)'],
  ['oldCapture', 'Chrome: the old page painted and captured'],
  ['router', 'router + React: script'],
  ['newLayout', 'router + React: the new page\'s style and layout, forced'],
  ['newPicture', 'sweep: picture of the new page (drawDom, in the callback)'],
  ['newUpload', 'sweep: its upload and blur (setScreen)'],
  ['unnameNew', 'sweep: unname, new page'],
  ['callbackOther', 'the rest of the callback'],
  ['newCapture', 'Chrome: the new page styled, laid out, painted and captured'],
  ['after', 'from the pictures up to the next frame'],
  ['gc', 'garbage collection'],
  ['idle', 'idle'],
]

const LAYOUT_READS = /^(getBoundingClientRect|getClientRects|offset(Top|Left|Width|Height)|client(Width|Height|Top|Left)|scroll(Top|Left|Width|Height)|getComputedStyle|innerText)$/

export function freezeOf({ dump, events }) {
  const sync = events.find((e) => e.name === 'TimeStamp' && e.args?.data?.message === '__probe_sync')
  if (!sync) return null
  const offset = sync.ts / 1000 - dump.sync
  const names = new Map()
  for (const e of events) if (e.ph === 'M' && e.name === 'thread_name') names.set(`${e.pid}:${e.tid}`, e.args.name)
  const main = [...names].find(([k, n]) => k.startsWith(`${sync.pid}:`) && n === 'CrRendererMain')?.[0]
  const mark = (name) => dump.marks.find((m) => m.name === name)?.t
  const vtStart = mark('vt-start')
  if (vtStart == null) return null
  const frame = dump.frames.find((f) => f.ts <= vtStart && f.ts + f.gap > vtStart)
  if (!frame) return null
  const [from, to] = [frame.ts, frame.ts + frame.gap]
  const updated = mark('vt-updated') ?? to
  const ready = mark('vt-ready') ?? to
  const at = (us) => us / 1000 - offset

  // Chrome's own work on the main thread, innermost event first: what a sample outside any script was.
  const chrome = events
    .filter((e) => `${e.pid}:${e.tid}` === main && e.ph === 'X' && e.dur && at(e.ts + e.dur) >= from && at(e.ts) <= to)
    .filter((e) => /^(UpdateLayoutTree|Layout|PrePaint|Paint|Layerize|Commit|ViewTransition::ProcessCurrentState|Document::UpdateStyleAndLayout|LocalFrameView::UpdateStyleAndLayout|RasterImplementation::RasterCHROMIUM|ResourceFetcher::requestResource|ImageResourceContent::updateImage)$/.test(e.name))
    .map((e) => ({ name: e.name, t0: at(e.ts), t1: at(e.ts + e.dur), dur: e.dur }))
  const chromeAt = (t) => {
    let best = null
    for (const e of chrome) if (e.t0 <= t && t < e.t1 && (!best || e.dur < best.dur)) best = e
    return best?.name ?? ''
  }

  // The callback's start: the first sample inside it (the sweep's own async function, under the transition).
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
      if (t < from || t >= to) continue
      const stack = []
      for (let n = p.nodes.get(cp.samples[i]); n; n = p.nodes.get(n.parent)) stack.push(n.callFrame)
      samples.push({ t, ms: (deltas[i + 1] ?? 0) / 1000, stack })
    }
  }
  if (!samples.length) return { frame: frame.gap, error: 'no CPU profile: measure with --profile' }
  const has = (stack, re) => stack.some((f) => re.test(f.url || ''))
  // The callback runs inside the longest of the transition's steps after it was asked for (its microtasks).
  const step = chrome.filter((e) => e.name === 'ViewTransition::ProcessCurrentState' && e.t0 > vtStart && e.t0 < updated).sort((a, b) => b.dur - a.dur)[0]
  const cbFrom = step ? step.t0 : (mark('nav') ?? updated)

  const out = Object.fromEntries(PAYERS.map(([k]) => [k, 0]))
  for (const s of samples) {
    const leaf = s.stack[0]?.functionName ?? ''
    const sweep = has(s.stack, /glass-sweep/)
    const picture = has(s.stack, /dom-snapshot/)
    const upload = has(s.stack, /glass-wave-renderer/)
    const script = s.stack.some((f) => f.url)
    const chromeNow = chromeAt(s.t)
    let who
    if (leaf === '(garbage collector)') who = 'gc'
    else if (leaf === '(idle)') who = 'idle'
    else if (s.t < vtStart) who = sweep && picture ? 'oldPicture' : sweep && upload ? 'oldUpload' : sweep && /getComputedStyle|getPropertyValue/.test(leaf) ? 'unnameOld' : sweep ? 'sweepOther' : script ? 'glass' : 'sweepOther'
    else if (s.t < cbFrom) {
      if (script && LAYOUT_READS.test(leaf)) who = 'forcedVt'
      else if (sweep) who = 'sweepOther'
      else if (script) who = 'glass'
      else who = 'oldCapture'
    } else if (s.t < updated) {
      if (sweep && picture) who = 'newPicture'
      else if (sweep && upload) who = 'newUpload'
      else if (sweep && /getComputedStyle|getPropertyValue|nextNode|nextSibling|parentNode/.test(leaf)) who = 'unnameNew'
      else if (script && !sweep && LAYOUT_READS.test(leaf)) who = 'newLayout'
      else if (script && !sweep) who = 'router'
      else who = 'callbackOther'
    } else if (s.t < ready) who = script ? 'callbackOther' : 'newCapture'
    else who = 'after'
    // (Chrome's own work inside a sample with no script under it, while the callback runs: the router's commit is
    // script. A 2D canvas is rasterised when its task ends, and an icon's picture decoded as it is asked for:
    // both are the picture's.)
    if (who === 'callbackOther' && !script && /UpdateLayoutTree|Layout/.test(chromeNow)) who = 'newLayout'
    if (who === 'callbackOther' && !script && /RasterCHROMIUM|requestResource|updateImage/.test(chromeNow)) who = 'newPicture'
    if (who === 'sweepOther' && !script && s.t < vtStart && /RasterCHROMIUM|requestResource|updateImage/.test(chromeNow)) who = 'oldPicture'
    s.who = who
    s.sweep = sweep
  }
  // `unname` runs right after each picture (and its upload), with nothing of the picture's on the stack: the
  // sweep's own samples between the last of a picture's and the transition being asked for (the old page), or
  // the callback's end (the new page), are its. (Its name is not on the stack of a production build.)
  const lastOf = (kinds) => Math.max(-Infinity, ...samples.filter((s) => kinds.includes(s.who)).map((s) => s.t))
  const oldDone = lastOf(['oldPicture', 'oldUpload'])
  const newDone = lastOf(['newPicture', 'newUpload'])
  for (const s of samples) {
    if (s.sweep && s.who === 'sweepOther' && s.t > oldDone && s.t < vtStart) s.who = 'unnameOld'
    if (s.sweep && s.who === 'callbackOther' && s.t > newDone && s.t < updated) s.who = 'unnameNew'
    out[s.who] += s.ms
  }
  const sampled = Object.values(out).reduce((a, b) => a + b, 0)
  return { frame: frame.gap, sampled, vtStart: vtStart - from, callback: cbFrom - from, updated: updated - from, ready: ready - from, payers: out }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const files = process.argv.slice(2)
  if (!files.length) throw new Error('usage: freeze.mjs <trace.json> …  (from measure.mjs --profile --save-trace <prefix>)')
  const runs = files.map((f) => freezeOf(JSON.parse(readFileSync(f, 'utf8')))).filter((r) => r && !r.error)
  if (!runs.length) throw new Error('no frozen frame with a CPU profile in these traces')
  const fmt = (v) => v.toFixed(1).padStart(7)
  console.log(`${runs.length} trace(s). The frozen frame (traced): ${runs.map((r) => r.frame.toFixed(0)).join(', ')} ms; median ${median(runs.map((r) => r.frame)).toFixed(0)}`)
  console.log(`  in it, from its start (median): the transition asked for ${median(runs.map((r) => r.vtStart)).toFixed(0)}, the callback ${median(runs.map((r) => r.callback)).toFixed(0)}, done ${median(runs.map((r) => r.updated)).toFixed(0)}, pictures up ${median(runs.map((r) => r.ready)).toFixed(0)}`)
  console.log(`${'ms (median)'.padStart(12)} ${'share'.padStart(6)}  payer`)
  const total = median(runs.map((r) => r.sampled))
  for (const [k, label] of PAYERS) {
    const m = median(runs.map((r) => r.payers[k]))
    if (m < 0.05) continue
    console.log(`${fmt(m).padStart(12)} ${((100 * m) / total).toFixed(0).padStart(5)}%  ${label}`)
  }
}
