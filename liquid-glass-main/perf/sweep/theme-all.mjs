// The theme switch, old against new, everywhere it was measured: check.mjs once for each page and
// profile (the landing page, the docs index and a component page; on the phone and on a laptop),
// each in a folder of its own under --dir.
//
//   node perf/sweep/theme-all.mjs --old http://127.0.0.1:5208 --new http://127.0.0.1:5207 --prod
//   node perf/sweep/theme-all.mjs --old <url> --new <url> --prod --pages /docs --profiles phone --rounds 5
//   node perf/sweep/theme-all.mjs --old <url> --new <url> --prod --no-frames     # measurements only
//
// --frames-on: the pages whose frames are recorded and compared (default: all of them on the
// phone, /docs on the laptop: a laptop's frames are four times the pixels).
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const args = process.argv.slice(2)
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`)
  return i < 0 ? fallback : args[i + 1]
}
const oldUrl = opt('old', null)
const newUrl = opt('new', null)
if (!oldUrl || !newUrl) throw new Error('usage: theme-all.mjs --old <url> --new <url> [--prod] [--pages /,/docs,/docs/button] [--profiles phone,desktop] [--rounds 5] [--dir <folder>]')
const pages = opt('pages', '/,/docs,/docs/button').split(',')
const profiles = opt('profiles', 'phone,desktop').split(',')
const rounds = opt('rounds', '5')
const dir = opt('dir', null) ?? mkdtempSync(path.join(os.tmpdir(), 'theme-all-'))
const framesOn = opt('frames-on', null)
const noFrames = args.includes('--no-frames')
mkdirSync(dir, { recursive: true })

for (const profile of profiles)
  for (const page of pages) {
    const name = `${profile}${page.replace(/\//g, '-') || '-'}`
    const frames = !noFrames && (framesOn ? framesOn.split(',').includes(page) : profile === 'phone' || page === '/docs')
    const list = ['--old', oldUrl, '--new', newUrl, '--scenario', 'theme', '--page', page, '--rounds', rounds, '--dir', path.join(dir, name), ...(profile === 'desktop' ? ['--desktop'] : []), ...(args.includes('--prod') ? ['--prod'] : []), ...(frames ? [] : ['--no-frames'])]
    console.log(`\n===== ${name}`)
    const r = spawnSync(process.execPath, [path.join(here, 'check.mjs'), ...list], { stdio: 'inherit' })
    if (r.status) throw new Error(`check.mjs failed for ${name}`)
  }
console.log(`\neverything is in ${dir}`)
