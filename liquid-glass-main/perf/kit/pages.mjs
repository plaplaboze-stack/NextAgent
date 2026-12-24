// The pages the kit's measurements visit, and each one's main motion as a finger does it.
//
// A step is one of:
//   ['tap', target]                         a touch down and up on the target's centre
//   ['drag', target, from, to, steps, ms]   a touch dragged across the target; `from` and `to` are
//                                           [x, y] as fractions of its box (may lie outside 0..1)
//   ['type', 'text']                        typed into what has focus, a key at a time
//   ['key', 'Escape']                       one key
//   ['fling', dy]                           the page scrolled by a flick of `dy` CSS px
//   ['wait', ms]
// `frameSteps` (with ['focus', target] and ['scroll', dy] besides) take their place in frames.mjs,
// where the clock stands still: a finger's timed drag is not taken whole there, so a slide is
// ended with the End key, and a flick's momentum, which the browser runs in real time, is a jump.
// A target is { sel, text?, nth?, page? }: the nth element matching `sel` inside the page's first
// stage (the hero demo), or anywhere in the document with `page: true` (what a popup portals out),
// whose label or text starts with `text`.
//
// `settle` is how long the page is left alone after it has loaded, `after` how long the motion is
// watched once the last step is done (both in ms, before the processor is slowed: the scripts wait
// in real time and the page is six times slower, so they are generous).

const tap = (sel, extra = {}) => ['tap', { sel, ...extra }]

export const PAGES = [
  { slug: 'landing', path: '/', settle: 4200, steps: [['drag', { sel: ':is([data-glass-value],[role=slider])', page: true }, [0.12, 0.5], [1.05, 0.5], 28, 22]], after: 3500, frameSteps: [['focus', { sel: ':is([data-glass-value] input,[role=slider])', page: true }], ['key', 'End']] },
  { slug: 'docs', path: '/docs', settle: 3500, steps: [['fling', 600]], after: 2500 },
  { slug: 'button', steps: [tap('button')] },
  { slug: 'action-button', steps: [tap('button')], after: 3500 },
  { slug: 'tabs', steps: [tap('[role=radio]', { text: 'Month' }), ['wait', 900], tap('[role=radio]', { text: 'Day' })] },
  { slug: 'badge', steps: [['wait', 1500]] },
  { slug: 'slide-to-confirm', steps: [['drag', { sel: ':is([data-glass-value],[role=slider])' }, [0.15, 0.5], [1.02, 0.5], 28, 22]], after: 2500, frameSteps: [['focus', { sel: ':is([data-glass-value] input,[role=slider])' }], ['key', 'End']] },
  { slug: 'card', steps: [['wait', 1500]] },
  { slug: 'slider', steps: [['drag', { sel: '[role=group]' }, [0.42, 0.5], [0.85, 0.5], 24, 22]] },
  { slug: 'switch', steps: [tap('[role=switch]'), ['wait', 900], tap('[role=switch]')] },
  { slug: 'checkbox', steps: [tap('[role=checkbox]'), ['wait', 900], tap('[role=checkbox]')] },
  { slug: 'select', steps: [tap('[role=combobox]'), ['wait', 1200], tap('[role=option]', { page: true, nth: 1 })] },
  { slug: 'button-group', steps: [tap('button', { text: 'Archive' }), ['wait', 700], tap('button', { text: 'More' })] },
  { slug: 'dropdown-menu', steps: [tap('button'), ['wait', 1200], tap('[role=menuitem]', { page: true })] },
  { slug: 'popover', steps: [tap('button'), ['wait', 1400], ['key', 'Escape']] },
  { slug: 'menu', steps: [tap('button'), ['wait', 1400], ['key', 'Escape']] },
  { slug: 'search', steps: [tap('input'), ['wait', 500], ['type', 'gla']], after: 2500 },
  { slug: 'input', steps: [tap('input'), ['wait', 400], ['type', 'me@']] },
  { slug: 'dialog', steps: [tap('button'), ['wait', 1600], ['key', 'Escape']] },
  { slug: 'accordion', steps: [tap('[role=listitem] button', { text: 'Salah' }), ['wait', 1400], tap('[role=listitem] button', { text: 'Shahada' })] },
  { slug: 'toast', steps: [tap('button', { text: 'Notify' }), ['wait', 900], tap('button', { text: 'Notify' })], after: 2500 },
  { slug: 'date-reel', steps: [['drag', { sel: 'input[role=spinbutton]', nth: 1 }, [0.5, 0.6], [0.5, 0.15], 12, 16]], after: 2500 },
  { slug: 'carousel', steps: [['drag', { sel: '[role=region]' }, [0.75, 0.4], [0.2, 0.4], 14, 16]], after: 2500, frameSteps: [['tap', { sel: '[role=tab]', nth: 2 }]] },
  { slug: 'sweep', steps: [tap('button')], after: 4500 },
].map((p) => ({ path: `/docs/${p.slug}`, settle: 2800, after: 1800, ...p }))

export const pageOf = (slug) => {
  const p = PAGES.find((q) => q.slug === slug)
  if (!p) throw new Error(`no page "${slug}" (one of: ${PAGES.map((q) => q.slug).join(', ')})`)
  return p
}

/** `--pages a,b` (or `all`) as pages. */
export const pagesOf = (list) => (!list || list === 'all' ? PAGES : list.split(',').map(pageOf))

const HERO = `(document.querySelector('main .bg-stage') ?? document.querySelector('.bg-stage'))`

/** The hero demo in the middle of the screen (at once: a smooth scroll is a motion of its own). */
export const centre = (tab) => tab.evaluate(`(() => { const st = ${HERO}; if (st) st.scrollIntoView({ block: 'center', behavior: 'instant' }); return scrollY })()`)

const boxOf = (tab, t) =>
  tab.evaluate(`(() => {
    const root = ${t.page ? 'document' : `(${HERO} ?? document)`}
    let els = [...root.querySelectorAll(${JSON.stringify(t.sel)})]
    const text = ${JSON.stringify(t.text ?? null)}
    if (text) els = els.filter((e) => (e.getAttribute('aria-label') || e.textContent || '').trim().startsWith(text))
    els = els.filter((e) => e.getClientRects().length)
    const el = els[${t.nth ?? 0}]
    if (!el) return null
    const r = el.getBoundingClientRect()
    return { x: r.x, y: r.y, w: r.width, h: r.height }
  })()`)

const KEYS = { Escape: 27, Enter: 13, End: 35, Tab: 9, ArrowRight: 39, ArrowDown: 40 }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

/** Does the page's steps with a finger. Throws when a target is not on the page (a scenario that went stale must not pass as a quiet run). */
export async function perform(tab, page) {
  for (const [kind, a, b, c, d, e] of page.steps) {
    if (kind === 'wait') await sleep(a)
    else if (kind === 'tap') {
      const r = await boxOf(tab, a)
      if (!r) throw new Error(`${page.slug}: nothing to tap for ${JSON.stringify(a)}`)
      await tab.touch('touchStart', r.x + r.w / 2, r.y + r.h / 2)
      await sleep(50)
      await tab.touch('touchEnd')
    } else if (kind === 'drag') {
      const r = await boxOf(tab, a)
      if (!r) throw new Error(`${page.slug}: nothing to drag for ${JSON.stringify(a)}`)
      const at = (f) => [r.x + r.w * f[0], r.y + r.h * f[1]]
      const [x0, y0] = at(b)
      const [x1, y1] = at(c)
      await tab.touch('touchStart', x0, y0)
      for (let i = 1; i <= d; i++) {
        await sleep(e)
        const k = i / d
        const ease = 1 - (1 - k) * (1 - k)
        await tab.touch('touchMove', x0 + (x1 - x0) * ease, y0 + (y1 - y0) * ease)
      }
      await sleep(e)
      await tab.touch('touchEnd')
    } else if (kind === 'type') {
      for (const ch of a) {
        await tab.send('Input.dispatchKeyEvent', { type: 'keyDown', text: ch, key: ch, unmodifiedText: ch })
        await tab.send('Input.dispatchKeyEvent', { type: 'keyUp', key: ch })
        await sleep(120)
      }
    } else if (kind === 'key') {
      const code = KEYS[a]
      await tab.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: a, code: a, windowsVirtualKeyCode: code, nativeVirtualKeyCode: code })
      await tab.send('Input.dispatchKeyEvent', { type: 'keyUp', key: a, code: a, windowsVirtualKeyCode: code, nativeVirtualKeyCode: code })
    } else if (kind === 'fling') {
      await tab.send('Input.synthesizeScrollGesture', { x: 196, y: 600, yDistance: -a, speed: 3000, gestureSourceType: 'touch' })
    } else throw new Error(`${page.slug}: unknown step "${kind}"`)
  }
}
