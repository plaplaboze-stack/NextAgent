// Proof, on the real pages, that what the GPU is no longer asked for was empty anyway (the engine's
// cut of a draw to its glass and shadow, `shownOf` in engine.ts; the lean's cut to as far as it
// shows, `shownWithin` in glass-gather.ts), and that a changed lean shader gives the pixels of the
// old one. Phone profile, the processor not slowed (this is about pixels, not time).
//
//   node perf/glass/twin.mjs --url <build>                 every draw that is cut short (a scissor) is drawn once more in
//                                                          full, and every pixel outside the cut must be empty; every frame
//                                                          of the lean is drawn with the old shader too (--ref, a git ref:
//                                                          origin/main by default), and the two must be the same pixels
//   node perf/glass/twin.mjs --url <old build> --bound     the old code as it is: wherever the bound says the lean shows
//                                                          nothing, or only so far out, the old frame must be empty there
//
// --pages a,b,c (docs pages walked and pressed; all by default), --desktop.
import { PHONE, DESKTOP, needWebSocket, launch, openTab, sleep } from '../lib/cdp.mjs'
needWebSocket()
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const args = process.argv.slice(2)
const opt = (name, fallback) => { const i = args.indexOf(`--${name}`); return i < 0 ? fallback : args[i + 1] }
const url = opt('url', 'http://127.0.0.1:5212').replace(/\/$/, '')
const bound = args.includes('--bound')
const desktop = args.includes('--desktop')
const pages = (opt('pages', 'button,action-button,button-group,tabs,badge,slide-to-confirm,card,search,dialog,accordion,toast,select,dropdown-menu,popover,menu,sweep,slider,switch,checkbox')).split(',').filter(Boolean)

const old = execFileSync('git', ['show', `${opt('ref', 'origin/main')}:src/components/liquid-glass/glass-gather.ts`], { encoding: 'utf8', cwd: path.dirname(fileURLToPath(import.meta.url)) })
const cut = (name) => { const m = old.match(new RegExp('const ' + name + ' = `([\\s\\S]*?)`')); if (!m) throw new Error('no ' + name); return m[1] }
const OLD = { vs: cut('VERTEX'), fs: cut('FRAGMENT') }

const PROBE = `(() => {
  const BOUND = ${bound}
  const OLD = ${JSON.stringify(OLD)}
  const side = () => ({ draws: 0, cut: 0, cutShare: 0, badDraws: 0, badPx: 0, worst: 0, compared: 0, diffDraws: 0, diffPx: 0, diffMax: 0, blank: 0, blankBad: 0, part: 0, partBad: 0, whole: 0, ring: 0 })
  const T = (window.__twin = { engine: side(), lean: side(), errors: [], where: [] })
  const real = WebGL2RenderingContext.prototype.drawArrays
  const olds = new WeakMap()
  const SHOWS = 0.19
  const shownWithin = (a, b, l, reach) => {
    const most = (dist) => dist * a * Math.exp(-dist / l) + b * Math.exp((-2 * dist) / l)
    if ((a * l) / Math.E + b * Math.exp(-96 / l) < SHOWS) return 0
    if (most(reach) >= SHOWS) return reach
    let lo = Math.min(l, reach)
    if (most(lo) < SHOWS) return lo
    let hi = reach
    for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if (most(mid) >= SHOWS) lo = mid; else hi = mid }
    return hi
  }
  const read = (gl, vp) => { const px = new Uint8Array(vp[2] * vp[3] * 4); gl.readPixels(vp[0], vp[1], vp[2], vp[3], gl.RGBA, gl.UNSIGNED_BYTE, px); return px }
  // pixels that are not empty outside a box (x, y from the bottom left of the viewport, as a scissor is)
  const outside = (px, vp, box) => {
    let n = 0, worst = 0
    const w = vp[2], h = vp[3]
    for (let y = 0; y < h; y++) {
      const inY = box && y >= box[1] - vp[1] && y < box[1] - vp[1] + box[3]
      for (let x = 0; x < w; x++) {
        if (inY && x >= box[0] - vp[0] && x < box[0] - vp[0] + box[2]) { x = box[0] - vp[0] + box[2] - 1; continue }
        const i = (y * w + x) * 4
        const m = Math.max(px[i], px[i + 1], px[i + 2], px[i + 3])
        if (m) { n++; if (m > worst) worst = m }
      }
    }
    return { n, worst }
  }
  const uni = (gl, p, name) => gl.getUniform(p, gl.getUniformLocation(p, name))
  const oldOf = (gl, now) => {
    let p = olds.get(gl)
    if (p) return p
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s }
    p = gl.createProgram()
    gl.attachShader(p, sh(gl.VERTEX_SHADER, OLD.vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, OLD.fs))
    gl.bindAttribLocation(p, gl.getAttribLocation(now, 'aPos'), 'aPos')
    gl.linkProgram(p)
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('old shader: ' + gl.getProgramInfoLog(p))
    olds.set(gl, p)
    return p
  }
  const copyUniforms = (gl, from, to) => {
    gl.useProgram(to)
    const n = gl.getProgramParameter(from, gl.ACTIVE_UNIFORMS)
    for (let i = 0; i < n; i++) {
      const info = gl.getActiveUniform(from, i)
      const at = gl.getUniformLocation(to, info.name)
      if (!at) continue
      const v = gl.getUniform(from, gl.getUniformLocation(from, info.name))
      if (info.type === gl.FLOAT) gl.uniform1f(at, v)
      else if (info.type === gl.FLOAT_VEC2) gl.uniform2fv(at, v)
      else if (info.type === gl.FLOAT_VEC3) gl.uniform3fv(at, v)
      else if (info.type === gl.FLOAT_VEC4) gl.uniform4fv(at, v)
      else if (info.type === gl.SAMPLER_2D || info.type === gl.INT) gl.uniform1i(at, v)
      else throw new Error('uniform type ' + info.type + ' ' + info.name)
    }
    gl.useProgram(from)
  }
  WebGL2RenderingContext.prototype.drawArrays = function (mode, first, count) {
    const gl = this
    try {
      const c = gl.canvas
      const lean = !!c.hasAttribute && c.hasAttribute('data-glass-gather')
      const sweep = !!c.hasAttribute && c.hasAttribute('data-sweep-band')
      if (!sweep && !gl.getParameter(gl.FRAMEBUFFER_BINDING) && !window.__twinOff) {
        const vp = gl.getParameter(gl.VIEWPORT)
        const sc = gl.isEnabled(gl.SCISSOR_TEST) ? gl.getParameter(gl.SCISSOR_BOX) : null
        const s = lean ? T.lean : T.engine
        s.draws++
        if (lean && !BOUND) {
          // the old shader and the new one, on this frame's own numbers and picture, in full
          const now = gl.getParameter(gl.CURRENT_PROGRAM)
          const was = oldOf(gl, now)
          copyUniforms(gl, now, was)
          if (sc) gl.disable(gl.SCISSOR_TEST)
          gl.useProgram(was)
          real.call(gl, mode, first, count)
          const a = read(gl, vp)
          gl.useProgram(now)
          real.call(gl, mode, first, count)
          const b = read(gl, vp)
          let n = 0, most = 0
          for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) { n++; const d = Math.abs(a[i] - b[i]); if (d > most) most = d }
          s.compared++
          if (uni(gl, now, 'uRing') > 0) s.ring++
          if (n) { s.diffDraws++; s.diffPx += n; if (most > s.diffMax) s.diffMax = most }
          if (sc) {
            const o = outside(b, vp, sc)
            s.cut++
            s.cutShare += (sc[2] * sc[3]) / (vp[2] * vp[3])
            if (o.n) { s.badDraws++; s.badPx += o.n; if (o.worst > s.worst) s.worst = o.worst }
            gl.enable(gl.SCISSOR_TEST)
          }
        } else if (lean && BOUND) {
          // the old code: its own frame, read back, against what the new code's bound says of it
          const p = gl.getParameter(gl.CURRENT_PROGRAM)
          const r = real.call(gl, mode, first, count)
          const px = read(gl, vp)
          const ring = uni(gl, p, 'uRing'), span = uni(gl, p, 'uSpan'), reach = uni(gl, p, 'uReach'), le = uni(gl, p, 'uLean'), wave = uni(gl, p, 'uWave'), scale = uni(gl, p, 'uScale')
          const o = uni(gl, p, 'uO'), dpr = uni(gl, p, 'uDpr')
          const far = ring > 0 ? reach : shownWithin(Math.abs(uni(gl, p, 'uGather')) * le[0], Math.abs(uni(gl, p, 'uHaze')) * wave[0] * scale, le[1] * span, reach)
          if (ring > 0) s.ring++
          if (far <= 0) {
            s.blank++
            const q = outside(px, vp, null)
            if (q.n) { s.blankBad++; s.badPx += q.n; if (q.worst > s.worst) s.worst = q.worst }
          } else {
            const x0 = Math.max(0, Math.floor((o[0] - far - 1) * dpr)), x1 = Math.min(vp[2], Math.ceil((o[0] + far + 1) * dpr))
            const y0 = Math.max(0, Math.floor((o[1] - far - 1) * dpr)), y1 = Math.min(vp[3], Math.ceil((o[1] + far + 1) * dpr))
            if (x1 - x0 < vp[2] || y1 - y0 < vp[3]) {
              s.part++
              s.cutShare += ((x1 - x0) * (y1 - y0)) / (vp[2] * vp[3])
              const q = outside(px, vp, [x0, vp[3] - y1, x1 - x0, y1 - y0])
              if (q.n) { s.partBad++; s.badPx += q.n; if (q.worst > s.worst) s.worst = q.worst }
            } else s.whole++
          }
          return r
        } else if (sc) {
          // the engine: the frame the new code cuts short, drawn in full first
          gl.disable(gl.SCISSOR_TEST)
          real.call(gl, mode, first, count)
          const o = outside(read(gl, vp), vp, sc)
          s.cut++
          s.cutShare += (sc[2] * sc[3]) / (vp[2] * vp[3])
          if (o.n) { s.badDraws++; s.badPx += o.n; if (o.worst > s.worst) s.worst = o.worst; if (T.where.length < 12) T.where.push(location.pathname + ' ' + vp[2] + 'x' + vp[3] + ' box ' + Array.from(sc).join(',') + ' px ' + o.n + ' max ' + o.worst) }
          gl.enable(gl.SCISSOR_TEST)
        }
      }
    } catch (e) { if (T.errors.length < 8) T.errors.push(String(e && e.stack || e)) }
    return real.call(gl, mode, first, count)
  }
})()`

const THUMB = `(async () => {
  const s = document.querySelector(':is([data-glass-value],[role="slider"])')
  const t = s.querySelector('[data-glass-slide="thumb"]')
  let last = null
  for (let i = 0; i < 100; i++) { const b = t.getBoundingClientRect(); if (last && Math.abs(b.left - last.left) < 0.3) break; last = b; await new Promise((r) => setTimeout(r, 90)) }
  const a = s.getBoundingClientRect(), b = t.getBoundingClientRect()
  return { x0: b.left + b.width / 2, y: b.top + b.height / 2, x1: a.right - 6 }
})()`

const report = async (tab, label) => {
  const t = await tab.evaluate('__twin')
  const line = (name, s) => bound
    ? `  ${name}: draws ${s.draws}; the bound says nothing shows ${s.blank} (not empty: ${s.blankBad}), a part ${s.part} (not empty outside: ${s.partBad}; the part is ${(100 * s.cutShare / Math.max(1, s.part)).toFixed(0)} % of the field), all of it ${s.whole}, with a ripple ${s.ring}; pixels over ${s.badPx}, largest ${s.worst}`
    : `  ${name}: draws ${s.draws}; cut short ${s.cut} (to ${(100 * s.cutShare / Math.max(1, s.cut)).toFixed(0)} % of the canvas), of which not empty outside the cut: ${s.badDraws} (${s.badPx} px, largest ${s.worst})` + (name === 'lean' ? `; old shader against new on ${s.compared} frames (${s.ring} with a ripple): ${s.diffDraws} differ (${s.diffPx} values, largest ${s.diffMax})` : '')
  console.log(label)
  if (!bound) console.log(line('engine', t.engine))
  console.log(line('lean', t.lean))
  for (const w of t.where) console.log('    ' + w)
  for (const e of t.errors) console.log('    error: ' + e.split('\n').slice(0, 3).join(' | '))
  await tab.evaluate(`(() => { for (const k of ['engine', 'lean']) for (const n of Object.keys(__twin[k])) __twin[k][n] = 0; __twin.where.length = 0; __twin.errors.length = 0 })()`)
}

const browser = await launch()
try {
  const tab = await openTab(browser, { inject: [PROBE], phone: desktop ? DESKTOP : PHONE })
  const press = (type, x, y) => (desktop ? tab.mouse(type === 'touchStart' ? 'mousePressed' : type === 'touchEnd' ? 'mouseReleased' : 'mouseMoved', x, y) : tab.touch(type, x, y))
  let lastXY = [0, 0]
  const down = async (x, y) => { lastXY = [x, y]; if (desktop) await tab.mouse('mouseMoved', x, y); await press('touchStart', x, y) }
  const move = async (x, y) => { lastXY = [x, y]; await press('touchMove', x, y) }
  const up = async () => { await press('touchEnd', lastXY[0], lastXY[1]) }
  await tab.goto(`${url}/`)
  await tab.waitFor(`!!document.querySelector(':is([data-glass-value],[role="slider"])')`)
  await sleep(4500)
  // the slide pulled most of the way and back, twice, slowly: frames where the lean shows nothing, a part, all
  for (let n = 0; n < 2; n++) {
    const g = await tab.evaluate(THUMB)
    await down(g.x0, g.y)
    const end = g.x0 + (g.x1 - g.x0) * 0.8
    for (let i = 1; i <= 60; i++) { await move(g.x0 + (end - g.x0) * (i / 60), g.y); await sleep(30) }
    await sleep(300)
    for (let i = 60; i >= 0; i--) { await move(g.x0 + (end - g.x0) * (i / 60), g.y); await sleep(30) }
    await up()
    await sleep(1200)
  }
  await report(tab, 'landing page: the slide pulled to four fifths and back, twice')
  // to the end: the lean, the blow, the ripple, the wave, the docs
  {
    const g = await tab.evaluate(THUMB)
    await down(g.x0, g.y)
    for (let i = 1; i <= 40; i++) { await move(g.x0 + (g.x1 - g.x0) * (i / 40), g.y); await sleep(30) }
    await sleep(200)
    await up()
    await tab.waitFor(`location.pathname.endsWith('/docs')`, 20000)
    await sleep(6000)
  }
  await report(tab, 'landing page: the slide pulled to its end, the turn, the docs index')
  // the docs index, scrolled through
  const scrollThrough = async () => {
    const tall = await tab.evaluate('document.documentElement.scrollHeight')
    for (let y = 0; y < tall; y += 500) { await tab.evaluate(`scrollTo(0, ${y})`); await sleep(350) }
    await tab.evaluate('scrollTo(0, 0)')
    await sleep(300)
  }
  await scrollThrough()
  await report(tab, 'docs index, scrolled through')
  for (const slug of pages) {
    await tab.goto(`${url}/docs/${slug}`)
    await sleep(1500)
    const tall = await tab.evaluate('document.documentElement.scrollHeight')
    let taps = 0
    for (let y = 0; y < tall; y += 500) {
      await tab.evaluate(`scrollTo(0, ${y})`)
      await sleep(300)
      // press what glass is on the screen now (hosts, and the buttons inside the examples)
      const targets = await tab.evaluate(`[...document.querySelectorAll('main [data-glass-host], main [role="slider"], main [role="switch"], main [role="checkbox"], main [role="tab"], main [role="combobox"]')].map((el) => el.getBoundingClientRect()).filter((b) => b.width > 8 && b.height > 8 && b.top > 60 && b.bottom < innerHeight - 10 && b.left >= 0 && b.right <= innerWidth).slice(0, 5).map((b) => [b.left + b.width / 2, b.top + b.height / 2])`)
      for (const [x, y2] of targets) {
        if (!(await tab.evaluate(`location.pathname.endsWith('/docs/${slug}')`).catch(() => false))) break
        await down(x, y2)
        await sleep(90)
        await move(x + 30, y2)
        await sleep(90)
        await up()
        await sleep(450)
        taps++
        // what a press opened is closed again
        await tab.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }).catch(() => {})
        await tab.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }).catch(() => {})
        await sleep(200)
      }
    }
    await sleep(1500)
    if (await tab.evaluate('!!window.__twin').catch(() => false)) await report(tab, `/docs/${slug} (${taps} presses)`)
    else console.log(`/docs/${slug}: the page was left`)
  }
  // frames with a ripple: toasts arriving (a gather and its ripple) and the theme switch (the band's turn)
  {
    await tab.goto(`${url}/docs/toast`)
    await sleep(2000)
    const tall = await tab.evaluate('document.documentElement.scrollHeight')
    let taps = 0
    for (let y = 0; y < Math.min(tall, 4000); y += 450) {
      await tab.evaluate(`scrollTo(0, ${y})`)
      await sleep(400)
      const targets = await tab.evaluate(`[...document.querySelectorAll('main button')].filter((el) => el.querySelector('canvas') || el.closest('[data-glass-host]') || el.hasAttribute('data-glass-host')).map((el) => el.getBoundingClientRect()).filter((b) => b.width > 8 && b.height > 8 && b.top > 70 && b.bottom < innerHeight - 10).slice(0, 2).map((b) => [b.left + b.width / 2, b.top + b.height / 2])`)
      for (const [x, y2] of targets) {
        for (let n = 0; n < 2; n++) { await down(x, y2); await sleep(60); await up(); await sleep(1300); taps++ }
      }
    }
    await sleep(2500)
    await report(tab, `/docs/toast, its buttons tapped (${taps} taps)`)
    await tab.evaluate('scrollTo(0, 0)')
    await sleep(500)
    for (let n = 0; n < 2; n++) {
      const at = await tab.evaluate(`(() => { const el = [...document.querySelectorAll('header button')].find((b) => /theme|tema/i.test(b.getAttribute('aria-label') || '')); if (!el) return null; const b = el.getBoundingClientRect(); return b.width ? [b.left + b.width / 2, b.top + b.height / 2] : null })()`)
      if (!at) { console.log('no theme switch on the screen'); break }
      await down(at[0], at[1]); await sleep(60); await up()
      await sleep(4500)
    }
    await report(tab, 'the theme switch, twice')
  }
} finally {
  await browser.close()
}
