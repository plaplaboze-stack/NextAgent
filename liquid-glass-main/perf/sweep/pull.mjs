// The pull (the finger on the slide), from a measure.mjs output (--out): per round and trigger, its
// frames, the late ones, the pictures of the page by the file and line that asked for each (timed on a
// dev server: a production build counts them, and names no caller), the uploads, and every late frame
// with what it held. Then the medians and worst of each side, first trigger and repeat apart.
//
//   node perf/sweep/measure.mjs --url <new> --vs <old> --rounds 5 --out m.json
//   node perf/sweep/pull.mjs m.json                 # A (--url) and B (--vs)
//   node perf/sweep/pull.mjs m.json --late          # and each late frame
import { readFileSync } from 'node:fs'
import { median } from './analyze.mjs'

const args = process.argv.slice(2)
const file = args.find((a) => !a.startsWith('--'))
if (!file) throw new Error('usage: pull.mjs <measure --out json> [--late]')
const withLate = args.includes('--late')
const r = JSON.parse(readFileSync(file, 'utf8'))

const fmt = (v) => (Number.isInteger(v) ? String(v) : v.toFixed(1))
for (const side of ['a', 'b']) {
  const runs = r[side]
  if (!runs?.length) continue
  console.log(`\n${side.toUpperCase()} ${side === 'a' ? r.url : r.vs}${(side === 'a' ? r.off : r.offVs) ? ` (off: ${side === 'a' ? r.off : r.offVs})` : ''}`)
  const sum = {}
  for (const [i, round] of runs.entries()) {
    for (const [t, trig] of round.entries()) {
      const w = trig.windows.pull
      const [from, to] = w.at
      const burst = trig.windows.burst.at[0]
      const by = new Map()
      for (const d of trig.dd) {
        if (d.at + burst < from || d.at + burst >= to) continue
        const k = d.from ?? d.who
        const o = by.get(k) ?? { n: 0, ms: 0 }
        o.n++
        o.ms += d.ms
        by.set(k, o)
      }
      const who = [...by].sort((x, y) => y[1].n - x[1].n).map(([k, o]) => `${k} ×${o.n}${o.ms ? ` ${o.ms.toFixed(0)} ms` : ''}`).join(', ')
      const label = t ? 'repeat' : 'first'
      console.log(`  round ${i + 1} ${label.padEnd(6)} ${Math.round(to - from)} ms, ${w.frames} frames, late ${w.late}, longest ${w.longest.toFixed(0)} ms, pictures ${w.dd}, uploads ${w.tex} (${w.texMB.toFixed(1)} MB)${who ? `: ${who}` : ''}`)
      if (withLate) for (const f of trig.pullLate ?? []) console.log(`      late at ${f.at} ms: ${f.gap} ms, script ${f.script} ms, pictures ${f.dd} (${f.who}), uploads ${f.tex} (${f.texMB} MB), compiles ${f.compile}, order ${f.order}`)
      const s = (sum[label] ??= { late: [], longest: [], dd: [], tex: [], texMB: [] })
      s.late.push(w.late)
      s.longest.push(w.longest)
      s.dd.push(w.dd)
      s.tex.push(w.tex)
      s.texMB.push(w.texMB)
    }
  }
  for (const [label, s] of Object.entries(sum))
    console.log(`  ${label.padEnd(6)} median / worst: late ${fmt(median(s.late))} / ${Math.max(...s.late)}, longest ${fmt(median(s.longest))} / ${fmt(Math.max(...s.longest))} ms, pictures ${fmt(median(s.dd))} / ${Math.max(...s.dd)}, uploads ${fmt(median(s.tex))} / ${Math.max(...s.tex)} (${fmt(median(s.texMB))} / ${fmt(Math.max(...s.texMB))} MB)`)
}
