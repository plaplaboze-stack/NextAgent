// The numbers of measure.mjs runs (--out files) side by side, per trigger (first, repeat) and window:
// median and worst over the rounds, and the noise (the spread of the same code against itself).
//
//   node perf/sweep/summary.mjs --noise noise.json [--window wait,burst] a.json b.json …
//
// Each file's side A is read; `file.json:b` reads its side B (the --vs server). The noise file's
// two sides are the same code, and both count.
import { readFileSync } from 'node:fs'
import { median } from './analyze.mjs'

const args = process.argv.slice(2)
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`)
  if (i < 0) return fallback
  const v = args[i + 1]
  args.splice(i, 2)
  return v
}
const noiseFile = opt('noise', null)
const windows = opt('window', 'burst,all').split(',')
const files = args

const runsOf = (arg) => {
  const [, file, side = 'a'] = arg.match(/^(.*?)(?::([ab]))?$/)
  return JSON.parse(readFileSync(file, 'utf8'))[side]
}
// `span` is the window's own length in ms (for `wait`: from the slide's end to the turn, so a turn
// that comes later or sooner shows there).
const valueOf = (win, k) => (k === 'span' ? (win?.at ? Math.round(win.at[1] - win.at[0]) : undefined) : win?.[k])
const pick = (runs, t, w, k) => runs.map((r) => valueOf(r[t]?.windows[w], k)).filter((v) => v !== undefined)

const KEYS = [
  ['span', 'window ms'],
  ['late', 'late frames'],
  ['longest', 'longest ms'],
  // The longest animation frame, in ms: the same frame as `longest` when one frame stands out, but
  // not rounded to whole refresh intervals (a frame's gap always is).
  ['loafMax', 'longest LoAF ms'],
  ['jank', 'jank ms'],
  ['dd', 'drawDom'],
  ['tex', 'uploads'],
  ['texMB', 'upload MB'],
  ['loafMax', 'longest LoAF'],
]
const f1 = (v) => (Number.isInteger(v) ? String(v) : v.toFixed(1))

let noise = null
if (noiseFile) {
  const n = JSON.parse(readFileSync(noiseFile, 'utf8'))
  noise = [...n.a, ...(n.b ?? [])]
}

/** How many triggers a run has (the first and its repeats). */
const triggers = Math.max(...files.map((f) => runsOf(f)[0]?.length ?? 0), 2)
for (const w of windows)
  for (let t = 0; t < triggers; t++) {
    console.log(`\n${w} · ${t ? `repeat ${t}` : 'first trigger'}`)
    console.log(['file'.padEnd(28), ...KEYS.map(([, l]) => l.padStart(18))].join(''))
    if (noise) {
      const cells = KEYS.map(([k]) => {
        const xs = pick(noise, t, w, k)
        return `${f1(median(xs))} ±${f1((Math.max(...xs) - Math.min(...xs)) / 2)}`.padStart(18)
      })
      console.log(['noise (same code ×' + noise.length + ')'.padEnd(10), ...cells].join('').padStart(0))
    }
    for (const file of files) {
      const runs = runsOf(file)
      const cells = KEYS.map(([k]) => {
        const xs = pick(runs, t, w, k)
        return xs.length ? `${f1(median(xs))} / ${f1(Math.max(...xs))}`.padStart(18) : '-'.padStart(18)
      })
      const label = file.split('/').pop().replace('.json', '')
      console.log([(label.endsWith(':b') ? label : `${label}:a`).padEnd(28), ...cells].join(''))
    }
  }
