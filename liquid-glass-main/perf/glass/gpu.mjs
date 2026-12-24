// GPU time of each WebGL call while the landing page's slide is pulled (EXT_disjoint_timer_query_webgl2),
// on this machine's GPU: for the shares between the calls, not for a phone's absolute numbers.
//   node perf/glass/gpu.mjs --url http://127.0.0.1:5211 [--to 0.8]
// (--to: how far the slide is pulled, 0 to 1; near 1 it confirms and the page is left.)
import { PHONE, needWebSocket, launch, openTab, sleep } from '../lib/cdp.mjs'
needWebSocket()

const args = process.argv.slice(2)
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`)
  return i < 0 ? fallback : args[i + 1]
}
const url = opt('url', 'http://127.0.0.1:5211').replace(/\/$/, '')
const to = Number(opt('to', 0.8))

const PROBE = `(() => {
  const G = (window.__gpu = { ctx: [], on: false, frames: 0 })
  const get = HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
    const gl = get.call(this, type, ...rest)
    if (gl && type === 'webgl2' && !gl.__probed) {
      gl.__probed = true
      const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2')
      const me = { id: G.ctx.length, ext: !!ext, canvas: this, pending: [], sums: {}, counts: {}, px: {} }
      G.ctx.push(me)
      if (ext) {
        const wrap = (name) => {
          const real = gl[name]
          gl[name] = function (...a) {
            if (!G.on) return real.apply(this, a)
            let key = name
            if (name === 'drawArrays' && me.canvas.hasAttribute('data-glass-gather')) {
              // the lean, by how far the slide has been pulled: it shows nothing at first
              const along = Number(((s) => s?.getAttribute('data-glass-value') ?? s?.getAttribute('aria-valuenow'))(document.querySelector(':is([data-glass-value],[role="slider"])')) || 0)
              key = name + ' @' + (along < 30 ? '00-30' : along < 60 ? '30-60' : '60-100')
            }
            // the pixels the call is asked for: the viewport, or what a scissor leaves of it
            const vp = gl.getParameter(gl.VIEWPORT)
            const sc = gl.isEnabled(gl.SCISSOR_TEST) ? gl.getParameter(gl.SCISSOR_BOX) : null
            const q = gl.createQuery()
            gl.beginQuery(ext.TIME_ELAPSED_EXT, q)
            const r = real.apply(this, a)
            gl.endQuery(ext.TIME_ELAPSED_EXT)
            me.pending.push({ q, name: key, px: sc ? sc[2] * sc[3] : vp[2] * vp[3] })
            return r
          }
        }
        for (const name of ['drawArrays', 'generateMipmap', 'texSubImage2D', 'texImage2D', 'clear']) wrap(name)
        me.poll = () => {
          me.pending = me.pending.filter((p) => {
            if (!gl.getQueryParameter(p.q, gl.QUERY_RESULT_AVAILABLE)) return true
            const ns = gl.getQueryParameter(p.q, gl.QUERY_RESULT)
            gl.deleteQuery(p.q)
            me.sums[p.name] = (me.sums[p.name] ?? 0) + ns / 1e6
            me.counts[p.name] = (me.counts[p.name] ?? 0) + 1
            me.px[p.name] = (me.px[p.name] ?? 0) + p.px
            return false
          })
        }
      }
    }
    return gl
  }
  const tick = () => {
    if (G.on) G.frames++
    for (const c of G.ctx) c.poll?.()
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
  G.dump = () => G.ctx.map((c) => ({ id: c.id, ext: c.ext, size: c.canvas.width + 'x' + c.canvas.height, gather: c.canvas.hasAttribute('data-glass-gather'), left: c.pending.length, sums: c.sums, counts: c.counts, px: c.px }))
})()`

const THUMB = `(async () => {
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

const browser = await launch()
try {
  const tab = await openTab(browser, { inject: [PROBE], phone: PHONE })
  await tab.goto(`${url}/`)
  await tab.waitFor(`!!document.querySelector(':is([data-glass-value],[role="slider"])')`)
  await sleep(4500)
  for (let pull = 0; pull < 3; pull++) {
    const g = await tab.evaluate(THUMB)
    await tab.evaluate(pull ? '__gpu.on = true' : '0')
    await tab.touch('touchStart', g.x0, g.y)
    const steps = 40
    const end = g.x0 + (g.x1 - g.x0) * to
    for (let i = 1; i <= steps; i++) {
      await tab.touch('touchMove', g.x0 + (end - g.x0) * (i / steps), g.y)
      await sleep(22)
    }
    await sleep(300)
    for (let i = steps; i >= 0; i--) {
      await tab.touch('touchMove', g.x0 + (end - g.x0) * (i / steps), g.y)
      await sleep(22)
    }
    await tab.touch('touchEnd')
    await sleep(900)
    await tab.evaluate('__gpu.on = false')
    await sleep(600)
  }
  const dump = await tab.evaluate('({ frames: __gpu.frames, ctx: __gpu.dump() })')
  const all = dump.ctx.reduce((sum, c) => sum + Object.values(c.sums).reduce((a, b) => a + b, 0), 0)
  console.log(`frames ${dump.frames}; GPU time of the calls below, a frame: ${(all / Math.max(1, dump.frames)).toFixed(3)} ms`)
  for (const c of dump.ctx) {
    console.log(`ctx ${c.id} ${c.size}${c.gather ? ' (lean)' : ''} ext=${c.ext} unread=${c.left}`)
    for (const name of Object.keys(c.sums)) console.log(`  ${name.padEnd(16)} n=${String(c.counts[name]).padStart(4)}  total ${c.sums[name].toFixed(2)} ms  each ${(c.sums[name] / c.counts[name]).toFixed(3)} ms  px/each ${Math.round(c.px[name] / c.counts[name])}`)
  }
} finally {
  await browser.close()
}
