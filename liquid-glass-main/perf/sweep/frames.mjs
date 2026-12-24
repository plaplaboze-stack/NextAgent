// The sweep, frame by frame, on a virtual clock: what it looks like, for comparing two versions
// of the code pixel by pixel. Every frame at 60 fps is a lossless PNG of the screen, and the glass
// canvases (the lean, the wave) are read back as they were drawn (gl.readPixels, right after the
// frame's draws) and kept as raw RGBA. The order of what happened in each frame (pictures of the
// page, draws, the cut, the transition) is kept too.
//
//   node perf/sweep/frames.mjs --url http://127.0.0.1:5193 --dir /tmp/rec-new
//   node perf/sweep/frames.mjs --url <url> --dir <dir> --scenario theme --page /docs [--desktop]   # the header's theme switch
//   node perf/sweep/pixels.mjs /tmp/rec-old /tmp/rec-new      # see pixels.mjs
//
// The clock is the one of video/capture/cdp.mjs (time stands still while a frame is worked out,
// so a long frame is invisible here: this is the look, not the speed), with two changes: an
// animation the page drives itself (paused, its currentTime set by the page: the kept control's
// fade) is left to the page, and Math.random is seeded. Phone profile, no throttling.
import { DESKTOP, PHONE, needWebSocket, launch, openTab, sleep } from '../lib/cdp.mjs'
import { CLOCK } from '../lib/clock.mjs'
needWebSocket()
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'
import { BUTTON, CENTER, READY as THEME_READY } from './theme.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const PROBE = readFileSync(path.join(here, 'probe.js'), 'utf8')
const args = process.argv.slice(2)
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`)
  return i < 0 ? fallback : args[i + 1]
}
const url = opt('url', 'http://127.0.0.1:5180').replace(/\/$/, '')
const dir = opt('dir', null)
const after = Number(opt('after', 20))
/** `theme`: the header's theme switch pressed (theme.mjs) on `--page`, in place of the slide. */
const theme = opt('scenario', 'landing') === 'theme'
const page = opt('page', '/')
const desktop = args.includes('--desktop')
if (!dir) throw new Error('--dir <folder> for the frames')

// The glass canvases, read back right after the frame's draws (before the browser shows them and
// clears them): one copy a canvas a frame, the last of its draws.
const READBACK = `(() => {
  const shots = new Map()
  const pending = new Set()
  const tagOf = (c) => (c.hasAttribute('data-glass-gather') ? 'lean' : c.hasAttribute('data-sweep-band') ? 'wave' : null)
  const fbOf = new WeakMap()
  for (const Ctx of [WebGLRenderingContext, WebGL2RenderingContext]) {
    const bind = Ctx.prototype.bindFramebuffer
    Ctx.prototype.bindFramebuffer = function (t, fb) { fbOf.set(this, fb); return bind.call(this, t, fb) }
    const draw = Ctx.prototype.drawArrays
    Ctx.prototype.drawArrays = function (...a) {
      const r = draw.apply(this, a)
      const c = this.canvas
      const tag = c && c.hasAttribute && tagOf(c)
      // (Only a draw onto the canvas itself: an offscreen pass, a blur, is not what is seen.)
      if (tag && !fbOf.get(this) && !pending.has(this)) {
        pending.add(this)
        queueMicrotask(() => {
          pending.delete(this)
          const gl = this
          const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight
          const px = new Uint8Array(w * h * 4)
          gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px)
          shots.set(tag, { w, h, px, x: c.style.left, y: c.style.top })
        })
      }
      return r
    }
  }
  window.__shots = {
    take() {
      const out = {}
      for (const [tag, s] of shots) {
        let bin = ''
        for (let i = 0; i < s.px.length; i += 0x8000) bin += String.fromCharCode.apply(null, s.px.subarray(i, i + 0x8000))
        out[tag] = { w: s.w, h: s.h, x: s.x, y: s.y, b64: btoa(bin) }
      }
      shots.clear()
      return out
    },
  }
})()`

const TIMED_DRAWDOM = {
  file: 'dom-snapshot.ts',
  replace: [
    ['export function drawDom(ctx, root, options) {', 'function __drawDomInner(ctx, root, options) {'],
    ['//# sourceMappingURL=', 'export function drawDom(ctx, root, options) { try { return __drawDomInner(ctx, root, options) } finally { window.__probe?.drawDom(0, new Error().stack, options) } }\n//# sourceMappingURL='],
  ],
}

rmSync(dir, { recursive: true, force: true })
mkdirSync(dir, { recursive: true })
const browser = await launch()
const log = { url, frames: [] }
try {
  const tab = await openTab(browser, { inject: [PROBE, CLOCK, READBACK], patch: args.includes('--prod') ? [] : [TIMED_DRAWDOM], phone: desktop ? DESKTOP : PHONE })
  // The header's star count is fetched live, and would be another number in another recording.
  await tab.send('Network.setBlockedURLs', { urls: ['*v.akalan.dev*', '*api.github.com*'] })
  await tab.goto(`${url}${theme ? page : '/'}`)
  await tab.waitFor(theme ? THEME_READY : `!!document.querySelector(':is([data-glass-value],[role="slider"]) [data-glass-slide="thumb"]') && document.fonts.status === 'loaded'`)
  // Every module the turn needs, fetched before the clock stands still (the docs are preloaded on
  // the slide's end in real time, and must be there by the end of the lean however slow a frame is).
  await tab.evaluate(`Promise.all([...document.querySelectorAll('link[rel=modulepreload]')].map(() => 0))`)
  await sleep(3500)
  if (theme) {
    // The kit, fetched before the clock stands still, as a hand on the switch fetches it (its
    // focus is what a hand coming onto it sets off too): the press finds it there in both recordings.
    await tab.evaluate(`${BUTTON}.focus(); ${BUTTON}.blur()`)
    await sleep(1500)
  }
  await tab.evaluate('__clock.freeze(); __probe.start()')
  // The slide is ended from the keyboard (End), on frame 2: a finger scripted frame by frame on a
  // clock that stands still is not taken whole by the slide (its moves arrive on the browser's own
  // frames), and what is compared here is two versions given the same input. From there the thumb
  // runs to the end, the page leans in, is struck and turns, as it does under a finger.
  let f = 0
  let outAt = -1
  for (; f < 900; f++) {
    if (f === 2 && theme) {
      // The switch is pressed with the mouse (on the phone too: the same input in both recordings,
      // and the kit is already there, so the touch's own reach would add nothing).
      const at = await tab.evaluate(CENTER)
      await tab.mouse('mousePressed', at.x, at.y)
      await tab.mouse('mouseReleased', at.x, at.y)
    } else if (f === 2) {
      await tab.evaluate(`document.querySelector(':is([data-glass-value] input,[role="slider"])').focus()`)
      await tab.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'End', code: 'End', windowsVirtualKeyCode: 35 })
      await tab.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'End', code: 'End', windowsVirtualKeyCode: 35 })
    }
    await tab.evaluate('__clock.frame(1, 1000 / 60)')
    const shot = await tab.send('Page.captureScreenshot', { format: 'png', fromSurface: true })
    const name = `f${String(f).padStart(4, '0')}`
    writeFileSync(path.join(dir, `${name}.png`), Buffer.from(shot.data, 'base64'))
    const canv = await tab.evaluate('__shots.take()')
    const kept = {}
    for (const [tag, c] of Object.entries(canv)) {
      writeFileSync(path.join(dir, `${name}.${tag}.rgba.gz`), gzipSync(Buffer.from(c.b64, 'base64')))
      kept[tag] = { w: c.w, h: c.h, x: c.x, y: c.y }
    }
    const order = await tab.evaluate('__probe.cut()')
    const marks = await tab.evaluate('__probe.marks.splice(0).map((m) => m.name)')
    const value = await tab.evaluate(`((s) => s?.getAttribute('data-glass-value') ?? s?.getAttribute('aria-valuenow'))(document.querySelector(':is([data-glass-value],[role="slider"])')) ?? null`)
    log.frames.push({ f, order, marks, value, canvases: kept })
    if (f === 240 && !log.frames.some((x) => x.marks.includes('sweep-on')))
      throw new Error(theme ? 'the theme switch did not turn the page' : `the slide did not turn the page; its value by frame: ${log.frames.map((x) => x.value).join(' ')}`)
    if (marks.includes('wave-out') && outAt < 0) outAt = f
    if (outAt >= 0 && f >= outAt + after) break
    if (f % 20 === 0) process.stdout.write(`\rframe ${f}${outAt >= 0 ? ' (wave out)' : ''}   `)
  }
  process.stdout.write(`\r${f + 1} frames in ${dir}\n`)
  log.applied = Object.fromEntries(tab.applied)
  writeFileSync(path.join(dir, 'frames.json'), JSON.stringify(log, null, 1))
  await tab.close()
} finally {
  await browser.close()
}
