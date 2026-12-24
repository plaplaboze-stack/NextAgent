// What the landing page and the docs show, step by step, on the phone profile: for the slide's turn
// and for an ordinary link between the two. Behaviour, not speed or pixels (those are measure.mjs and
// frames.mjs). Written for the docs made ahead while the page leans in (local branch
// claude/sweep-turn-ahead-wip, src/site/turn-ahead.ts there), which must show what the turn showed.
//
//   node perf/sweep/hold.mjs --url <a> [--vs <b>] [--page /tr]
//
// The turn: the address, whether the history entry is masked, the title, the band, what #content
// holds (and whether it is hidden) before, every 300 ms after the slide ends, once the docs are
// there, then back and forward. The links: '/' → '/docs' and '/docs' → '/', the processor slowed six
// times, every animation frame on which what #content holds or the band changes, from the click on.
// With --vs, both servers, and whether what they show is the same, step for step (times left out).
// Console errors and exceptions are listed for each.
import { PHONE, needWebSocket, launch, openTab, sleep } from '../lib/cdp.mjs'
needWebSocket()

const args = process.argv.slice(2)
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`)
  return i < 0 ? fallback : args[i + 1]
}
const url = opt('url', null)?.replace(/\/$/, '')
const vs = opt('vs', null)?.replace(/\/$/, '')
const page = opt('page', '/')
if (!url) throw new Error('usage: hold.mjs --url <a> [--vs <b>] [--page /tr]')
const home = page === '/' ? '' : page.replace(/\/$/, '')

const STATE = `(() => {
  const c = document.querySelector('#content')
  return {
    address: location.pathname,
    masked: !!history.state?.__tempLocation,
    title: document.title.slice(0, 32),
    band: !!document.querySelector('[data-sweep-above]'),
    content: c ? [...c.children].map((e) => e.tagName + (getComputedStyle(e).display === 'none' ? ' hidden' : '') + ' ' + e.getElementsByTagName('*').length) : [],
    scrollY: Math.round(scrollY),
  }
})()`

const WATCH = `(() => {
  window.__seen = []
  const t0 = performance.now()
  const look = () => {
    const c = document.querySelector('#content')
    const kids = c ? [...c.children].map((e) => e.tagName + (getComputedStyle(e).display === 'none' ? ' hidden' : '') + ' ' + e.getElementsByTagName('*').length) : []
    const s = location.pathname + ' band ' + !!document.querySelector('[data-sweep-above]') + ' [' + kids.join(', ') + ']'
    if (window.__seen.at(-1)?.s !== s) window.__seen.push({ t: Math.round(performance.now() - t0), s })
    if (performance.now() - t0 < 4000) requestAnimationFrame(look)
  }
  requestAnimationFrame(look)
})()`

async function tabOf(browser, log) {
  const tab = await openTab(browser, { phone: PHONE })
  tab.on('Runtime.exceptionThrown', (e) => log.push(`exception: ${e.exceptionDetails?.exception?.description ?? e.exceptionDetails?.text}`.slice(0, 300)))
  tab.on('Runtime.consoleAPICalled', (e) => {
    if (e.type === 'error') log.push(`console.error: ${e.args.map((a) => a.value ?? a.description).join(' ')}`.slice(0, 300))
  })
  return tab
}

/** The slide's turn: steps of [name, state]. */
async function turn(browser, base, log) {
  const tab = await tabOf(browser, log)
  const steps = []
  const step = async (name) => steps.push([name, await tab.evaluate(STATE)])
  await tab.goto(`${base}${page}`)
  await tab.waitFor(`!!document.querySelector(':is([data-glass-value],[role="slider"]) [data-glass-slide="thumb"]') && document.fonts.status === 'loaded'`)
  await sleep(3500)
  await step('before')
  await tab.evaluate(`document.querySelector(':is([data-glass-value] input,[role="slider"])').focus()`)
  await tab.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'End', code: 'End', windowsVirtualKeyCode: 35 })
  await tab.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'End', code: 'End', windowsVirtualKeyCode: 35 })
  for (const t of [300, 600, 900, 1200]) {
    await sleep(300)
    await step(`+${t} ms`)
  }
  await tab.waitFor(`location.pathname.includes('/docs') && !history.state?.__tempLocation`, 15000)
  await sleep(2500)
  await step('after')
  steps.push(['history', await tab.evaluate(`Object.keys(history.state ?? {}).sort().join(' ')`)])
  await tab.evaluate(`history.back()`)
  await tab.waitFor(`!location.pathname.includes('/docs') && !!document.querySelector(':is([data-glass-value],[role="slider"])')`)
  await sleep(2000)
  await step('back')
  await tab.evaluate(`history.forward()`)
  await tab.waitFor(`location.pathname.includes('/docs')`)
  await sleep(2000)
  await step('forward')
  await tab.close()
  return steps
}

/** An ordinary link from one page to another, slowed six times: what is seen, frame by frame. */
async function link(browser, base, from, to, log) {
  const tab = await tabOf(browser, log)
  await tab.goto(`${base}${from}`)
  await tab.waitFor(`!!document.querySelector('#content') && document.fonts.status === 'loaded'`)
  await sleep(2500)
  await tab.throttle(6)
  const href = await tab.evaluate(`(() => {
    const a = [...document.querySelectorAll('a')].find((a) => a.getAttribute('href') === ${JSON.stringify(to)})
    if (!a) return null;
    ${WATCH};
    a.click();
    return a.getAttribute('href')
  })()`)
  if (!href) throw new Error(`no link to ${to} on ${from}`)
  await sleep(4500)
  const seen = await tab.evaluate('window.__seen')
  await tab.close()
  return seen
}

async function run(base) {
  const browser = await launch()
  const log = []
  try {
    const steps = await turn(browser, base, log)
    const there = await link(browser, base, page, `${home}/docs`, log)
    const back = await link(browser, base, `${home}/docs`, page === '/' ? '/' : home, log)
    return { steps, there, back, log }
  } finally {
    await browser.close()
  }
}

const show = (base, r) => {
  console.log(`\n${base}`)
  console.log('  the slide\'s turn')
  for (const [name, s] of r.steps) console.log(`    ${name.padEnd(8)} ${typeof s === 'string' ? s : JSON.stringify(s)}`)
  console.log(`  a link ${page} → ${home}/docs (6x slower), frame by frame`)
  for (const x of r.there) console.log(`    +${String(x.t).padStart(4)} ms  ${x.s}`)
  console.log(`  a link ${home}/docs → ${page} (6x slower), frame by frame`)
  for (const x of r.back) console.log(`    +${String(x.t).padStart(4)} ms  ${x.s}`)
  console.log(r.log.length ? r.log.map((l) => `  ${l}`).join('\n') : '  no errors')
}

const a = await run(url)
show(url, a)
if (vs) {
  const b = await run(vs)
  show(vs, b)
  // The same steps and the same frames, times left out (the masked entry and the hidden docs exist
  // only in the turn made ahead: they are compared apart, as what the screen does not show).
  const seen = (r) => JSON.stringify({ steps: r.steps.map(([n, s]) => [n, typeof s === 'string' ? s : { ...s, masked: undefined, content: s.content.filter((c) => !c.includes(' hidden')) }]), there: r.there.map((x) => x.s), back: r.back.map((x) => x.s) })
  console.log(`\nwhat the screen shows, step for step and frame for frame: ${seen(a) === seen(b) ? 'the same' : 'DIFFERENT'}`)
}
