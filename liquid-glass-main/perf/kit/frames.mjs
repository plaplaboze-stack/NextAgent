// Every page at rest and through its main motion, frame by frame on a clock that stands still
// between frames: the pictures a change to the kit must leave exactly as they are.
//
//   node perf/kit/frames.mjs --url http://127.0.0.1:5221 --dir <folder> [--pages all] [--dpr 1,2]
//        [--profile phone|desktop] [--patch <file>::<from>::<to>] [--like <reference recording>]
//
// The page's clock is frozen from before its first script (lib/clock.mjs, with the calendar fixed
// at EPOCH), its fonts are all loaded before a frame is taken, the landing page's entrance is marked
// as seen, the analytics and the star count are held back. Then the page is stepped 1/60 s at a
// time: frames 0-2 are the page at rest, the motion starts on frame 3 (pages.mjs: `frameSteps`
// where a finger on a frozen clock cannot do the timed one, else `steps`).
//
// Kept per page and dpr, in `<dir>/<page>@<dpr>x/`:
//   fNNNN.png    the screen (Page.captureScreenshot, PNG: lossless)
//   frames.json  per frame, the SHA-256 of that PNG and of every 2D canvas's pixels (the glass,
//                copied out with drawImage into a canvas of the recorder's: the page's own
//                canvases are never read back, which could move them off the GPU)
// Compare two folders with pixels.mjs.
//
// What a recording cannot hold still, and pixels.mjs is told about with a second reference: the
// text caret is hidden (it blinks on the browser's clock), a native scroll and a view transition
// run on the compositor's clock, and a few sub-pixel edges of the page's chrome are rastered a
// level or two apart from one launch of the browser to the next.
//
// --patch rewrites one string in what the server serves (no source file is touched): the control
// that a broken constant does show up as a difference.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { DESKTOP, PHONE, launch, needWebSocket, openTab, sleep } from '../lib/cdp.mjs'
import { clockSource } from '../lib/clock.mjs'
import { decodePng } from '../lib/png.mjs'
import { centre, pagesOf } from './pages.mjs'

needWebSocket()
const args = process.argv.slice(2)
const opt = (name, fallback) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : fallback)
const url = opt('url', 'http://127.0.0.1:5221').replace(/\/$/, '')
const dir = opt('dir', null)
const pages = pagesOf(opt('pages', 'all'))
const dprs = opt('dpr', '1,2').split(',').map(Number)
const profile = opt('profile', 'phone')
const patchArg = opt('patch', null)
const like = opt('like', null)
if (!dir) throw new Error('--dir <folder> for the frames')
const patch = patchArg ? [((p) => ({ file: p[0], replace: [[p[1], p[2]]] }))(patchArg.split('::'))] : []

/** 2026-12-03 09:41 in UTC: a day and an hour every demo that shows one is recorded on. */
const EPOCH = Date.UTC(2026, 11, 3, 9, 41, 0)
const STEP = 1000 / 60

// Before the clock: the browser's own frame callback (a real frame, for waiting until observers
// have been told), the landing entrance marked as played, and which canvases are 2D.
const PRELUDE = `(() => {
  if (window.__rec) return
  const nRaf = window.requestAnimationFrame.bind(window)
  try { sessionStorage.setItem('liquid-glass-entered', '1') } catch {}
  // The caret of a text field blinks on the browser's own clock: it is not drawn.
  document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '*{caret-color:transparent!important}'; document.head.append(st) })
  const flat = new WeakSet()
  const get = HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext = function (type, ...a) {
    const ctx = get.call(this, type, ...a)
    if (ctx && type === '2d') flat.add(this)
    return ctx
  }
  const idle = () => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0) })
  // The kit's pictures of the page are images it loads (an SVG in a data URL): one still loading
  // arrives on the browser's own time, in this frame or the next. A frame is taken only when none is.
  const loading = new Set()
  const nNow = performance.now.bind(performance)
  const src = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src')
  Object.defineProperty(HTMLImageElement.prototype, 'src', { ...src, set(v) {
    if (!loading.has(this)) {
      loading.add(this)
      const done = () => { loading.delete(this); this.removeEventListener('load', done); this.removeEventListener('error', done) }
      this.addEventListener('load', done); this.addEventListener('error', done)
    }
    src.set.call(this, v)
  } })
  // (React commits on tasks of its own, a few in a row: they have all run before a frame is taken.)
  const frame = async () => { await new Promise((r) => nRaf(r)); for (let i = 0; i < 6; i++) await idle(); await new Promise((r) => nRaf(r)); await idle(); await idle() }
  const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
  let scratch, sctx
  window.__rec = {
    /** A real frame of the browser has passed (layout, observers, paint), and what it queued has run. */
    late: 0,
    async settle() {
      await frame()
      if (!loading.size) return
      const t = nNow()
      while (loading.size && nNow() - t < 3000) await frame()
      if (loading.size) { this.late++; loading.clear() }
      await frame()
    },
    /** Every 2D canvas of the page, in document order: its size and the SHA-256 of its pixels. */
    async canvases() {
      scratch ??= document.createElement('canvas')
      const out = []
      for (const c of document.querySelectorAll('canvas')) {
        if (!flat.has(c)) { out.push('gl'); continue }
        if (!c.width || !c.height) { out.push('0'); continue }
        if (scratch.width !== c.width || scratch.height !== c.height) { scratch.width = c.width; scratch.height = c.height; sctx = null }
        sctx ??= get.call(scratch, '2d', { willReadFrequently: true })
        sctx.clearRect(0, 0, c.width, c.height)
        sctx.drawImage(c, 0, 0)
        const px = sctx.getImageData(0, 0, c.width, c.height).data
        out.push(c.width + 'x' + c.height + ':' + hex(await crypto.subtle.digest('SHA-256', px)).slice(0, 32))
      }
      return out
    },
  }
})()`
const CLOCK = `${clockSource({ epoch: EPOCH })};window.__clock.freeze()`

const HERO = `(document.querySelector('main .bg-stage') ?? document.querySelector('.bg-stage'))`
const boxOf = (tab, t) =>
  tab.evaluate(`(() => {
    const root = ${t.page ? 'document' : `(${HERO} ?? document)`}
    let els = [...root.querySelectorAll(${JSON.stringify(t.sel)})]
    const text = ${JSON.stringify(t.text ?? null)}
    if (text) els = els.filter((e) => (e.getAttribute('aria-label') || e.textContent || '').trim().startsWith(text))
    els = els.filter((e) => e.getClientRects().length)
    const el = els[${t.nth ?? 0}]
    if (!el) return null
    ${t.focus ? 'el.focus({ preventScroll: true })' : ''}
    const r = el.getBoundingClientRect()
    return { x: r.x, y: r.y, w: r.width, h: r.height }
  })()`)
const KEYS = { Escape: 27, Enter: 13, End: 35, Home: 36, Tab: 9, ArrowRight: 39, ArrowDown: 40 }

/** The page's steps laid on frames: `[frame, what to do]`, and the frame the recording ends on. */
function scheduleOf(page, mobile) {
  const acts = []
  let f = 3
  const down = (x, y) => (tab) => (mobile ? tab.touch('touchStart', x, y) : tab.mouse('mouseMoved', x, y).then(() => tab.mouse('mousePressed', x, y)))
  const move = (x, y) => (tab) => (mobile ? tab.touch('touchMove', x, y) : tab.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'left', buttons: 1 }))
  const up = (x, y) => (tab) => (mobile ? tab.touch('touchEnd') : tab.mouse('mouseReleased', x, y))
  const need = async (tab, t) => {
    const r = await boxOf(tab, t)
    if (!r) throw new Error(`${page.slug}: nothing on the page for ${JSON.stringify(t)}`)
    return r
  }
  for (const [kind, a, b, c, d] of page.frameSteps ?? page.steps) {
    if (kind === 'wait') f += Math.round(a / STEP)
    else if (kind === 'tap') {
      let at
      acts.push([f, async (tab) => { const r = await need(tab, a); at = [r.x + r.w / 2, r.y + r.h / 2]; await down(...at)(tab) }])
      acts.push([f + 3, (tab) => up(...at)(tab)])
      f += 4
    } else if (kind === 'drag') {
      let r
      const at = (k) => { const e = 1 - (1 - k) * (1 - k); return [r.x + r.w * (b[0] + (c[0] - b[0]) * e), r.y + r.h * (b[1] + (c[1] - b[1]) * e)] }
      acts.push([f, async (tab) => { r = await need(tab, a); await down(...at(0))(tab) }])
      for (let i = 1; i <= d; i++) acts.push([f + i, (tab) => move(...at(i / d))(tab)])
      acts.push([f + d + 1, (tab) => up(...at(1))(tab)])
      f += d + 2
    } else if (kind === 'type') {
      for (const ch of a) {
        acts.push([f, async (tab) => { await tab.send('Input.dispatchKeyEvent', { type: 'keyDown', text: ch, key: ch, unmodifiedText: ch }); await tab.send('Input.dispatchKeyEvent', { type: 'keyUp', key: ch }) }])
        f += 6
      }
    } else if (kind === 'focus') {
      acts.push([f, (tab) => need(tab, { ...a, focus: true })])
      f += 2
    } else if (kind === 'key') {
      const code = KEYS[a]
      acts.push([f, async (tab) => { await tab.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: a, code: a, windowsVirtualKeyCode: code, nativeVirtualKeyCode: code }); await tab.send('Input.dispatchKeyEvent', { type: 'keyUp', key: a, code: a, windowsVirtualKeyCode: code, nativeVirtualKeyCode: code }) }])
      f += 2
    } else if (kind === 'scroll' || kind === 'fling') {
      acts.push([f, (tab) => tab.evaluate(`window.scrollBy({ top: ${a}, behavior: 'instant' })`)])
      f += 2
    } else throw new Error(`${page.slug}: unknown step "${kind}"`)
  }
  return { acts, total: f + Math.round(Math.min(page.after, page.frameAfter ?? 4000) / STEP) }
}

const sha = (buf) => createHash('sha256').update(buf).digest('hex').slice(0, 32)

for (const page of pages) {
  for (const dpr of dprs) {
    const name = `${page.slug}@${dpr}x`
    const folder = path.join(dir, name)
    rmSync(folder, { recursive: true, force: true })
    mkdirSync(folder, { recursive: true })
    const mobile = profile !== 'desktop'
    // A launch in which the page did not open as it does (its web fonts never came, or its text
    // was set differently from the reference's page at rest: both seen about once in fifty
    // launches) is not a recording of anything: it is made again, and how often is kept.
    for (let attempt = 0, again = true; again; attempt++) {
    again = false
    const browser = await launch()
    try {
      const tab = await openTab(browser, { phone: mobile ? { ...PHONE, dpr } : { ...DESKTOP, dpr }, inject: [PRELUDE, CLOCK], patch })
      await tab.send('Network.setBlockedURLs', { urls: ['*v.akalan.dev*', '*api.github.com*'] })
      const problems = []
      tab.on('Runtime.exceptionThrown', (e) => problems.push((e.exceptionDetails.exception?.description ?? e.exceptionDetails.text).slice(0, 200)))
      await tab.goto(url + page.path)
      await tab.waitFor(`document.fonts.status === 'loaded'`)
      // The page's scripts run and hydrate in real time (the frozen clock holds only its timers and frames).
      await sleep(1500)
      await tab.evaluate(`Promise.all([...document.fonts].map((f) => f.load().catch(() => {}))).then(() => document.fonts.ready).then(() => 1)`)
      const step = async (n) => {
        for (let i = 0; i < n; i++) {
          await tab.evaluate(`__clock.frame(1, ${STEP}).then(() => __rec.settle())`)
        }
      }
      await step(Math.round((page.settle + 400) / STEP))
      await centre(tab)
      await step(90)
      const fontsBefore = await tab.evaluate(`[...document.fonts].filter((f) => f.status === 'loaded').length + '/' + document.fonts.size`)
      if ((fontsBefore.startsWith('0/') || fontsBefore.split('/')[0] !== fontsBefore.split('/')[1]) && attempt < 4) {
        process.stdout.write(`\r${name}: fonts ${fontsBefore}, again\n`)
        again = true
        continue
      }
      const { acts, total } = scheduleOf(page, mobile)
      const frames = []
      for (let f = 0; f < total; f++) {
        for (const [at, act] of acts) {
          if (at !== f) continue
          await act(tab)
          // The browser hands an input (and a scroll's event) to the page on a frame of its own:
          // it has arrived before the clock is stepped, in every recording.
          await tab.evaluate(`__rec.settle().then(() => __rec.settle())`)
        }
        await step(1)
        const png = Buffer.from((await tab.send('Page.captureScreenshot', { format: 'png', fromSurface: true, captureBeyondViewport: false })).data, 'base64')
        writeFileSync(path.join(folder, `f${String(f).padStart(4, '0')}.png`), png)
        if (f === 0 && like && attempt < 3 && existsSync(path.join(like, name, 'f0000.png'))) {
          const x = decodePng(readFileSync(path.join(like, name, 'f0000.png'))), y = decodePng(png)
          let n = 0
          if (x.data.length !== y.data.length) n = Infinity
          else for (let i = 0; i < x.data.length; i += 4) if (x.data[i] !== y.data[i] || x.data[i + 1] !== y.data[i + 1] || x.data[i + 2] !== y.data[i + 2]) n++
          if (n > 500) {
            process.stdout.write(`\r${name}: at rest ${n} px from --like, again\n`)
            again = true
            break
          }
        }
        frames.push({ f, png: sha(png), canvases: await tab.evaluate(`__rec.canvases()`) })
        if (f % 20 === 0) process.stdout.write(`\r${name} ${f + 1}/${total}   `)
      }
      if (again) continue
      const fonts = await tab.evaluate(`[...document.fonts].map((f) => [f.family, f.weight, f.status, f.unicodeRange.slice(0, 14)].join(' ')).sort()`)
      writeFileSync(path.join(folder, 'frames.json'), JSON.stringify({ fonts, fontsBefore, url, page: page.slug, dpr, profile, epoch: EPOCH, rest: 3, patched: Object.fromEntries(tab.applied), problems, attempts: attempt + 1, late: await tab.evaluate(`__rec.late`), frames }))
      process.stdout.write(`\r${name} ${total} frames${problems.length ? `   page errors: ${problems.length}` : ''}        \n`)
      if (patch.length && !tab.applied.size) throw new Error(`--patch: nothing served matched "${patch[0].file}"`)
    } finally {
      await browser.close()
    }
    }
  }
}
