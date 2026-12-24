// One page of the site, loaded and used once, in the phone profile (393 × 780, touch, the
// processor slowed six times from before the page loads), and everything the probe counted.
//
//   node perf/kit/measure.mjs --url http://127.0.0.1:5221 [--pages all|button,card] [--dpr 1,2]
//        [--runs 1] [--out <folder>] [--label base] [--trace] [--lose] [--cpu 6]
//
// A run is a fresh browser with an empty profile (so the first glass pays for its shaders every
// time), in this order: load → left alone (`settle`) → the hero demo brought to the middle →
// `idle` window, nothing touched → `motion` window, the page's main motion (pages.mjs) → read.
//
// --out keeps every run as `<label>/<page>@<dpr>x-<run>.json` (the probe's dump whole, the flat
// measures, the console). --trace also keeps Chrome's own trace of the run, whole and gzipped
// beside it (`.trace.json.gz`), a sampling heap profile of the motion (`.heap.json`); runs with
// a trace are for reading, not for timing: tracing this much slows the page.
// --lose loses every WebGL context at the end (WEBGL_lose_context) and notes what came back.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { PHONE, launch, needWebSocket, openTab, sleep, traceToFile } from '../lib/cdp.mjs'
import { centre, pagesOf, perform } from './pages.mjs'
import { median, quantile, round, summarise } from './stats.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
export const PROBE = readFileSync(path.join(here, 'probe.js'), 'utf8')

/** A frame is late when it took more than one and a half of the screen's 60 a second. */
export const VSYNC = 1000 / 60
export const LATE = VSYNC * 1.5

export async function runOnce({ url, page, dpr = 2, cpu = 6, idleMs = 3000, traceFile = null, lose = false, inject = [], patch = [], extra = null }) {
  const browser = await launch()
  const log = []
  try {
    const tab = await openTab(browser, { phone: { ...PHONE, dpr, cpu }, inject: [PROBE, ...inject], patch })
    // Nothing of the run depends on the network outside the build: the analytics and the star count are held back.
    await tab.send('Network.setBlockedURLs', { urls: ['*v.akalan.dev*', '*api.github.com*'] })
    await tab.send('Log.enable')
    tab.on('Log.entryAdded', (e) => /warning|error/.test(e.entry.level) && log.push({ level: e.entry.level, source: e.entry.source, text: e.entry.text.slice(0, 300), url: e.entry.url }))
    tab.on('Runtime.consoleAPICalled', (e) => /warning|error/.test(e.type) && log.push({ level: e.type, source: 'console', text: e.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 300) }))
    tab.on('Runtime.exceptionThrown', (e) => log.push({ level: 'exception', source: 'page', text: (e.exceptionDetails.exception?.description ?? e.exceptionDetails.text).slice(0, 300) }))
    await tab.throttle(cpu)
    const endTrace = traceFile ? await traceToFile(tab, traceFile) : null
    await tab.goto(url + page.path)
    await tab.waitFor(`document.fonts.status === 'loaded'`)
    await sleep(page.settle)
    await centre(tab)
    await sleep(900)
    await tab.evaluate(`__kit.open('idle')`)
    await sleep(idleMs)
    if (traceFile) await tab.send('HeapProfiler.enable').then(() => tab.send('HeapProfiler.startSampling', { samplingInterval: 8192, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true }))
    await tab.evaluate(`__kit.open('motion', true)`)
    await sleep(300)
    await perform(tab, page)
    await sleep(page.after)
    await tab.evaluate(`__kit.close()`)
    const heap = traceFile ? (await tab.send('HeapProfiler.stopSampling')).profile : null
    const errors = await tab.evaluate(`__kit.glErrors()`)
    const dump = await tab.evaluate(`__kit.dump()`)
    // What a script that injected a probe of its own wants back from the page (gpu.mjs).
    const more = extra ? await tab.evaluate(extra) : null
    let lost = null
    if (lose) {
      await tab.evaluate(`__kit.lose()`)
      await sleep(1500)
      // What a visitor would do next: touch the page (a tap on the hero demo), then wait.
      await perform(tab, { ...page, steps: page.steps.filter((s) => s[0] === 'tap').slice(0, 1) }).catch(() => {})
      await sleep(2500)
      const mid = await tab.evaluate(`({ lost: __kit.lostReport(), contexts: __kit.live() })`)
      await tab.evaluate(`__kit.restore()`)
      await sleep(2500)
      lost = { beforeRestore: mid, afterRestore: await tab.evaluate(`({ lost: __kit.lostReport(), contexts: __kit.live(), glass: [...document.querySelectorAll('[data-glass-host]')].map((h) => h.hasAttribute('data-glass-ready')) })`) }
    }
    const traceBytes = endTrace ? await endTrace() : 0
    return { page: page.slug, dpr, cpu, url, dump, errors, log, heap, lost, traceBytes, extra: more }
  } finally {
    await browser.close()
  }
}

const mp = (px) => (px ?? 0) / 1e6

/** A run as flat numbers (all of them costs: lower is better). */
export function measuresOf(run) {
  const { dump } = run
  const win = (name) => dump.wins.find((w) => w.name === name) ?? { n: {}, ms: {}, px: {}, frames: [], inputs: [], t0: 0, t1: 0 }
  const load = win('load')
  const idle = win('idle')
  const motion = win('motion')
  const m = {}
  const V = dump.vitals
  // Load.
  m['load.fcp'] = V.fcp
  m['load.lcp'] = V.lcp
  m['load.cls'] = V.cls
  const loadEnd = load.t1
  const tasks = V.longtasks.filter(([t]) => t < loadEnd)
  m['load.tbt'] = tasks.reduce((s, [t, d]) => s + (t >= V.fcp ? Math.max(0, d - 50) : 0), 0)
  m['load.longest'] = Math.max(0, ...tasks.map(([, d]) => d))
  m['load.firstGlass'] = dump.first.glass ?? NaN
  m['load.shaderMs'] = dump.first.shaderMs ?? NaN
  m['load.compileToGlass'] = dump.first.glass !== undefined && dump.first.compile !== undefined ? dump.first.glass - dump.first.compile : NaN
  m['load.dd'] = load.n.dd ?? 0
  m['load.uploads'] = (load.n['gl.texImage2D'] ?? 0) + (load.n['gl.texSubImage2D'] ?? 0)
  m['load.draws'] = load.n['gl.drawArrays'] ?? 0
  m['load.sync'] = Object.entries(load.n).reduce((s, [k, v]) => s + (k.startsWith('sync.') ? v : 0), 0)
  m['load.syncMs'] = Object.entries(load.ms).reduce((s, [k, v]) => s + (k.startsWith('sync.') ? v : 0), 0)
  // Contexts.
  const live = dump.contexts.filter((c) => c.state === 'live')
  m['ctx.asked'] = dump.contexts.length
  m['ctx.live'] = live.length
  m['ctx.depth'] = live.filter((c) => c.got?.depth).length
  // Idle, a second.
  const sec = Math.max(0.001, (idle.t1 - idle.t0) / 1000)
  for (const [key, from] of [['raf', 'wake.raf'], ['timer', 'wake.timer'], ['observer', 'wake.observer'], ['draws', 'gl.drawArrays'], ['copies', 'g2d.drawImageGL'], ['dd', 'dd']]) m[`idle.${key}`] = (idle.n[from] ?? 0) / sec
  m['idle.uploads'] = ((idle.n['gl.texImage2D'] ?? 0) + (idle.n['gl.texSubImage2D'] ?? 0)) / sec
  m['idle.scriptMs'] = ((idle.ms['script.raf'] ?? 0) + (idle.ms['script.timer'] ?? 0) + (idle.ms['script.observer'] ?? 0)) / sec
  // Motion.
  const frames = motion.frames ?? []
  const gaps = frames.map((f) => f.gap)
  const scripts = frames.map((f) => f.script)
  m['motion.frames'] = frames.length
  m['motion.gapMedian'] = median(gaps)
  m['motion.gapP95'] = quantile(gaps, 0.95)
  m['motion.gapP99'] = quantile(gaps, 0.99)
  m['motion.gapMax'] = Math.max(0, ...gaps)
  m['motion.late'] = gaps.filter((g) => g > LATE).length
  m['motion.scriptMedian'] = median(scripts)
  m['motion.scriptP95'] = quantile(scripts, 0.95)
  m['motion.scriptMax'] = Math.max(0, ...scripts)
  m['motion.scriptSum'] = scripts.reduce((s, x) => s + x, 0)
  m['motion.dd'] = motion.n.dd ?? 0
  m['motion.uploads'] = (motion.n['gl.texImage2D'] ?? 0) + (motion.n['gl.texSubImage2D'] ?? 0)
  m['motion.uploadMP'] = mp(motion.px['gl.texImage2D']) + mp(motion.px['gl.texSubImage2D'])
  m['motion.uploadMs'] = (motion.ms['gl.texImage2D'] ?? 0) + (motion.ms['gl.texSubImage2D'] ?? 0)
  m['motion.realloc'] = (motion.n['gl.texImage2D'] ?? 0) + (motion.n['gl.texStorage2D'] ?? 0)
  m['motion.mips'] = motion.n['gl.generateMipmap'] ?? 0
  m['motion.mipMP'] = mp(motion.px['gl.generateMipmap'])
  m['motion.mipMs'] = motion.ms['gl.generateMipmap'] ?? 0
  m['motion.draws'] = motion.n['gl.drawArrays'] ?? 0
  m['motion.drawMs'] = motion.ms['gl.drawArrays'] ?? 0
  m['motion.shadedMP'] = mp(motion.px['gl.shaded'])
  m['motion.shadedOffMP'] = mp(motion.px['gl.shadedOffscreen'])
  m['motion.copies'] = motion.n['g2d.drawImageGL'] ?? 0
  m['motion.copyMP'] = mp(motion.px['g2d.drawImageGL'])
  m['motion.copyMs'] = motion.ms['g2d.drawImageGL'] ?? 0
  m['motion.draw2d'] = motion.n['g2d.drawImage'] ?? 0
  m['motion.rects'] = motion.n['layout.rect'] ?? 0
  m['motion.styles'] = motion.n['layout.style'] ?? 0
  m['motion.rangeRects'] = motion.n['layout.rangeRects'] ?? 0
  m['motion.resizes'] = motion.n['canvas.resize'] ?? 0
  m['motion.uniforms'] = Object.entries(motion.n).reduce((s, [k, v]) => s + (k.startsWith('gl.uniform') ? v : 0), 0)
  m['motion.sync'] = Object.entries(motion.n).reduce((s, [k, v]) => s + (k.startsWith('sync.') ? v : 0), 0)
  m['motion.syncMs'] = Object.entries(motion.ms).reduce((s, [k, v]) => s + (k.startsWith('sync.') ? v : 0), 0)
  const first = motion.inputs?.find((i) => i.type === 'pointerdown' || i.type === 'keydown')
  m['input.seen'] = first?.seen ?? NaN
  m['input.toDraw'] = first?.toDraw ?? NaN
  m['input.toFrame'] = first?.toFrame ?? NaN
  const inWindow = V.events.filter(([, t]) => t >= motion.t0 && t <= motion.t1)
  m['input.eventMax'] = inWindow.length ? Math.max(...inWindow.map((e) => e[4])) : NaN
  m['errors.gl'] = run.errors.length
  m['errors.console'] = run.log.length
  for (const k of Object.keys(m)) if (typeof m[k] === 'number' && Number.isFinite(m[k])) m[k] = round(m[k], 3)
  return m
}

/** The lines worth printing for a set of runs of one page. */
export const HEADLINE = ['load.lcp', 'load.tbt', 'load.firstGlass', 'load.shaderMs', 'ctx.live', 'idle.raf', 'idle.draws', 'idle.dd', 'motion.gapMedian', 'motion.gapP95', 'motion.gapP99', 'motion.late', 'motion.scriptP95', 'motion.dd', 'motion.uploads', 'motion.uploadMP', 'motion.mips', 'motion.mipMP', 'motion.draws', 'motion.shadedMP', 'motion.copies', 'motion.rects', 'motion.styles', 'motion.sync', 'input.toDraw', 'input.toFrame', 'errors.gl', 'errors.console']

export const nameOf = (page, dpr, i) => `${page.slug}@${dpr}x-${String(i).padStart(2, '0')}`

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  needWebSocket()
  const args = process.argv.slice(2)
  const opt = (name, fallback) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : fallback)
  const url = opt('url', 'http://127.0.0.1:5221').replace(/\/$/, '')
  const pages = pagesOf(opt('pages', 'all'))
  const dprs = opt('dpr', '1,2').split(',').map(Number)
  const runs = Number(opt('runs', 1))
  const out = opt('out', null)
  const label = opt('label', 'base')
  const cpu = Number(opt('cpu', 6))
  const withTrace = args.includes('--trace')
  const lose = args.includes('--lose')
  const dir = out ? path.join(out, label) : null
  if (dir) mkdirSync(dir, { recursive: true })
  for (const page of pages) {
    for (const dpr of dprs) {
      const all = []
      for (let i = 0; i < runs; i++) {
        const name = nameOf(page, dpr, i)
        let run
        for (let attempt = 0; attempt < 3 && !run; attempt++) {
          try {
            run = await runOnce({ url, page, dpr, cpu, lose, traceFile: withTrace && dir ? path.join(dir, `${name}.trace.json.gz`) : null })
          } catch (e) {
            console.error(`${name}: ${e.message}${attempt < 2 ? ' (again)' : ''}`)
          }
        }
        if (!run) continue
        const measures = measuresOf(run)
        all.push(measures)
        if (dir) {
          const { heap, ...rest } = run
          writeFileSync(path.join(dir, `${name}.json`), JSON.stringify({ ...rest, measures }))
          if (heap) writeFileSync(path.join(dir, `${name}.heap.json`), JSON.stringify(heap))
        }
      }
      const s = summarise(all)
      console.log(`\n${page.slug} @${dpr}x   ${all.length} run(s)`)
      for (const k of HEADLINE) if (s[k]) console.log(`  ${k.padEnd(22)} ${String(s[k].median).padStart(10)}${all.length > 1 ? `  ± ${s[k].mad} (MAD)   ${s[k].min} … ${s[k].max}` : ''}`)
    }
  }
}
