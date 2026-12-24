// Two recordings of frames.mjs, frame by frame: how many pixels differ, by how much at most, and
// where; the glass canvases as they were drawn; and the order of what happened in each frame.
//
//   node perf/sweep/pixels.mjs <old> <new>              # old against new
//   node perf/sweep/pixels.mjs <old> <new> <old2>       # and the noise: old against a second recording of old
//   node perf/sweep/pixels.mjs <old> <new> <old2> <old3> …   # the noise of several recordings of old
//   node perf/sweep/pixels.mjs --old <dir,dir,…> --new <dir,dir,…>  # many recordings of new too (see below)
//
// With the noise: a pixel of new is a change in the look ("clean") where it lies outside what the
// recordings of old show there (any channel beyond their lowest or highest value; where they all
// agree, any difference). Within that range it is noise (something that runs on real time, not the
// clock): counted apart. A difference above the noise is a change in the look.
import { readFileSync, existsSync } from 'node:fs'
import path from 'node:path'
import { gunzipSync } from 'node:zlib'
import { decodePng } from '../lib/png.mjs'

const [a, b, ...noiseDirs] = process.argv.slice(2)
if (!a || !b) throw new Error('usage: pixels.mjs <old> <new> [<old again> …]')

const load = (dir) => JSON.parse(readFileSync(path.join(dir, 'frames.json'), 'utf8'))
const at = (log, name) => log.frames.findIndex((f) => f.marks.includes(name))

/** Pixels that differ between two RGBA buffers of one size: how many, the largest channel difference, and their box. */
function diff(x, y, width) {
  let count = 0
  let most = 0
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -1
  let y1 = -1
  for (let i = 0; i < x.length; i += 4) {
    const d = Math.max(Math.abs(x[i] - y[i]), Math.abs(x[i + 1] - y[i + 1]), Math.abs(x[i + 2] - y[i + 2]), Math.abs(x[i + 3] - y[i + 3]))
    if (!d) continue
    count++
    if (d > most) most = d
    const p = i / 4
    const px = p % width
    const py = (p - px) / width
    if (px < x0) x0 = px
    if (px > x1) x1 = px
    if (py < y0) y0 = py
    if (py > y1) y1 = py
  }
  return { count, most, box: count ? [x0, y0, x1, y1] : null }
}

/** Old, new and the olds again, pixel by pixel: what in new lies outside what the olds show (by how much), and how much lies in the noise. */
function diff3(a, b, ns, width) {
  let clean = 0
  let most = 0
  let noisy = 0
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -1
  let y1 = -1
  for (let i = 0; i < a.length; i += 4) {
    const d = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2]), Math.abs(a[i + 3] - b[i + 3]))
    if (!d) continue
    // How far new lies outside the olds' range, channel by channel.
    let out = 0
    for (let c = 0; c < 4; c++) {
      let lo = a[i + c]
      let hi = lo
      for (const n of ns) {
        if (n[i + c] < lo) lo = n[i + c]
        if (n[i + c] > hi) hi = n[i + c]
      }
      out = Math.max(out, lo - b[i + c], b[i + c] - hi)
    }
    if (out <= 0) {
      noisy++
      continue
    }
    clean++
    if (out > most) most = out
    const p = i / 4
    const px = p % width
    const py = (p - px) / width
    if (px < x0) x0 = px
    if (px > x1) x1 = px
    if (py < y0) y0 = py
    if (py > y1) y1 = py
  }
  return { count: clean, most, noisy, box: clean ? [x0, y0, x1, y1] : null }
}

function compare(dirA, dirB, dirNs = []) {
  const A = load(dirA)
  const B = load(dirB)
  const marks = ['touchstart', 'touchend', 'turn', 'vt-start', 'vt-ready', 'wave-out']
  const align = Object.fromEntries(marks.map((m) => [m, [at(A, m), at(B, m)]]))
  const n = Math.min(A.frames.length, B.frames.length)
  const rows = []
  for (let f = 0; f < n; f++) {
    const name = `f${String(f).padStart(4, '0')}`
    const pa = decodePng(readFileSync(path.join(dirA, `${name}.png`)))
    const pb = decodePng(readFileSync(path.join(dirB, `${name}.png`)))
    const pns = dirNs.filter((d) => existsSync(path.join(d, `${name}.png`))).map((d) => decodePng(readFileSync(path.join(d, `${name}.png`))).data)
    const same = pa.width === pb.width && pa.height === pb.height
    const row = { f, screen: !same ? { count: -1, most: 255, box: null } : pns.length ? diff3(pa.data, pb.data, pns, pa.width) : diff(pa.data, pb.data, pa.width) }
    for (const tag of ['lean', 'wave']) {
      const ca = A.frames[f].canvases[tag]
      const cb = B.frames[f].canvases[tag]
      if (!ca && !cb) continue
      if (!ca || !cb || ca.w !== cb.w || ca.h !== cb.h) {
        row[tag] = { count: -1, most: 255, box: null, note: `${ca ? `${ca.w}x${ca.h}` : 'none'} / ${cb ? `${cb.w}x${cb.h}` : 'none'}` }
        continue
      }
      const ra = gunzipSync(readFileSync(path.join(dirA, `${name}.${tag}.rgba.gz`)))
      const rb = gunzipSync(readFileSync(path.join(dirB, `${name}.${tag}.rgba.gz`)))
      const rns = dirNs
        .map((d) => path.join(d, `${name}.${tag}.rgba.gz`))
        .filter((nf) => existsSync(nf))
        .map((nf) => gunzipSync(readFileSync(nf)))
        .filter((rn) => rn.length === ra.length)
      row[tag] = rns.length ? diff3(ra, rb, rns, ca.w) : diff(ra, rb, ca.w)
    }
    row.orderSame = A.frames[f].order === B.frames[f].order
    row.order = [A.frames[f].order, B.frames[f].order]
    rows.push(row)
    if (f % 25 === 0) process.stdout.write(`\r${path.basename(dirB)} ${f}/${n}   `)
  }
  process.stdout.write('\r')
  return { align, rows, lengths: [A.frames.length, B.frames.length] }
}

const summary = (r) => {
  const s = { frames: r.rows.length, screenFrames: 0, screenPx: 0, screenMost: 0, leanFrames: 0, leanMost: 0, waveFrames: 0, waveMost: 0, orderDiffers: [] }
  for (const row of r.rows) {
    if (row.screen.count) {
      s.screenFrames++
      s.screenPx = Math.max(s.screenPx, row.screen.count)
      s.screenMost = Math.max(s.screenMost, row.screen.most)
    }
    for (const tag of ['lean', 'wave'])
      if (row[tag]?.count) {
        s[`${tag}Frames`]++
        s[`${tag}Most`] = Math.max(s[`${tag}Most`], row[tag].most)
      }
    if (!row.orderSame) s.orderDiffers.push(row.f)
  }
  return s
}

// Many recordings of each (`--old a,b,c --new d,e,f`): for a page whose noise lands in one place in
// one recording and in another in the next (on the landing page, the frame in which the slide's
// glass takes its pictures again after a turn), two of each are too few. A pixel is a change in the
// look only where every old agrees, every new agrees, and old and new differ; an order of a frame
// differs only where every old has one, every new has one, and they are not the same. With
// recordings of one build on both sides (`--old a,b --new c,d` all old) it gives what two groups of
// the same code count against each other: the floor a real change must stand above.
const many = (flag) => {
  const i = process.argv.indexOf(`--${flag}`)
  return i < 0 ? null : process.argv[i + 1].split(',').filter(Boolean)
}
if (many('old')) {
  const olds = many('old')
  const news = many('new') ?? []
  if (olds.length < 2 || news.length < 2) throw new Error('usage: pixels.mjs --old <dir,dir,…> --new <dir,dir,…> (two or more each)')
  const logs = [...olds, ...news].map(load)
  const n = Math.min(...logs.map((l) => l.frames.length))
  const groupDiff = (bufs, width) => {
    const o = bufs.slice(0, olds.length)
    const w = bufs.slice(olds.length)
    let clean = 0
    let most = 0
    let noisy = 0
    let x0 = Infinity
    let y0 = Infinity
    let x1 = -1
    let y1 = -1
    const a = o[0]
    const b = w[0]
    for (let i = 0; i < a.length; i += 4) {
      const d = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2]), Math.abs(a[i + 3] - b[i + 3]))
      const same = (p, q) => p[i] === q[i] && p[i + 1] === q[i + 1] && p[i + 2] === q[i + 2] && p[i + 3] === q[i + 3]
      const agree = o.every((p) => same(p, a)) && w.every((q) => same(q, b))
      if (!agree) {
        noisy++
        continue
      }
      if (!d) continue
      clean++
      if (d > most) most = d
      const p = i / 4
      const px = p % width
      const py = (p - px) / width
      if (px < x0) x0 = px
      if (px > x1) x1 = px
      if (py < y0) y0 = py
      if (py > y1) y1 = py
    }
    return { count: clean, most, noisy, box: clean ? [x0, y0, x1, y1] : null }
  }
  const dirs = [...olds, ...news]
  let changed = 0
  let orders = 0
  let frames = 0
  for (let f = 0; f < n; f++) {
    const name = `f${String(f).padStart(4, '0')}`
    const pics = dirs.map((d) => decodePng(readFileSync(path.join(d, `${name}.png`))))
    const parts = []
    if (pics.some((p) => p.width !== pics[0].width || p.height !== pics[0].height)) parts.push('screen sizes differ')
    else {
      const r = groupDiff(pics.map((p) => p.data), pics[0].width)
      if (r.count) (changed++, parts.push(`screen ${r.count}px max ${r.most} in ${r.box.join(',')} (+${r.noisy}px where a build disagrees with itself) LOOK CHANGE`))
    }
    for (const tag of ['lean', 'wave']) {
      const cs = logs.map((l) => l.frames[f].canvases[tag])
      if (cs.every((c) => !c)) continue
      if (cs.some((c) => !c || c.w !== cs[0].w || c.h !== cs[0].h)) {
        parts.push(`${tag} sizes differ`)
        continue
      }
      const r = groupDiff(dirs.map((d) => gunzipSync(readFileSync(path.join(d, `${name}.${tag}.rgba.gz`)))), cs[0].w)
      if (r.count) (changed++, parts.push(`${tag} ${r.count}px max ${r.most} in ${r.box.join(',')} LOOK CHANGE`))
    }
    const o = logs.slice(0, olds.length).map((l) => l.frames[f].order)
    const w = logs.slice(olds.length).map((l) => l.frames[f].order)
    const oneOld = o.every((x) => x === o[0])
    const oneNew = w.every((x) => x === w[0])
    if (oneOld && oneNew && o[0] !== w[0]) (orders++, parts.push(`order ${o[0] || '-'} → ${w[0] || '-'} ORDER CHANGE`))
    else if (!oneOld || !oneNew) parts.push(`order varies: old ${o.map((x) => x || '-').join(' ')} · new ${w.map((x) => x || '-').join(' ')}`)
    if (parts.length) console.log(`f${f}: ${parts.join(' · ')}`)
    frames++
    if (f % 25 === 0) process.stderr.write(`\r${f}/${n}   `)
  }
  process.stderr.write('\r')
  console.log(
    changed || orders
      ? `${changed} frame layer(s) differ where every old agrees and every new agrees, ${orders} frame(s) in another order (${olds.length} old, ${news.length} new, ${frames} frames).`
      : `No pixel differs and no frame changes order where every old agrees and every new agrees (${olds.length} old, ${news.length} new, ${frames} frames).`,
  )
  process.exit(0)
}


const noise = noiseDirs.filter((d) => existsSync(d))
const withNoise = noise.length > 0
const main = compare(a, b, noise)
console.log(`frames ${main.lengths.join(' / ')}; marks (frame index, old / new): ${JSON.stringify(main.align)}`)
for (const n of noise) console.log(`old → ${path.basename(n)} (noise):`, JSON.stringify(summary(compare(a, n))))
console.log(withNoise ? `old → new, outside what the ${noise.length + 1} olds show:` : 'old → new:', JSON.stringify(summary(main)))
// Every frame that differs. With the noise: pixels of new outside what the olds show (a change in the
// look; `max` is how far outside), and apart from them the pixels that were noise in that frame.
let changed = 0
for (const row of main.rows) {
  const parts = []
  for (const tag of ['screen', 'lean', 'wave']) {
    const d = row[tag]
    if (!d || (!d.count && !d.noisy)) continue
    if (d.count) changed++
    parts.push(`${tag} ${d.count}px max ${d.most}${d.box ? ` in ${d.box.join(',')}` : ''}${d.note ? ` ${d.note}` : ''}${d.noisy !== undefined ? ` (+${d.noisy}px in the noise)` : ''}${withNoise && d.count ? ' LOOK CHANGE' : ''}`)
  }
  if (!row.orderSame) parts.push(`order ${row.order[0] || '-'} → ${row.order[1] || '-'}`)
  if (parts.length) console.log(`f${row.f}: ${parts.join(' · ')}`)
}
if (withNoise) console.log(changed ? `${changed} frame layers lie outside what the recordings of old show: a change in the look.` : 'No pixel lies outside what the recordings of old show: no change in the look.')
