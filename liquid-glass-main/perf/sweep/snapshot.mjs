// The picture of the page (dom-snapshot.ts's `drawDom`, what every glass of the kit bends), two
// builds against each other, page by page: is it the same, pixel for pixel? Each page is opened
// fresh, old and new in turn, two times each or more (`--samples`), and in each the build's own
// `drawDom` paints the top of the page (4000 CSS px at most) into a canvas twice: at once, as a
// glass's first picture is taken, and again once the fonts that first picture asked for have come.
// The screen is kept too, after both. Old against new counts only where every recording of old
// agrees and every one of new agrees (the rest is noise: something that moves on its own).
// Infinite animations (the band above the header) are held at their start; the entrance has ended
// before anything is painted.
//
//   node perf/sweep/snapshot.mjs --old http://127.0.0.1:5208 --new http://127.0.0.1:5207
//   node perf/sweep/snapshot.mjs --old <url> --new <url> --pages /tr,/tr/docs --desktop --samples 3 --dir /tmp/snap
//
// Prints, per page and picture (first, second, screen): pixels that differ old → new where the
// recordings agree, the largest channel difference, and the noise (pixels where the recordings of
// one build differ among themselves).
// Also the font files each load asked for after the page was up (the first picture's own requests).
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { DESKTOP, PHONE, launch, needWebSocket, openTab, sleep } from '../lib/cdp.mjs'
import { decodePng } from '../lib/png.mjs'

needWebSocket()
const args = process.argv.slice(2)
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`)
  return i < 0 ? fallback : args[i + 1]
}
const oldUrl = opt('old', null)
const newUrl = opt('new', null)
if (!oldUrl || !newUrl) throw new Error('usage: snapshot.mjs --old <url> --new <url> [--pages /,/tr] [--desktop] [--dir <folder>]')
const pages = opt('pages', '/,/docs,/docs/button,/docs/toast,/tr,/tr/docs,/tr/docs/button,/tr/docs/toast,/tr/changelog').split(',')
const profile = args.includes('--desktop') ? DESKTOP : PHONE
const samples = Math.max(2, Number(opt('samples', 2)))
const dir = opt('dir', null) ?? mkdtempSync(path.join(os.tmpdir(), 'snapshot-'))
mkdirSync(dir, { recursive: true })
/** How much of the page is painted, in CSS px from the top. */
const TALL = 4000

/** The build's own picture module: found by following the page's chunks to `dom-snapshot-….js`. */
const FIND = `(async () => {
  const seen = new Set()
  const queue = [...document.querySelectorAll('script[src], link[rel=modulepreload]')].map((e) => new URL(e.src || e.href, location.href).href)
  queue.push(...performance.getEntriesByType('resource').map((e) => e.name).filter((n) => n.endsWith('.js')))
  while (queue.length && seen.size < 400) {
    const url = queue.shift()
    if (seen.has(url)) continue
    seen.add(url)
    if (/dom-snapshot-[^/]*\\.js$/.test(url)) return url
    const text = await fetch(url).then((r) => r.text()).catch(() => '')
    for (const m of text.matchAll(/["'(\\/]((?:assets\\/)?[\\w.-]+\\.js)["')]/g)) {
      const name = m[1].startsWith('assets/') ? m[1] : 'assets/' + m[1]
      queue.push(new URL('/' + name, location.href).href)
    }
  }
  return null
})()`

/** Paints the page with the module at `url`; returns the PNG as a data URL. */
const PAINT = (url) => `(async () => {
  const mod = await import(${JSON.stringify(url)})
  const drawDom = Object.values(mod).find((f) => typeof f === 'function' && f.length === 3 && String(f).includes('createRange'))
  if (!drawDom) throw new Error('no drawDom in ' + ${JSON.stringify(url)})
  scrollTo(0, 0)
  const dpr = devicePixelRatio
  const tall = Math.min(document.documentElement.scrollHeight, ${TALL})
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(innerWidth * dpr)
  canvas.height = Math.round(tall * dpr)
  const ctx = canvas.getContext('2d')
  ctx.scale(dpr, dpr)
  drawDom(ctx, document.body, { origin: { left: 0, top: 0 }, region: { left: 0, top: 0, right: innerWidth, bottom: tall }, cacheKey: 'snapshot' })
  return canvas.toDataURL('image/png')
})()`

const HOLD = `(() => { for (const a of document.getAnimations()) if (a.effect?.getTiming?.().iterations === Infinity) { a.pause(); a.currentTime = 0 } })()`
const FONTS = `performance.getEntriesByType('resource').filter((e) => /\\.woff2?($|\\?)/.test(e.name) && e.startTime > (window.__snapAt ?? 0)).map((e) => e.name.split('/').pop())`

const save = (name, dataUrl) => {
  const buf = Buffer.from(dataUrl.split(',')[1], 'base64')
  writeFileSync(path.join(dir, name), buf)
  return decodePng(buf)
}

async function once(browser, base, page, tag) {
  const tab = await openTab(browser, { phone: profile })
  try {
    await tab.send('Network.setBlockedURLs', { urls: ['*v.akalan.dev*', '*api.github.com*'] })
    await tab.goto(`${base}${page}`)
    await tab.waitFor(`document.fonts.status === 'loaded'`)
    // The entrance plays once a session (2.8 s) and every load here is a session of its own.
    await sleep(3500)
    await tab.evaluate(HOLD)
    await tab.evaluate(`window.__snapAt = performance.now()`)
    const url = await tab.evaluate(FIND)
    if (!url) throw new Error(`no dom-snapshot module found from ${base}${page}`)
    const first = await tab.evaluate(PAINT(url))
    await tab.evaluate(`document.fonts.ready.then(() => 0)`)
    await sleep(1500)
    // (A file is listed once it has come, so only now.)
    const asked = await tab.evaluate(FONTS)
    await tab.evaluate(HOLD)
    const second = await tab.evaluate(PAINT(url))
    const shot = await tab.send('Page.captureScreenshot', { format: 'png', fromSurface: true })
    const stem = `${page.replace(/\//g, '_') || '_'}-${tag}`
    return {
      first: save(`${stem}-first.png`, first),
      second: save(`${stem}-second.png`, second),
      screen: save(`${stem}-screen.png`, `data:image/png;base64,${shot.data}`),
      asked,
      module: url.split('/').pop(),
    }
  } finally {
    await tab.close()
  }
}

/** Old against new where every old agrees and every new agrees; and each side's own noise. */
function compare(olds, news) {
  const all = [...olds, ...news]
  if (all.some((p) => p.width !== all[0].width || p.height !== all[0].height)) return { sizes: all.map((p) => `${p.width}x${p.height}`).join(' ') }
  const r = { px: 0, most: 0, oldNoise: 0, newNoise: 0, raw: 0, rawMost: 0 }
  const a = olds[0].data, b = news[0].data
  const apart = (x, y, i) => Math.max(Math.abs(x[i] - y[i]), Math.abs(x[i + 1] - y[i + 1]), Math.abs(x[i + 2] - y[i + 2]), Math.abs(x[i + 3] - y[i + 3]))
  for (let i = 0; i < a.length; i += 4) {
    const ab = apart(a, b, i)
    const oldMoves = olds.some((o) => apart(a, o.data, i))
    const newMoves = news.some((n) => apart(b, n.data, i))
    if (ab) (r.raw++, (r.rawMost = Math.max(r.rawMost, ab)))
    if (oldMoves) r.oldNoise++
    if (newMoves) r.newNoise++
    if (ab && !oldMoves && !newMoves) (r.px++, (r.most = Math.max(r.most, ab)))
  }
  return r
}

const browser = await launch()
let changed = 0
try {
  for (const page of pages) {
    const olds = []
    const news = []
    for (let k = 0; k < samples; k++) {
      olds.push(await once(browser, oldUrl, page, `old${k}`))
      news.push(await once(browser, newUrl, page, `new${k}`))
    }
    const [o1, n1] = [olds[0], news[0]]
    console.log(`\n${page}  (${o1.module} → ${n1.module}; ${o1.first.width}×${o1.first.height} px)`)
    console.log(`  fonts the first picture asked for: old ${JSON.stringify(o1.asked)}, new ${JSON.stringify(n1.asked)}`)
    for (const kind of ['first', 'second', 'screen']) {
      const r = compare(olds.map((o) => o[kind]), news.map((n) => n[kind]))
      if (r.sizes) {
        console.log(`  ${kind.padEnd(6)} sizes differ: ${r.sizes}`)
        changed++
        continue
      }
      if (r.px) changed++
      console.log(`  ${kind.padEnd(6)} old → new where both agree: ${r.px} px, max ${r.most}${r.px ? '  CHANGE' : ''} · old → new as recorded: ${r.raw} px, max ${r.rawMost} · noise (${samples} each): old ${r.oldNoise} px, new ${r.newNoise} px`)
    }
  }
} finally {
  await browser.close()
}
console.log(changed ? `\n${changed} picture(s) differ where the recordings agree: a change in the look.` : '\nEvery picture is the same where the recordings agree.')
console.log(`pictures in ${dir}`)
