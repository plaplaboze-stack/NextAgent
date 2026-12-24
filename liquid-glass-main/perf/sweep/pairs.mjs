// Several recordings of frames.mjs (two or more of the old code, two or more of the new) compared
// frame by frame, every one against every other: a frame where the old ones agree with each other,
// the new ones agree with each other and the two differ is a change in the look. A frame where one
// recording stands apart from all the others, which agree, is that recording's own (something that
// runs on real time, not on the clock): noise, named after the recording. Anything else is mixed,
// and printed with each pair, to be looked at.
//
//   node perf/sweep/pairs.mjs <dir> old,old-again new,new-again
//   node perf/sweep/pairs.mjs <dir> old,old-again new,new-again --box 380,1290,960,1860 --from 117
//
// <dir> holds one folder of PNGs per recording. --box: only that part of the screen (device px,
// x0,y0,x1,y1). --from / --to: only those frames.
import { readFileSync, readdirSync } from 'node:fs'
import { decodePng } from '../lib/png.mjs'

const args = process.argv.slice(2)
const opt = (name) => {
  const i = args.indexOf(`--${name}`)
  return i === -1 ? undefined : args[i + 1]
}
const [dir, oldList, newList] = args.filter((a, i) => !a.startsWith('--') && !args[i - 1]?.startsWith('--'))
if (!dir || !oldList || !newList) throw new Error('usage: pairs.mjs <dir> <old,old2,...> <new,new2,...> [--box x0,y0,x1,y1] [--from n] [--to n]')
const olds = oldList.split(',')
const news = newList.split(',')
const names = [...olds, ...news]
const box = opt('box')?.split(',').map(Number)
// (Frames every recording has: one may have recorded a frame more at the end.)
const lists = names.map((name) => readdirSync(`${dir}/${name}`).filter((f) => /^f\d+\.png$/.test(f)))
const frames = lists[0].filter((f) => lists.every((l) => l.includes(f))).sort()
if (lists.some((l) => l.length !== frames.length)) console.log(`frames: ${names.map((name, i) => `${name} ${lists[i].length}`).join(', ')}; compared: the ${frames.length} all have`)
const from = Number(opt('from') ?? 0)
const to = Number(opt('to') ?? frames.length - 1)

/** Pixels that differ between two pictures, and the largest channel difference. */
const compare = (a, b) => {
  let n = 0
  let most = 0
  const [x0, y0, x1, y1] = box ?? [0, 0, a.width, a.height]
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) {
      const i = (y * a.width + x) * 4
      const d = Math.max(Math.abs(a.data[i] - b.data[i]), Math.abs(a.data[i + 1] - b.data[i + 1]), Math.abs(a.data[i + 2] - b.data[i + 2]))
      if (d) {
        n++
        if (d > most) most = d
      }
    }
  return { n, most }
}

const tally = { look: [], noise: {}, mixed: [] }
for (const file of frames) {
  const f = Number(file.slice(1, -4))
  if (f < from || f > to) continue
  const pics = names.map((name) => decodePng(readFileSync(`${dir}/${name}/${file}`)))
  const diff = names.map(() => names.map(() => null))
  for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) diff[i][j] = diff[j][i] = compare(pics[i], pics[j])
  const same = (i, j) => i === j || diff[i][j].n === 0
  if (names.every((_, i) => same(0, i))) continue
  const o = olds.map((_, i) => i)
  const w = news.map((_, i) => olds.length + i)
  const within = (group) => group.every((i) => group.every((j) => same(i, j)))
  if (within(o) && within(w)) {
    const d = diff[o[0]][w[0]]
    tally.look.push(f)
    console.log(`f${f}: LOOK CHANGE ${d.n} px, max ${d.most} (old ones agree, new ones agree)`)
    continue
  }
  const odd = names.findIndex((_, i) => {
    const rest = names.map((__, j) => j).filter((j) => j !== i)
    return rest.every((j) => same(rest[0], j)) && !same(i, rest[0])
  })
  if (odd !== -1) {
    const d = diff[odd][odd === 0 ? 1 : 0]
    ;(tally.noise[names[odd]] ??= []).push(f)
    console.log(`f${f}: noise, ${names[odd]} alone: ${d.n} px, max ${d.most}`)
    continue
  }
  tally.mixed.push(f)
  const pairs = []
  for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) if (diff[i][j].n) pairs.push(`${names[i]}/${names[j]} ${diff[i][j].n}/${diff[i][j].most}`)
  console.log(`f${f}: mixed: ${pairs.join('  ')}`)
}
console.log(
  `\n${tally.look.length ? `LOOK CHANGE in ${tally.look.length} frame(s): ${tally.look.join(', ')}` : 'no frame where the old ones and the new ones differ as two groups'}` +
    `; noise: ${Object.entries(tally.noise).map(([k, v]) => `${k} alone in ${v.length}`).join(', ') || 'none'}` +
    `; mixed: ${tally.mixed.length ? tally.mixed.join(', ') : 'none'}`,
)
