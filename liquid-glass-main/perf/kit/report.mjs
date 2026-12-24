// Reads the traces measure.mjs --trace kept (Chrome's own, whole) and says where the time went,
// per window of the run: `load` (navigation to the idle window), `idle`, `motion`.
//
//   node perf/kit/report.mjs <trace.json.gz>… [--out <folder>] [--top 14]
//
// For each trace:
//   load      FCP, LCP, CLS, TBT (tasks over 50 ms after FCP, the part over 50), HTML parsing,
//             script compile and evaluation, the longest tasks
//   main      self time by event on the renderer's main thread (what is inside an event's
//             children is the children's, not its own)
//   gpu       the same for the GPU process's main thread, and its decoder commands by name
//             (which copy and which upload path the browser took: CopySubTextureCHROMIUM is a
//             canvas uploaded GPU to GPU, TexSubImage2D with pixels is one that went through the
//             processor, CopySharedImageINTERNAL is a WebGL canvas copied out for drawImage)
//   layout    Layout passes that script forced (they carry the stack that asked), by caller
//   gc        garbage collections and their pauses
//   frames    the gaps between the frames the compositor drew
//   memory    the GPU's memory by owner, from the detailed dump at the end of the run
// --out writes the same as `<trace name>.report.json`.
import { createReadStream, writeFileSync } from 'node:fs'
import path from 'node:path'
import { createInterface } from 'node:readline'
import { createGunzip } from 'node:zlib'
import { median, quantile, round } from './stats.mjs'

const args = process.argv.slice(2)
const files = args.filter((a, i) => !a.startsWith('--') && !['--out', '--top'].includes(args[i - 1]))
const out = args.includes('--out') ? args[args.indexOf('--out') + 1] : null
const top = Number(args.includes('--top') ? args[args.indexOf('--top') + 1] : 14)

/** The events of a trace file, one at a time (Chrome writes one a line; a trace can be too large for one string). */
async function eventsOf(file) {
  const events = []
  let meta = ''
  const rl = createInterface({ input: createReadStream(file).pipe(createGunzip()), crlfDelay: Infinity })
  for await (let line of rl) {
    if (line.startsWith('{"traceEvents":[')) line = line.slice(16)
    if (!line.startsWith('{')) {
      meta += line
      continue
    }
    if (line.endsWith(',')) line = line.slice(0, -1)
    try {
      events.push(JSON.parse(line))
    } catch {
      // The last line closes the array and may carry metadata: `…}],"metadata":{…}}`.
      const end = line.lastIndexOf('}]')
      if (end > 0) {
        try {
          events.push(JSON.parse(line.slice(0, end + 1)))
        } catch {}
      }
    }
  }
  return events
}

/** Self time by name of the complete events of one thread, inside [t0, t1] (µs). */
function selfTimes(events, t0, t1) {
  const xs = events.filter((e) => e.ph === 'X' && e.ts + (e.dur ?? 0) > t0 && e.ts < t1).sort((a, b) => a.ts - b.ts || (b.dur ?? 0) - (a.dur ?? 0))
  const by = new Map()
  const stack = []
  const add = (name, us, n) => {
    const r = by.get(name) ?? { ms: 0, n: 0, max: 0 }
    r.ms += us / 1000
    r.n += n
    by.set(name, r)
  }
  for (const e of xs) {
    const start = Math.max(e.ts, t0)
    const end = Math.min(e.ts + (e.dur ?? 0), t1)
    while (stack.length && stack[stack.length - 1].end <= start) stack.pop()
    const dur = Math.max(0, end - start)
    if (stack.length) add(stack[stack.length - 1].name, -Math.min(dur, stack[stack.length - 1].end - start), 0)
    add(e.name, dur, 1)
    const r = by.get(e.name)
    r.max = Math.max(r.max, (e.dur ?? 0) / 1000)
    stack.push({ name: e.name, end })
  }
  return [...by].map(([name, r]) => ({ name, ms: round(r.ms, 2), n: r.n, max: round(r.max, 2) })).sort((a, b) => b.ms - a.ms)
}

const callerOf = (e) => {
  const st = e.args?.beginData?.stackTrace ?? e.args?.data?.stackTrace
  if (!st?.length) return null
  // (The first frame with a file: the measuring hooks' own wrappers have none.)
  const f = st.find((x) => x.url) ?? st[0]
  return `${f.functionName || '(anonymous)'} ${String(f.url).split('/').pop()}:${f.lineNumber}:${f.columnNumber}`
}

async function reportOf(file) {
  const events = await eventsOf(file)
  const threads = new Map()
  const procs = new Map()
  for (const e of events) {
    if (e.ph !== 'M') continue
    if (e.name === 'thread_name') threads.set(`${e.pid}:${e.tid}`, e.args.name)
    if (e.name === 'process_name') procs.set(e.pid, e.args.name)
  }
  const stamps = events.filter((e) => String(e.cat).includes('blink.user_timing') && String(e.name).startsWith('kit:'))
  if (!stamps.length) throw new Error(`${file}: no kit: marks (not a trace of measure.mjs?)`)
  const pid = stamps[0].pid
  const tid = stamps[0].tid
  const at = (name) => stamps.find((e) => e.name === `kit:${name}`)?.ts
  const nav = events.filter((e) => e.name === 'navigationStart' && e.pid === pid && e.args?.data?.isOutermostMainFrame !== false && /^http/.test(e.args?.data?.documentLoaderURL ?? '')).pop()?.ts ?? events.find((e) => e.pid === pid && e.ph === 'X')?.ts
  const windows = { load: [nav, at('idle')], idle: [at('idle'), at('motion')], motion: [at('motion'), at('rest')] }
  const main = events.filter((e) => e.pid === pid && e.tid === tid)
  const gpuPid = [...procs].find(([, n]) => /GPU/i.test(n))?.[0]
  const gpuMainTid = [...threads].find(([k, n]) => k.startsWith(`${gpuPid}:`) && /CrGpuMain/.test(n))?.[0].split(':')[1]
  const gpuMain = events.filter((e) => e.pid === gpuPid && String(e.tid) === gpuMainTid)
  const report = { file: path.basename(file), events: events.length, renderer: pid, gpu: gpuPid, windows: {} }

  // Load.
  const mark = (name) => events.filter((e) => e.pid === pid && e.name === name && e.ts >= nav).map((e) => e)
  const ms = (ts) => (ts === undefined ? null : round((ts - nav) / 1000, 1))
  const lcp = mark('largestContentfulPaint::Candidate').pop()
  const fcp = mark('firstContentfulPaint')[0]
  const shifts = events.filter((e) => e.pid === pid && e.name === 'LayoutShift' && e.ts >= nav && !e.args?.data?.had_recent_input)
  const [l0, l1] = windows.load
  const tasks = main.filter((e) => e.ph === 'X' && e.name === 'RunTask' && e.ts >= l0 && e.ts < l1)
  const sum = (names, t0, t1) => round(main.filter((e) => e.ph === 'X' && names.includes(e.name) && e.ts >= t0 && e.ts < t1).reduce((s, e) => s + e.dur, 0) / 1000, 1)
  report.load = {
    fcp: ms(fcp?.ts),
    lcp: ms(lcp?.ts),
    lcpSize: lcp?.args?.data?.size,
    cls: round(shifts.reduce((s, e) => s + (e.args.data.score ?? 0), 0), 4),
    tbt: round(tasks.filter((e) => fcp && e.ts >= fcp.ts).reduce((s, e) => s + Math.max(0, e.dur / 1000 - 50), 0), 1),
    longestTasks: tasks.sort((a, b) => b.dur - a.dur).slice(0, 5).map((e) => ({ at: ms(e.ts), ms: round(e.dur / 1000, 1) })),
    parseHTML: sum(['ParseHTML'], l0, l1),
    compile: sum(['v8.compile', 'v8.compileModule', 'V8.CompileCode', 'v8.produceCache', 'v8.produceModuleCache'], l0, l1),
    evaluate: sum(['EvaluateScript', 'v8.evaluateModule'], l0, l1),
    modules: main.filter((e) => e.ph === 'X' && e.name === 'v8.evaluateModule' && e.ts >= l0 && e.ts < l1).sort((a, b) => b.dur - a.dur).slice(0, 6).map((e) => ({ file: String(e.args?.fileName ?? '').split('/').pop(), at: ms(e.ts), ms: round(e.dur / 1000, 1) })),
  }

  for (const [name, [t0, t1]] of Object.entries(windows)) {
    if (t0 === undefined || t1 === undefined) continue
    const w = (report.windows[name] = { seconds: round((t1 - t0) / 1e6, 2) })
    w.main = selfTimes(main, t0, t1).slice(0, top)
    w.gpu = selfTimes(gpuMain, t0, t1).slice(0, top)
    // Decoder commands (what the GPU process was asked to do), by name.
    // (Chrome writes each as an async pair, begin and end, marked with the decoder's category.)
    const cmds = new Map()
    const open = new Map()
    for (const e of events) {
      if (e.pid !== gpuPid || e.ts < t0 || e.ts >= t1) continue
      if (e.ph === 'b' && e.args?.gl_category && /^k[A-Z]/.test(e.name)) {
        open.set(`${e.name}:${e.id2?.local ?? e.id}`, e.ts)
        const r = cmds.get(e.name) ?? { n: 0, ms: 0 }
        r.n++
        cmds.set(e.name, r)
      } else if (e.ph === 'e') {
        const k = `${e.name}:${e.id2?.local ?? e.id}`
        if (!open.has(k)) continue
        cmds.get(e.name).ms += (e.ts - open.get(k)) / 1000
        open.delete(k)
      }
    }
    w.commands = [...cmds].map(([n, r]) => ({ name: n, n: r.n, ms: round(r.ms, 2) })).sort((a, b) => b.ms - a.ms).slice(0, 24)
    // Named events that tell the copy paths apart, wherever they ran.
    const WATCH = ['CanvasNon2DResourceProvider::Snapshot', 'GetImageData', 'RasterImplementation::ReadbackImagePixels', 'RasterImplementation::WritePixels', 'GLES2::ReadPixels', 'RasterDecoderImpl::DoWritePixelsINTERNAL', 'RasterDecoderImpl::DoReadbackARGBImagePixelsINTERNAL', 'RasterDecoderImpl::DoRasterCHROMIUM', 'DrawingBuffer::prepareMailbox', 'CanvasRenderingContext2D::FinalizeFrame', 'HTMLCanvasElement::NotifyListenersCanvasChanged', 'SharedImageStub::OnCreateSharedImage', 'SharedImageStub::OnDestroySharedImage', 'Layerize', 'Commit', 'Paint', 'PrePaint', 'UpdateLayoutTree', 'Layout', 'FireAnimationFrame', 'TimerFire', 'IntersectionObserverController::computeIntersections', 'ResizeObserverController::deliverObservations']
    w.watch = {}
    for (const n of WATCH) {
      const es = events.filter((e) => e.name === n && e.ts >= t0 && e.ts < t1 && (e.ph === 'X' || e.ph === 'B' || e.ph === 'I' || e.ph === 'i'))
      if (es.length) w.watch[n] = { n: es.length, ms: round(es.reduce((s, e) => s + (e.dur ?? 0), 0) / 1000, 2) }
    }
    // Layout that script forced: a Layout pass inside a script's run carries the stack that asked.
    const forced = new Map()
    let forcedMs = 0
    for (const e of main) {
      if (e.ph !== 'X' || e.ts < t0 || e.ts >= t1 || (e.name !== 'Layout' && e.name !== 'UpdateLayoutTree')) continue
      const who = callerOf(e)
      if (!who) continue
      forcedMs += e.dur / 1000
      const r = forced.get(`${e.name} ← ${who}`) ?? { n: 0, ms: 0 }
      r.n++
      r.ms += e.dur / 1000
      forced.set(`${e.name} ← ${who}`, r)
    }
    w.forcedLayout = { ms: round(forcedMs, 2), by: [...forced].map(([k, r]) => ({ who: k, n: r.n, ms: round(r.ms, 2) })).sort((a, b) => b.ms - a.ms).slice(0, 8) }
    const gcs = main.filter((e) => e.ph === 'X' && /^(MinorGC|MajorGC|V8\.GC_|V8\.GCScavenger|V8\.GCIncrementalMarking)/.test(e.name) && e.ts >= t0 && e.ts < t1)
    const pauses = gcs.filter((e) => e.name === 'MinorGC' || e.name === 'MajorGC')
    w.gc = { n: pauses.length, ms: round(pauses.reduce((s, e) => s + e.dur, 0) / 1000, 2), max: round(Math.max(0, ...pauses.map((e) => e.dur)) / 1000, 2), freedMB: round(pauses.reduce((s, e) => s + Math.max(0, (e.args?.usedHeapSizeBefore ?? 0) - (e.args?.usedHeapSizeAfter ?? 0)), 0) / 1e6, 2) }
    // Frames the compositor drew.
    const drawn = events.filter((e) => e.name === 'DrawFrame' && e.ts >= t0 && e.ts < t1).map((e) => e.ts).sort((a, b) => a - b)
    const gaps = drawn.slice(1).map((t, i) => (t - drawn[i]) / 1000)
    w.frames = { n: drawn.length, median: round(median(gaps), 2), p95: round(quantile(gaps, 0.95), 2), p99: round(quantile(gaps, 0.99), 2), max: round(Math.max(0, ...gaps), 2), late: gaps.filter((g) => g > 25).length }
  }

  // GPU memory, from the detailed dump.
  const dumps = events.filter((e) => e.ph === 'v' && e.args?.dumps?.allocators)
  const mem = {}
  for (const e of dumps) {
    const who = procs.get(e.pid) ?? String(e.pid)
    for (const [name, a] of Object.entries(e.args.dumps.allocators)) {
      const size = parseInt(a.attrs?.size?.value ?? '0', 16)
      if (!size) continue
      if (!/^(gpu|skia|canvas|cc|shared_image|web_cache\/Image|discardable)/.test(name)) continue
      const depth = name.split('/').slice(0, 3).join('/')
      const key = `${who} ${depth}`
      // (An allocator's size includes its children's: only the leaves of the three-level prefix are added.)
      if (name.split('/').length <= 3) mem[key] = Math.max(mem[key] ?? 0, size)
    }
  }
  report.memory = Object.entries(mem).map(([k, v]) => ({ owner: k, MB: round(v / 1048576, 2) })).sort((a, b) => b.MB - a.MB).slice(0, 24)
  return report
}

for (const file of files) {
  const r = await reportOf(file)
  if (out) writeFileSync(path.join(out, path.basename(file).replace(/\.trace\.json\.gz$/, '.report.json')), JSON.stringify(r, null, 1))
  console.log(`\n=== ${r.file}   ${r.events} events`)
  console.log(`load   FCP ${r.load.fcp}  LCP ${r.load.lcp}  CLS ${r.load.cls}  TBT ${r.load.tbt}  parse ${r.load.parseHTML}  compile ${r.load.compile}  evaluate ${r.load.evaluate}   longest tasks: ${r.load.longestTasks.map((t) => `${t.ms}@${t.at}`).join(' ')}`)
  for (const [name, w] of Object.entries(r.windows)) {
    console.log(`\n-- ${name} (${w.seconds} s)   frames ${w.frames.n}: median ${w.frames.median} p95 ${w.frames.p95} p99 ${w.frames.p99} max ${w.frames.max}, late ${w.frames.late}   GC ${w.gc.n} × (${w.gc.ms} ms, longest ${w.gc.max})   forced layout ${w.forcedLayout.ms} ms`)
    console.log(`   main: ${w.main.map((e) => `${e.name} ${e.ms}`).join(' · ')}`)
    console.log(`   gpu:  ${w.gpu.map((e) => `${e.name} ${e.ms}`).join(' · ')}`)
    if (w.commands.length) console.log(`   commands: ${w.commands.map((e) => `${e.name.replace(/^k/, '')}×${e.n}(${e.ms})`).join(' ')}`)
    console.log(`   watch: ${Object.entries(w.watch).map(([k, v]) => `${k}×${v.n}(${v.ms})`).join(' ')}`)
    for (const f of w.forcedLayout.by.slice(0, 4)) console.log(`   forced: ${f.ms} ms ×${f.n}  ${f.who}`)
  }
  console.log(`\nmemory: ${r.memory.slice(0, 12).map((m) => `${m.owner} ${m.MB}MB`).join(' · ')}`)
}
