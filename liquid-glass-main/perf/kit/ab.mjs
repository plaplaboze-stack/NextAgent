// Two builds measured in turns (a, b, a, b …), a fresh browser each time, never one after the
// other in blocks: whatever drifts on the machine during the run drifts for both.
//
//   node perf/kit/ab.mjs --a http://127.0.0.1:5221 --b http://127.0.0.1:5222 [--pages button,card]
//        [--dpr 1,2] [--rounds 10] [--out <folder>] [--all]
//
// A measure is called a gain (or a loss) only when the difference of the medians clears the bar
// written in stats.mjs and at least 80% of the pairs moved the same way; anything else is "same".
// --out keeps every run (a/ and b/) and the comparison (ab.json).
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { needWebSocket } from '../lib/cdp.mjs'
import { HEADLINE, measuresOf, nameOf, runOnce } from './measure.mjs'
import { pagesOf } from './pages.mjs'
import { compare } from './stats.mjs'

needWebSocket()
const args = process.argv.slice(2)
const opt = (name, fallback) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : fallback)
const urls = { a: opt('a', null)?.replace(/\/$/, ''), b: opt('b', null)?.replace(/\/$/, '') }
if (!urls.a || !urls.b) throw new Error('--a <url> --b <url>')
const pages = pagesOf(opt('pages', 'all'))
const dprs = opt('dpr', '1,2').split(',').map(Number)
const rounds = Number(opt('rounds', 10))
const out = opt('out', null)
const all = args.includes('--all')
if (out) for (const side of ['a', 'b']) mkdirSync(path.join(out, side), { recursive: true })

const result = {}
let moved = 0
for (const page of pages) {
  for (const dpr of dprs) {
    const runs = { a: [], b: [] }
    for (let i = 0; i < rounds; i++) {
      // (The order within a pair alternates too: neither build is always the one that runs second.)
      for (const side of i % 2 ? ['b', 'a'] : ['a', 'b']) {
        let run
        for (let attempt = 0; attempt < 3 && !run; attempt++) {
          try {
            run = await runOnce({ url: urls[side], page, dpr })
          } catch (e) {
            console.error(`${nameOf(page, dpr, i)} ${side}: ${e.message}`)
          }
        }
        const measures = run ? measuresOf(run) : {}
        runs[side].push(measures)
        if (out && run) writeFileSync(path.join(out, side, `${nameOf(page, dpr, i)}.json`), JSON.stringify({ ...run, heap: undefined, measures }))
      }
    }
    const c = compare(runs.a, runs.b)
    result[`${page.slug}@${dpr}x`] = c
    console.log(`\n${page.slug} @${dpr}x   ${rounds} pairs`)
    for (const k of all ? Object.keys(c).sort() : [...new Set([...HEADLINE, ...Object.keys(c).filter((k) => c[k].verdict !== 'same')])]) {
      const r = c[k]
      if (!r) continue
      if (r.verdict !== 'same') moved++
      console.log(`  ${k.padEnd(22)} a ${String(r.a).padStart(9)} ± ${String(r.aMad).padEnd(7)} b ${String(r.b).padStart(9)} ± ${String(r.bMad).padEnd(7)} Δ ${String(r.delta).padStart(9)}  bar ${String(r.bar).padEnd(7)} ↓${r.down} ↑${r.up}  ${r.verdict === 'same' ? '' : r.verdict.toUpperCase()}`)
    }
  }
}
if (out) writeFileSync(path.join(out, 'ab.json'), JSON.stringify({ urls, rounds, result }, null, 1))
console.log(`\n${moved} measure(s) cleared the bar`)
