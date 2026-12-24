// Recordings made by frames.mjs, compared byte for byte: the threshold is zero.
//
//   node perf/kit/pixels.mjs <reference folder> <other folder> [--also <reference> ...] [--expect-difference] [--prune]
//
// A frame is the same when its screenshot and every 2D canvas of the page hash the same. Where a
// screenshot differs it is decoded and the difference is counted: how many pixels, the largest
// difference in one channel (of 255), and the box they lie in. One line a page and dpr, split
// into the page at rest (frames 0-2) and in motion (the rest).
//
// --also (as many as there are) names further recordings of the reference build. The browser does
// not raster a sub-pixel edge of the page's own DOM (a rivet, a turning spinner, a glyph) to the
// same level in every launch, so two recordings of one build disagree on a few pixels: that is
// the recording's noise, and the references measure it. The rule:
//   the glass (every 2D canvas, hashed) must match one of the references whole: no allowance;
//   a screenshot is the same when it matches one reference, and where it matches none a pixel is
//   counted only where every reference agrees with the others (a place the references themselves
//   disagree on is noise, counted apart as "noise px").
//
// Exit 1 when anything differs; with --expect-difference (the control: a constant broken on
// purpose) exit 1 when nothing does. --prune deletes the other folder's PNGs that match a
// reference (the hashes stay in its frames.json), so a recording that proved equal costs no disk.
import { existsSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import path from 'node:path'
import { decodePng } from '../lib/png.mjs'

const args = process.argv.slice(2)
const alsos = args.flatMap((x, i) => (x === '--also' ? [args[i + 1]] : []))
const [a, b] = args.filter((x, i) => !x.startsWith('--') && args[i - 1] !== '--also')
const expectDifference = args.includes('--expect-difference')
const prune = args.includes('--prune')
if (!a || !b) throw new Error('two folders: the reference and the one to compare')
const refs = [a, ...alsos]

const has = (dir, name) => existsSync(path.join(dir, name, 'frames.json'))
const read = (dir, name) => JSON.parse(readFileSync(path.join(dir, name, 'frames.json'), 'utf8'))
const names = readdirSync(a).filter((n) => has(a, n) && has(b, n)).sort()
const only = [...readdirSync(a), ...readdirSync(b)].filter((n) => has(a, n) !== has(b, n))

/** Pixels of `fb` that no reference has, where the references agree; and those where they do not. */
function diffPng(files, fb) {
  const xs = files.filter((f) => existsSync(f)).map((f) => decodePng(readFileSync(f)))
  const y = decodePng(readFileSync(fb))
  const x = xs[0]
  if (xs.some((r) => r.width !== y.width || r.height !== y.height)) return { pixels: y.width * y.height, noise: 0, most: 255, box: 'another size' }
  let pixels = 0, noise = 0, most = 0, x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1
  const w = new Uint32Array(y.data.buffer, y.data.byteOffset, y.data.length >> 2)
  const rs = xs.map((r) => new Uint32Array(r.data.buffer, r.data.byteOffset, r.data.length >> 2))
  for (let p = 0; p < w.length; p++) {
    const v = w[p]
    let hit = false, agree = true
    for (let k = 0; k < rs.length; k++) {
      if (rs[k][p] === v) { hit = true; break }
      if (rs[k][p] !== rs[0][p]) agree = false
    }
    if (hit) continue
    if (!agree) { noise++; continue }
    pixels++
    let d = 0
    for (let k = 0; k < 4; k++) d = Math.max(d, Math.abs(y.data[p * 4 + k] - x.data[p * 4 + k]))
    if (d > most) most = d
    const px = p % y.width, py = (p / y.width) | 0
    if (px < x0) x0 = px
    if (px > x1) x1 = px
    if (py < y0) y0 = py
    if (py > y1) y1 = py
  }
  return { pixels, noise, most, box: pixels ? `${x0},${y0} ${x1 - x0 + 1}x${y1 - y0 + 1}` : '' }
}

let different = 0, noiseAll = 0, late = 0, again = 0
const rows = []
for (const name of names) {
  const rr = refs.filter((d) => has(d, name)).map((d) => ({ dir: d, rec: read(d, name) }))
  const rb = read(b, name)
  late += rb.late ?? 0
  again += (rb.attempts ?? 1) - 1
  const blank = () => ({ frames: 0, bad: 0, pixels: 0, noise: 0, most: 0, canvases: 0, first: null })
  const part = { rest: blank(), motion: blank() }
  const n = Math.max(rr[0].rec.frames.length, rb.frames.length)
  for (let f = 0; f < n; f++) {
    const p = f < (rr[0].rec.rest ?? 3) ? part.rest : part.motion
    p.frames++
    const y = rb.frames[f]
    const xs = rr.map((r) => r.rec.frames[f]).filter(Boolean)
    if (!xs.length || !y) {
      p.bad++
      p.first ??= `f${f} missing`
      continue
    }
    const key = y.canvases.join('|')
    const canvasesDiffer = !xs.some((u) => u.canvases.join('|') === key)
    if (canvasesDiffer) p.canvases++
    const file = `f${String(f).padStart(4, '0')}.png`
    if (!xs.some((u) => u.png === y.png)) {
      const d = diffPng(rr.map((r) => path.join(r.dir, name, file)), path.join(b, name, file))
      p.noise += d.noise
      if (d.pixels || canvasesDiffer) {
        p.bad++
        p.pixels += d.pixels
        p.most = Math.max(p.most, d.most)
        p.first ??= `f${f} ${d.pixels}px ≤${d.most} @${d.box}`
      }
    } else if (canvasesDiffer) {
      p.bad++
      p.first ??= `f${f} canvas only`
    } else if (prune) rmSync(path.join(b, name, file), { force: true })
  }
  const problems = [...rr.flatMap((r) => r.rec.problems ?? []), ...(rb.problems ?? [])]
  if (problems.length) part.problems = problems
  different += part.rest.bad + part.motion.bad
  noiseAll += part.rest.noise + part.motion.noise
  rows.push([name, part])
}

const cell = (p) => (p.bad ? `${p.bad}/${p.frames} frames, ${p.pixels} px, ≤${p.most}, canvases ${p.canvases}  (${p.first})` : `0 of ${p.frames}`) + (p.noise ? ` [noise px ${p.noise}]` : '')
console.log(`reference: ${refs.join('\nand:       ')}\nother:     ${b}\n`)
console.log(`${'page'.padEnd(24)} ${'at rest'.padEnd(12)} in motion`)
for (const [name, part] of rows) console.log(`${name.padEnd(24)} ${cell(part.rest).padEnd(12)} ${cell(part.motion)}${part.problems ? `   page errors: ${part.problems.length}` : ''}`)
if (only.length) console.log(`\nin one folder only: ${[...new Set(only)].join(', ')}`)
const frames = rows.reduce((s, [, p]) => s + p.rest.frames + p.motion.frames, 0)
console.log(`\n${rows.length} page(s), ${frames} frames: ${different ? `${different} DIFFER` : 'all the same'}; noise px (where the references disagree with each other) ${noiseAll}${late ? `; pictures that never loaded: ${late}` : ''}${again ? `; launches made again: ${again}` : ''}`)
if (expectDifference) {
  if (!different) console.error('expected a difference (the control) and found none: the test cannot see a change')
  process.exit(different ? 0 : 1)
}
process.exit(different || !rows.length ? 1 : 0)
