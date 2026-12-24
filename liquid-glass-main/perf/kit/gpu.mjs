// GPU time of the WebGL calls of a page's main motion, a call at a time
// (EXT_disjoint_timer_query_webgl2, TIME_ELAPSED around each call), on this machine's GPU.
//   node perf/kit/gpu.mjs --url http://127.0.0.1:5221 [--pages slide-to-confirm,landing] [--dpr 2] [--runs 3]
// Read it for the shares between the calls and for how a call's time grows with its pixels, never
// as a phone's milliseconds: slowing the processor does not slow the GPU, and this GPU is not a
// phone's. Queries cannot nest, so every call is its own query; a query costs a little itself, the
// same for every call. Only WebGL2 contexts are timed (the band of Sweep's fallback is WebGL1).
import { needWebSocket } from '../lib/cdp.mjs'
import { pagesOf } from './pages.mjs'
import { runOnce } from './measure.mjs'
import { median, mad } from './stats.mjs'
needWebSocket()

const args = process.argv.slice(2)
const opt = (name, fallback) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : fallback)
const url = opt('url', 'http://127.0.0.1:5221').replace(/\/$/, '')
const dpr = Number(opt('dpr', 2))
const runs = Number(opt('runs', 3))
const CALLS = ['drawArrays', 'generateMipmap', 'texSubImage2D', 'texImage2D', 'clear', 'blitFramebuffer']

const PROBE = `(() => {
  const G = (window.__gpu = { ctx: [], win: 'load', frames: {} })
  const mark = performance.mark.bind(performance)
  performance.mark = (name, ...rest) => { if (String(name).startsWith('kit:')) G.win = String(name).slice(4); return mark(name, ...rest) }
  const get = HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
    const gl = get.call(this, type, ...rest)
    if (gl && type === 'webgl2' && !gl.__timed) {
      gl.__timed = true
      const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2')
      const me = { id: G.ctx.length, ext: !!ext, canvas: this, pending: [], sums: {}, counts: {}, px: {}, disjoint: 0 }
      G.ctx.push(me)
      if (ext) {
        const getP = gl.getParameter.bind(gl), isOn = gl.isEnabled.bind(gl)
        for (const name of ${JSON.stringify(CALLS)}) {
          const real = gl[name]
          gl[name] = function (...a) {
            // the pixels the call is asked for: the viewport, or what a scissor leaves of it
            let px = 0
            if (name === 'drawArrays' || name === 'clear') { const vp = getP(gl.VIEWPORT), sc = isOn(gl.SCISSOR_TEST) ? getP(gl.SCISSOR_BOX) : null; px = sc ? sc[2] * sc[3] : vp[2] * vp[3] }
            const q = gl.createQuery()
            gl.beginQuery(ext.TIME_ELAPSED_EXT, q)
            const r = real.apply(this, a)
            gl.endQuery(ext.TIME_ELAPSED_EXT)
            me.pending.push({ q, key: G.win + ' ' + name, px })
            return r
          }
        }
        me.poll = () => {
          if (getP(ext.GPU_DISJOINT_EXT)) me.disjoint++
          me.pending = me.pending.filter((p) => {
            if (!gl.getQueryParameter(p.q, gl.QUERY_RESULT_AVAILABLE)) return true
            const ns = gl.getQueryParameter(p.q, gl.QUERY_RESULT)
            gl.deleteQuery(p.q)
            me.sums[p.key] = (me.sums[p.key] ?? 0) + ns / 1e6
            me.counts[p.key] = (me.counts[p.key] ?? 0) + 1
            me.px[p.key] = (me.px[p.key] ?? 0) + p.px
            return false
          })
        }
      }
    }
    return gl
  }
  const tick = () => { G.frames[G.win] = (G.frames[G.win] ?? 0) + 1; for (const c of G.ctx) c.poll?.(); requestAnimationFrame(tick) }
  requestAnimationFrame(tick)
  G.dump = () => ({ frames: G.frames, ctx: G.ctx.map((c) => ({ id: c.id, ext: c.ext, size: c.canvas.width + 'x' + c.canvas.height, left: c.pending.length, disjoint: c.disjoint, sums: c.sums, counts: c.counts, px: c.px })) })
})()`

for (const page of pagesOf(opt('pages', 'slide-to-confirm'))) {
  const seen = {}
  let note = ''
  for (let i = 0; i < runs; i++) {
    const run = await runOnce({ url, page, dpr, inject: [PROBE], extra: `new Promise((r) => setTimeout(() => r(__gpu.dump()), 400))` })
    const d = run.extra
    note = `contexts ${d.ctx.map((c) => `${c.size}${c.ext ? '' : ' (no timer)'}`).join(', ')}; unread ${d.ctx.reduce((s, c) => s + c.left, 0)}; disjoint ${d.ctx.reduce((s, c) => s + c.disjoint, 0)}; motion frames ${d.frames.motion ?? 0}`
    const total = {}
    for (const c of d.ctx) for (const k of Object.keys(c.sums)) {
      const t = (total[k] ??= { ms: 0, n: 0, px: 0 })
      t.ms += c.sums[k]; t.n += c.counts[k]; t.px += c.px[k]
    }
    for (const [k, t] of Object.entries(total)) (seen[k] ??= []).push(t)
  }
  console.log(`\n${page.slug} @${dpr}x   ${runs} runs   ${note}`)
  for (const k of Object.keys(seen).sort()) {
    const ms = seen[k].map((t) => t.ms)
    const each = seen[k].map((t) => (t.ms / t.n) * 1000)
    console.log(`  ${k.padEnd(26)} n ${String(median(seen[k].map((t) => t.n))).padStart(5)}   total ${median(ms).toFixed(2).padStart(8)} ± ${mad(ms).toFixed(2)} ms   each ${median(each).toFixed(1).padStart(7)} µs   MP ${(median(seen[k].map((t) => t.px)) / 1e6).toFixed(1)}`)
  }
}
