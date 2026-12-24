// The noise floor: the same build measured again and again (measure.mjs --runs 10 --out <folder>),
// read as a median and a MAD for every measure of every page, and the bar a later difference has
// to clear (stats.mjs).
//
//   node perf/kit/noise.mjs <folder with the runs> [--out noise.json] [--all]
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { HEADLINE } from './measure.mjs'
import { THRESHOLD, barOf, round, summarise } from './stats.mjs'

const args = process.argv.slice(2)
const dir = args.find((a) => !a.startsWith('--'))
const out = args.includes('--out') ? args[args.indexOf('--out') + 1] : null
const all = args.includes('--all')
if (!dir) throw new Error('the folder measure.mjs wrote its runs to')

export function runsOf(folder) {
  const groups = new Map()
  for (const f of readdirSync(folder).filter((f) => /@\dx-\d+\.json$/.test(f)).sort()) {
    const key = f.replace(/-\d+\.json$/, '')
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(JSON.parse(readFileSync(path.join(folder, f), 'utf8')).measures)
  }
  return groups
}

const result = {}
console.log(`bar = max(${THRESHOLD.mads} × MAD, ${THRESHOLD.share * 100}% of the median); a gain also needs ${THRESHOLD.pairs * 100}% of the pairs to agree\n`)
for (const [key, runs] of runsOf(dir)) {
  const s = summarise(runs)
  for (const k of Object.keys(s)) s[k].bar = round(barOf(runs.map((r) => r[k]).filter(Number.isFinite)), 3)
  result[key] = s
  console.log(`${key}   ${runs.length} runs`)
  for (const k of all ? Object.keys(s).sort() : HEADLINE) if (s[k]) console.log(`  ${k.padEnd(22)} ${String(s[k].median).padStart(10)}  ± ${String(s[k].mad).padEnd(8)} bar ${String(s[k].bar).padEnd(8)} ${s[k].min} … ${s[k].max}`)
}
if (out) writeFileSync(out, JSON.stringify(result, null, 1))
