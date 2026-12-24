import { useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { HugeiconsIcon } from '@hugeicons/react'
import { ArrowRight02Icon } from '@hugeicons/core-free-icons'

import { CATALOG, type DocPage } from '@/docs/content'
import { DEMOS } from '@/docs/demos'

import type { Locale } from './i18n'
import { DocLink } from './links'
import { UI } from './ui'

// The components as live tiles on the docs index.
// Each tile renders the component's hero demo (the same file its docs page shows), centred
// on a quiet neutral stage: colour lives only inside the demos, where the glass bends it.

/*
 * When a tile's demo is put up. Always at once, but when the landing page's slide opens this page:
 * its sweep (glass-sweep.ts) puts the new page up inside a view transition, which holds the screen
 * still until the page is there, and every demo put up at once held it still that long. So while
 * a sweep turns the page (`html[data-sweep]`), a tile shows its demo at once only if it is on the
 * screen, or will be once the router has taken the page to its top; the others wait, and come one
 * at a time, from the top, while the browser is idle and the sweep is over, or as soon as they are
 * within a screen of the view (on the screen: in the frame they come onto it). A tile never shows
 * its demo before the tiles above it (many demos are taller than their empty tile), so what is on
 * the screen never moves when one comes. The server's page, a link and the back button: at once.
 */
type Waiting = { el: HTMLElement; index: number; show: () => void }
const waiting = new Set<Waiting>()
const turning = () => document.documentElement.hasAttribute('data-sweep') || !!document.querySelector('[data-sweep-band], [data-glass-gather]')
const onScreen = (el: Element, margin = 0) => {
  const r = el.getBoundingClientRect()
  return r.bottom > -margin && r.top < innerHeight + margin
}
const idle = (fn: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(() => fn()) : requestAnimationFrame(() => setTimeout(fn)))

/** These tiles and every tile above them; `now`: before the frame is drawn. */
function show(ws: Waiting[], now = false) {
  if (!ws.length) return
  const last = Math.max(...ws.map((w) => w.index))
  const all = [...waiting].filter((w) => w.index <= last)
  for (const w of all) waiting.delete(w)
  now ? flushSync(() => all.forEach((w) => w.show())) : all.forEach((w) => w.show())
  if (!waiting.size) stop()
}
/** On the screen, in this frame: a scroll and a resize are handled before the frame is drawn. */
const check = () => show([...waiting].filter((w) => onScreen(w.el)), true)
let near: IntersectionObserver | null = null
let pumping = false
function start(w: Waiting) {
  if (!near) {
    near = new IntersectionObserver(
      (entries) => {
        if (turning()) return
        const seen = new Set(entries.filter((e) => e.isIntersecting).map((e) => e.target))
        show([...waiting].filter((x) => seen.has(x.el)))
      },
      { rootMargin: '100% 0px' },
    )
    addEventListener('scroll', check, { passive: true })
    addEventListener('resize', check)
    requestAnimationFrame(check)
  }
  near.observe(w.el)
  if (pumping) return
  pumping = true
  idle(function next() {
    if (!waiting.size) return void (pumping = false)
    if (!turning()) show([[...waiting].sort((a, b) => a.index - b.index)[0]])
    idle(next)
  })
}
function stop() {
  near?.disconnect()
  near = null
  removeEventListener('scroll', check)
  removeEventListener('resize', check)
}

function useDemoShown(index: number) {
  const [shown, setShown] = useState(() => index === 0 || typeof document === 'undefined' || !turning())
  const stage = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (shown) return
    const el = stage.current!
    const w: Waiting = { el, index, show: () => setShown(true) }
    waiting.add(w)
    // (On the screen as it is, or as it will be once the router has taken the new page to its top;
    // shown before the page is drawn, as a layout effect's update is.)
    if (onScreen(el) || el.getBoundingClientRect().top + scrollY < innerHeight) return show([w])
    start(w)
    return () => {
      waiting.delete(w)
      near?.unobserve(el)
      if (!waiting.size) stop()
    }
  }, [shown, index])
  return [shown, stage] as const
}

function Tile({ page, locale, index, wide = false, inspector = false }: { page: DocPage; locale: Locale; index: number; wide?: boolean; inspector?: boolean }) {
  const Demo = DEMOS[page.hero!].Component
  const t = UI[locale]
  const [shown, stage] = useDemoShown(index)
  return (
    <article className={`group/tile @container relative flex min-w-0 flex-col overflow-hidden rounded-[28px] bg-stage ${wide ? 'sm:col-span-2' : ''}`}>
      <div
        ref={stage}
        // (A demo marked data-bleed runs edge to edge in any tile.)
        className={`flex w-full flex-1 items-center justify-center pt-16 pb-2 sm:pt-24 sm:pb-6 has-[>[data-bleed]:not([data-bleed=y])]:px-0! ${
          // A wide tile without notes runs its demo edge to edge (the glass cards' rows of colour).
          wide && !inspector ? 'min-h-[320px] sm:min-h-[460px]' : wide ? 'min-h-[360px] px-5 sm:min-h-[520px] sm:px-6' : 'min-h-[280px] px-5 sm:min-h-[420px] sm:px-6'
        }`}
      >
        {shown && <Demo />}
      </div>
      {inspector && <Inspector locale={locale} />}
      <DocLink
        page={page}
        locale={locale}
        aria-label={`${t.docs.open}: ${page.title[locale]}`}
        // Under the stage at every width: a long signature (two or three lines in Turkish) never covers the demo or takes its presses.
        className="group/link relative flex items-end justify-between gap-6 px-7 pt-4 pb-6"
      >
        <span className="flex min-w-0 flex-col gap-1">
          <span className="text-[19px] leading-tight font-semibold tracking-[-0.02em] text-foreground">{page.title[locale]}</span>
          <span className="max-w-[40ch] text-body-sm leading-snug text-muted-foreground">{page.signature?.[locale]}</span>
        </span>
        <span
          aria-hidden
          className="flex size-9 shrink-0 items-center justify-center rounded-full bg-foreground/[0.06] text-foreground transition-[background-color,translate] duration-150 group-hover/link:bg-foreground/[0.11] motion-safe:group-hover/link:translate-x-0.5"
        >
          <HugeiconsIcon icon={ArrowRight02Icon} className="size-4" />
        </span>
      </DocLink>
    </article>
  )
}

/**
 * Design-inspector notes either side of the Press scene (a 576px box), on the rows 20px
 * above and below its centre, where the scene's grid lines run. Only when the tile has room.
 */
function Inspector({ locale }: { locale: Locale }) {
  const i = UI[locale].inspector
  const note = 'flex h-0 items-center gap-2.5 font-mono text-micro whitespace-nowrap text-muted-foreground'
  const line = 'h-px w-10 bg-[linear-gradient(to_right,var(--border-strong)_50%,transparent_0)] bg-[size:4px_1px]'
  const dot = 'size-[5px] rounded-full bg-foreground/35'
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 hidden @min-[1080px]:block">
      <div className="absolute top-1/2 right-[calc(50%+312px)] flex flex-col items-end">
        {[i.material, i.size].map((n, k) => (
          <span key={n} className={note} style={{ translate: `0 ${k ? 20 : -20}px` }}>
            {n}
            <span className={line} />
            <span className={dot} />
          </span>
        ))}
      </div>
      <div className="absolute top-1/2 left-[calc(50%+312px)] flex flex-col items-start">
        {[i.spring, i.refract].map((n, k) => (
          <span key={n} className={note} style={{ translate: `0 ${k ? 20 : -20}px` }}>
            <span className={dot} />
            <span className={line} />
            {n}
          </span>
        ))}
      </div>
    </div>
  )
}

// Tiles that run full width wherever they come: a row of slides needs the room.
const WIDE = new Set(['carousel'])

/**
 * Press first and full width, the rest two by two, but for the ones in WIDE, which take a row
 * each; a tile left without a neighbour moves up beside the last one alone (`grid-flow-dense`),
 * and an odd one out at the end runs full width too.
 */
export function ComponentGrid({ locale }: { locale: Locale }) {
  const [first, ...rest] = CATALOG
  const narrow = rest.filter((p) => !WIDE.has(p.slug))
  const odd = narrow.length % 2 === 1 ? narrow[narrow.length - 1] : null
  return (
    <div className="grid grid-flow-dense gap-3 sm:grid-cols-2">
      <Tile page={first} locale={locale} index={0} wide inspector />
      {rest.map((p, i) => (
        <Tile key={p.slug} page={p} locale={locale} index={i + 1} wide={WIDE.has(p.slug) || p === odd} />
      ))}
    </div>
  )
}
