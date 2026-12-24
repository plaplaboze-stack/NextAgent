// Each tile of the docs index as it looks once its demo is shown, for comparing pixel by pixel: the
// tiles the landing page's slide opened (their demos put up after the turn) against the server's
// page (every demo put up at once). Phone profile, the processor not slowed.
//
//   node perf/tiles/look.mjs --url <url> --dir <out>              # opened by the slide
//   node perf/tiles/look.mjs --url <url> --dir <out> --server     # /docs loaded as it is
//   node perf/tiles/look.mjs --compare <old>,<old again>,… <new>,<new again>,…   # tile by tile, with the noise
//
// Each tile is brought to the middle of the screen, its glass given time to settle, and the page's
// own animations (CSS and Web Animations) are set to their start and paused, so that two captures
// of the same page agree; what the page moves by itself (a frame loop, a clock) still differs, and
// now and then a glass a little: that is the noise, measured between captures of the same code
// (take three a side). A difference where every capture of each side agrees is a change in the look.
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import path from 'node:path'
import { decodePng } from '../lib/png.mjs'

const args = process.argv.slice(2)
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`)
  return i < 0 ? fallback : args[i + 1]
}

if (args.includes('--compare')) {
  const i = args.indexOf('--compare')
  const [olds, news] = args.slice(i + 1, i + 3).map((x) => x?.split(',').filter(Boolean))
  if (!olds?.length || !news?.length) throw new Error('usage: look.mjs --compare <old>[,<old again>…] <new>[,<new again>…]')
  const tiles = JSON.parse(readFileSync(path.join(olds[0], 'tiles.json'), 'utf8'))
  const png = (dir, n) => decodePng(readFileSync(path.join(dir, `tile-${String(n).padStart(2, '0')}.png`)))
  const far = (x, y, p) => Math.max(Math.abs(x[p] - y[p]), Math.abs(x[p + 1] - y[p + 1]), Math.abs(x[p + 2] - y[p + 2]), Math.abs(x[p + 3] - y[p + 3]))
  let above = 0
  for (const t of tiles) {
    const a = olds.map((d) => png(d, t.index))
    const b = news.map((d) => png(d, t.index))
    const size = (x) => `${x.width}x${x.height}`
    if (![...a, ...b].every((x) => size(x) === size(a[0]))) {
      console.log(`${String(t.index).padStart(2)} ${t.slug.padEnd(18)} SIZE ${[...a, ...b].map(size).join(' ')}`)
      above++
      continue
    }
    // Noise: a pixel that differs between two captures of the same code (either side). Clean: one
    // that is the same in every capture of old, the same in every capture of new, and not the same
    // in the two: a change in the look.
    let noise = 0
    let clean = 0
    let most = 0
    for (let p = 0; p < a[0].data.length; p += 4) {
      const still = a.every((x) => !far(x.data, a[0].data, p)) && b.every((x) => !far(x.data, b[0].data, p))
      if (!still) {
        noise++
        continue
      }
      const d = far(a[0].data, b[0].data, p)
      if (!d) continue
      clean++
      if (d > most) most = d
    }
    const verdict = clean && most > 1 ? 'ABOVE THE NOISE' : clean ? 'same (±1)' : 'same'
    if (most > 1) above++
    console.log(`${String(t.index).padStart(2)} ${t.slug.padEnd(18)} ${size(a[0])}  noise ${noise} px  changed where every capture agrees: ${clean} px (max ${most})  ${verdict}`)
  }
  console.log(above ? `${above} tiles differ above the noise` : 'every tile within the noise')
  process.exit(above ? 1 : 0)
}

const { needWebSocket, launch, openTab, sleep } = await import('../lib/cdp.mjs')
needWebSocket()
const url = opt('url', null)?.replace(/\/$/, '')
const dir = opt('dir', null)
if (!url?.startsWith('http') || !dir) throw new Error('usage: look.mjs --url <url> --dir <out> [--server]')
mkdirSync(dir, { recursive: true })
const TILES = `[...document.querySelectorAll('article.group\\\\/tile')]`
const browser = await launch()
try {
  // (The demos that show the date or the time read it once, with new Date(): it is set to one
  // morning, so that captures minutes apart agree. Date.now, which timers use, is left alone.)
  const STILL_CLOCK = `(() => {
    const D = Date
    const at = D.UTC(2026, 11, 3, 6, 41)
    function Still(...a) { return new.target ? (a.length ? new D(...a) : new D(at)) : D() }
    Still.prototype = D.prototype
    Object.setPrototypeOf(Still, D)
    window.Date = Still
  })()`
  const tab = await openTab(browser, { inject: [STILL_CLOCK] })
  if (args.includes('--server')) {
    await tab.goto(`${url}/docs`)
    await tab.waitFor(`document.fonts.status === 'loaded' && ${TILES}.length > 0`)
  } else {
    await tab.goto(`${url}/`)
    await tab.waitFor(`!!document.querySelector(':is([data-glass-value],[role="slider"]) [data-glass-slide="thumb"]') && document.fonts.status === 'loaded'`)
    await sleep(1500)
    await tab.evaluate(`document.querySelector(':is([data-glass-value] input,[role="slider"])').focus()`)
    await tab.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'End', code: 'End', windowsVirtualKeyCode: 35 })
    await tab.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'End', code: 'End', windowsVirtualKeyCode: 35 })
    await tab.waitFor(`location.pathname.includes('/docs') && !!document.querySelector('article')`, 30000)
    await tab.waitFor(`!document.documentElement.hasAttribute('data-sweep')`, 30000)
  }
  // Every demo shown (none held), and a moment for what they put up.
  await tab.waitFor(`${TILES}.every((a) => a.firstElementChild.firstElementChild && !a.firstElementChild.hasAttribute('data-held'))`, 60000)
  await sleep(2000)
  const tiles = await tab.evaluate(`${TILES}.map((a, index) => ({ index, slug: (a.querySelector('a[href]')?.getAttribute('href') ?? '').split('/').pop() }))`)
  for (const t of tiles) {
    await tab.evaluate(`${TILES}[${t.index}].scrollIntoView({ block: 'center', behavior: 'instant' })`)
    await sleep(1200)
    await tab.evaluate(`(async () => {
      for (const a of document.getAnimations()) { try { a.currentTime = 0; a.pause() } catch {} }
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
    })()`)
    await sleep(400)
    const r = await tab.evaluate(`(() => { const r = ${TILES}[${t.index}].getBoundingClientRect(); return { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height } })()`)
    const shot = await tab.send('Page.captureScreenshot', { format: 'png', clip: { ...r, scale: 1 } })
    writeFileSync(path.join(dir, `tile-${String(t.index).padStart(2, '0')}.png`), Buffer.from(shot.data, 'base64'))
    await tab.evaluate(`document.getAnimations().forEach((a) => { try { a.play() } catch {} })`)
  }
  writeFileSync(path.join(dir, 'tiles.json'), JSON.stringify(tiles))
  console.log(`${tiles.length} tiles captured in ${dir}`)
  await tab.close()
} finally {
  await browser.close()
}
