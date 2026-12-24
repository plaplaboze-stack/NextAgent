// The budget: for every page, how many pictures of the page (drawDom), uploads to the GPU,
// live WebGL contexts and late frames its load and its main motion may cost. Fails (exit 1) when
// a page goes over.
//
//   node perf/kit/budget.mjs --url http://127.0.0.1:5221 [--pages all] [--runs 3] [--dpr 2]
//   node perf/kit/budget.mjs --from <folder of measure.mjs runs> --write      (sets the limits)
//
// The limits live in perf/budget.json, written from the runs of a build that is known good:
// for the counts, the most any of its runs took plus a quarter (and at least one more); for the
// late frames, the most any run had plus a quarter and three (they are the noisy one: the page is
// run with the processor slowed six times on a machine that is doing other things too).
// A check runs each page --runs times and holds the median against its limit.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { needWebSocket } from '../lib/cdp.mjs'
import { measuresOf, runOnce } from './measure.mjs'
import { pagesOf } from './pages.mjs'
import { median } from './stats.mjs'

needWebSocket()
const here = path.dirname(fileURLToPath(import.meta.url))
const FILE = path.join(here, '..', 'budget.json')
const args = process.argv.slice(2)
const opt = (name, fallback) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : fallback)

/** What is held to a limit: `[name in budget.json, measures added up, slack over the worst run]`. */
const HELD = [
  ['pictures', ['load.dd', 'motion.dd'], (most) => Math.ceil(most * 1.25) + 1],
  ['uploads', ['load.uploads', 'motion.uploads'], (most) => Math.ceil(most * 1.25) + 1],
  ['contexts', ['ctx.live'], (most) => most],
  ['lateFrames', ['motion.late'], (most) => Math.ceil(most * 1.25) + 3],
]
const valueOf = (m, keys) => keys.reduce((s, k) => s + (m[k] ?? 0), 0)

if (args.includes('--write')) {
  const from = opt('from', null)
  if (!from) throw new Error('--from <folder of measure.mjs runs>')
  const { readdirSync } = await import('node:fs')
  const groups = new Map()
  for (const f of readdirSync(from).filter((f) => /@\dx-\d+\.json$/.test(f)).sort()) {
    const key = f.replace(/-\d+\.json$/, '')
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(JSON.parse(readFileSync(path.join(from, f), 'utf8')).measures)
  }
  const budget = { note: 'Limits per page and dpr, set from a known-good build by perf/kit/budget.mjs --write. Checked by pnpm perf:budget.', profile: 'phone 393x780, CPU slowed 6x', pages: {} }
  for (const [key, runs] of groups) {
    budget.pages[key] = Object.fromEntries(HELD.map(([name, keys, slack]) => [name, slack(Math.max(...runs.map((m) => valueOf(m, keys))))]))
  }
  writeFileSync(FILE, JSON.stringify(budget, null, 2) + '\n')
  console.log(`${Object.keys(budget.pages).length} page(s) written to ${FILE}`)
  process.exit(0)
}

if (!existsSync(FILE)) throw new Error(`no ${FILE}: write it first (--from <runs> --write)`)
const budget = JSON.parse(readFileSync(FILE, 'utf8'))
const url = opt('url', 'http://127.0.0.1:5221').replace(/\/$/, '')
const runs = Number(opt('runs', 3))
const dprs = opt('dpr', '2').split(',').map(Number)
let over = 0
for (const page of pagesOf(opt('pages', 'all'))) {
  for (const dpr of dprs) {
    const key = `${page.slug}@${dpr}x`
    const limit = budget.pages[key]
    if (!limit) {
      console.log(`${key.padEnd(24)} no limit recorded`)
      continue
    }
    const all = []
    for (let i = 0; i < runs; i++) all.push(measuresOf(await runOnce({ url, page, dpr })))
    const cells = HELD.map(([name, keys]) => {
      const got = median(all.map((m) => valueOf(m, keys)))
      const bad = got > limit[name]
      if (bad) over++
      return `${name} ${got}/${limit[name]}${bad ? ' OVER' : ''}`
    })
    console.log(`${key.padEnd(24)} ${cells.join('   ')}`)
  }
}
console.log(over ? `\n${over} limit(s) exceeded` : '\nwithin budget')
process.exit(over ? 1 : 0)
