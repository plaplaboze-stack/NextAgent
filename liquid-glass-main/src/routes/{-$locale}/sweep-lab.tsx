import { Link, createFileRoute, notFound } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'

import { GlassActionButton, GlassButton, GlassSlideToConfirm } from '@/components/liquid-glass'
import { SWEEP, pullPage, sweepFrom, sweepPage, type SweepFrom, type SweepLook } from '@/components/liquid-glass/glass-sweep'
import { LANDING_TURN } from '#/site/landing-turn'

// Development only (a 404 in production): the landing page's turn, tuned by hand. The controls
// write the kit's own object, SWEEP in glass-sweep.ts: where the band comes from, its
// colours, its times and its shape, how far the page leans in while the slide is pulled, and the blow
// it ends in. It opens with the landing page's own values (the kit's, with what
// src/site/landing-turn.ts brings over them). Two pages stand in for the landing page and the docs; the
// slide on the first and the button on the second turn one into the other, as does Play.
// "Copy values" gives the values under the name SWEEP, to paste back: what differs from the kit's
// SWEEP goes to the landing page's turn, the rest is the kit's.
// Speed is the lab's own: it slows the turn down to look at, and is not copied.
// `?for=action` tunes the Action Button's turn instead (`sweep` on GlassActionButton): it opens
// with the kit's own SWEEP, the first page's control is an Action Button, and what is copied is
// all the kit's.
type For = 'landing' | 'action'
export const Route = createFileRoute('/{-$locale}/sweep-lab')({
  validateSearch: (search: Record<string, unknown>): { for?: 'action' } => (search.for === 'action' ? { for: 'action' } : {}),
  beforeLoad: () => {
    if (!import.meta.env.DEV) throw notFound()
  },
  head: () => ({ meta: [{ title: 'Sweep lab — Liquid Glass UI' }, { name: 'robots', content: 'noindex' }] }),
  component: () => {
    const mode: For = Route.useSearch().for === 'action' ? 'action' : 'landing'
    return <SweepLab key={mode} mode={mode} />
  },
})

type Locale = 'en' | 'tr'
type Numbers = Pick<typeof SWEEP, 'gather' | 'hold' | 'strike' | 'snap' | 'ripple' | 'rippleRun' | 'release' | 'run' | 'ramp' | 'peek' | 'tight' | 'curve' | 'alpha' | 'brightness' | 'dim' | 'swell' | 'edge' | 'tones' | 'wake' | 'line' | 'dots' | 'linger' | 'drag' | 'dragCurve' | 'dragHaze'>
type Values = Numbers & { from: SweepFrom; colors: string[] | null }

// The kit's own values, as they stood when the page loaded.
const KIT = { ...SWEEP }
const pick = ({ gather, hold, strike, snap, ripple, rippleRun, release, run, ramp, peek, tight, curve, alpha, brightness, dim, swell, edge, tones, wake, line, dots, linger, drag, dragCurve, dragHaze, from, colors }: typeof SWEEP): Values => ({
  from,
  colors: colors ? [...colors] : null,
  gather,
  hold,
  strike,
  snap,
  ripple,
  rippleRun,
  release,
  run,
  ramp,
  peek,
  tight,
  curve,
  alpha,
  brightness,
  dim,
  swell,
  edge,
  tones,
  wake,
  line,
  dots,
  linger,
  drag,
  dragCurve,
  dragHaze,
})
// What the lab opens with and Reset goes back to: the landing page's turn.
const DEFAULTS: Values = { ...pick(KIT), ...LANDING_TURN.tune, from: LANDING_TURN.from, colors: LANDING_TURN.colors && [...LANDING_TURN.colors] }
// The Action Button's: the kit's own SWEEP, which a `sweep` on it plays.
const ACTION_DEFAULTS: Values = pick(KIT)
// From the back of the wake to its front: deep, vivid, light, pale.
const GREEN = ['#0d4d1e', '#3fae2a', '#86d44a', '#e4f5dc']
const ORANGE = ['#7a2400', '#ff6a00', '#ffa43d', '#ffe6c7']

type Knob = { key: keyof Numbers; min: number; max: number; step: number }
// While the slide is pulled, before the turn.
const PULL: Knob[] = [
  { key: 'drag', min: 0, max: 1, step: 0.01 },
  { key: 'dragCurve', min: 0.2, max: 4, step: 0.05 },
  { key: 'dragHaze', min: 0, max: 1, step: 0.01 },
]
const TIMES: Knob[] = [
  { key: 'gather', min: 100, max: 2000, step: 10 },
  { key: 'hold', min: 0, max: 2, step: 0.01 },
  { key: 'strike', min: 0, max: 2, step: 0.01 },
  { key: 'snap', min: 60, max: 1500, step: 10 },
  { key: 'ripple', min: 0, max: 2, step: 0.05 },
  { key: 'rippleRun', min: 200, max: 3000, step: 20 },
  { key: 'release', min: 40, max: 1200, step: 10 },
  { key: 'run', min: 600, max: 6000, step: 20 },
  { key: 'ramp', min: 0, max: 600, step: 10 },
  { key: 'peek', min: 0, max: 0.4, step: 0.01 },
]
const SHAPE: Knob[] = [
  { key: 'tight', min: 4, max: 120, step: 1 },
  { key: 'curve', min: 0, max: 0.4, step: 0.01 },
  { key: 'alpha', min: 0.2, max: 1.5, step: 0.01 },
  { key: 'brightness', min: 0.4, max: 1.8, step: 0.01 },
  { key: 'dim', min: 0.4, max: 1.8, step: 0.01 },
  { key: 'swell', min: 0, max: 1, step: 0.01 },
  { key: 'edge', min: 0, max: 240, step: 2 },
  { key: 'tones', min: 0, max: 3, step: 0.05 },
  { key: 'wake', min: 0, max: 600, step: 5 },
  { key: 'line', min: 0, max: 30, step: 0.5 },
  { key: 'dots', min: 0, max: 1, step: 0.05 },
  { key: 'linger', min: 0.2, max: 3, step: 0.05 },
]
const SPEEDS = [1, 0.5, 0.25, 0.1]
const FROMS: SweepFrom[] = ['top', 'bottom', 'left', 'right', 'center']
// Sets of four to start from; the first is the site's own palette.
const SETS: { key: 'kit' | 'green' | 'orange' | 'ocean' | 'sunset' | 'candy' | 'mono'; colors: string[] | null }[] = [
  { key: 'kit', colors: null },
  { key: 'green', colors: GREEN },
  { key: 'orange', colors: ORANGE },
  { key: 'ocean', colors: ['#18c8ff', '#2f6bff', '#5b3dff', '#19e0c4'] },
  { key: 'sunset', colors: ['#ffc233', '#ff7a2f', '#ff3d6e', '#b45cff'] },
  { key: 'candy', colors: ['#ff5ac8', '#ffc233', '#30d5ff', '#8a5cff'] },
  { key: 'mono', colors: ['#f0f0f5', '#b9bcc8', '#f0f0f5', '#8f93a3'] },
]
/** What the colour fields show while the palette is on: its own colours, near enough. */
const KIT_LIKE = ['#35d6f2', '#2f7dff', '#5a4bff', '#9a4dff']

const COPY = {
  en: {
    title: 'Sweep: the turn',
    note: 'Changes apply to the next turn and survive a reload. Speed is for looking: it is not copied.',
    reset: 'Reset',
    copy: 'Copy values',
    copied: 'Copied',
    play: 'Play',
    speed: 'Speed',
    look: 'What crosses the screen',
    looks: { wave: 'Wave', band: 'Band' },
    lookNote: 'The wave has numbers of its own, tuned in /wave-lab (`SWEEP.wave`). The band\'s numbers below are read by the band alone; the lean and the blow belong to both.',
    from: 'Comes from',
    froms: { top: 'Top', bottom: 'Bottom', left: 'Left', right: 'Right', center: 'Where the slide ends' },
    colour: 'Colour',
    sets: { kit: 'Site', green: 'Green', orange: 'Orange', ocean: 'Ocean', sunset: 'Sunset', candy: 'Candy', mono: 'Mono' },
    stop: 'Colour',
    sections: { pull: 'While sliding', times: 'Times', shape: 'The band' },
    knobs: {
      drag: 'Lean at the end of the slide (0: none)',
      dragCurve: 'Follows the thumb (1: with it, higher: late)',
      dragHaze: 'Softness at the end of the slide',
      gather: 'Lean time (ms)',
      hold: 'Lean while waiting (past 1: further in than the slide)',
      strike: 'The blow: lean it ends at',
      snap: 'The blow: time for the whole way (ms)',
      ripple: 'Ripple out of the slide (0: none)',
      rippleRun: 'Ripple travel (ms)',
      release: 'Letting go (ms)',
      run: 'Travel (ms)',
      ramp: 'Coming up (ms)',
      peek: 'Peek',
      tight: 'Narrowness',
      curve: 'Curve',
      alpha: 'Strength',
      brightness: 'Brightness (light page)',
      dim: 'Brightness (dark page)',
      swell: 'Highlights',
      edge: 'Colour left on the edges (px)',
      tones: 'Tones in between',
      wake: 'Wake (px, 0: a crest)',
      line: 'Line at the front (px)',
      dots: 'Specks of light',
      linger: 'Colour stays on the edges (screens)',
    },
    first: { heading: 'The page turns behind a band.', body: 'Slide it: the page leans in as you pull, the band crosses, and the next page is there. Play turns it without the slide.', slide: 'Slide to turn', turning: 'Turning' },
    action: { body: 'Press it: the page leans in while its action runs, the band crosses, and the next page is there. Play presses it.', label: 'Publish', pending: 'Publishing', done: 'Published', center: 'Out of the button' },
    modes: { landing: 'Landing page', action: 'Action Button' },
    second: { heading: 'The next page', body: 'Whatever was here is gone behind the band. Press to go back the same way.', back: 'Turn back', rows: ['Getting started', 'Button', 'Tabs', 'Card', 'Dialog', 'Toast'] },
  },
  tr: {
    title: 'Sweep: sayfanın dönüşü',
    note: 'Değişiklikler bir sonraki dönüşe uygulanır ve sayfa yenilense de kalır. Hız bakmak içindir: kopyalanmaz.',
    reset: 'Sıfırla',
    copy: 'Değerleri kopyala',
    copied: 'Kopyalandı',
    play: 'Oynat',
    speed: 'Hız',
    look: 'Ekrandan ne geçer',
    looks: { wave: 'Dalga', band: 'Bant' },
    lookNote: 'Dalganın kendi sayıları var; /wave-lab\'da ayarlanır (`SWEEP.wave`). Aşağıdaki bant sayılarını yalnız bant okur; bükülme ve vuruş ikisinin de.',
    from: 'Geldiği yer',
    froms: { top: 'Üst', bottom: 'Alt', left: 'Sol', right: 'Sağ', center: 'Kaydırmanın bittiği yer' },
    colour: 'Renk',
    sets: { kit: 'Site', green: 'Yeşil', orange: 'Turuncu', ocean: 'Okyanus', sunset: 'Gün batımı', candy: 'Şeker', mono: 'Tek ton' },
    stop: 'Renk',
    sections: { pull: 'Kaydırırken', times: 'Süreler', shape: 'Bant' },
    knobs: {
      drag: 'Kaydırma sonunda bükülme (0: yok)',
      dragCurve: 'Topuzu izleyişi (1: birlikte, büyüdükçe geç)',
      dragHaze: 'Kaydırma sonunda yumuşama',
      gather: 'Bükülme süresi (ms)',
      hold: 'Beklerken bükülme (1 üstü: kaydırmadan da içeri)',
      strike: 'Vuruş: vardığı bükülme',
      snap: 'Vuruş: tüm yolun süresi (ms)',
      ripple: 'Kaydırmadan çıkan dalga (0: yok)',
      rippleRun: 'Dalganın yolu (ms)',
      release: 'Bırakma (ms)',
      run: 'Yol (ms)',
      ramp: 'Güçlenme (ms)',
      peek: 'Görünüp bekleme',
      tight: 'Darlık',
      curve: 'Kavis',
      alpha: 'Güç',
      brightness: 'Parlaklık (açık sayfa)',
      dim: 'Parlaklık (koyu sayfa)',
      swell: 'Işıltı',
      edge: 'Kenarda kalan renk (px)',
      tones: 'Ara tonlar',
      wake: 'İz (px, 0: tepe)',
      line: 'Öndeki çizgi (px)',
      dots: 'Işık noktaları',
      linger: 'Rengin kenarda kalışı (ekran)',
    },
    first: { heading: 'Sayfa bir bandın ardında döner.', body: 'Kaydır: sen çektikçe sayfa içe bükülür, bant geçer ve sıradaki sayfa oradadır. Oynat, kaydırmadan döndürür.', slide: 'Kaydır, döndür', turning: 'Dönüyor' },
    action: { body: 'Bas: işi sürerken sayfa içe bükülür, bant geçer ve sıradaki sayfa oradadır. Oynat ona basar.', label: 'Yayınla', pending: 'Yayınlanıyor', done: 'Yayınlandı', center: 'Butonun altından' },
    modes: { landing: 'Ana sayfa', action: 'Action Button' },
    second: { heading: 'Sıradaki sayfa', body: 'Burada ne varsa bandın ardında kaldı. Aynı yoldan geri dönmek için bas.', back: 'Geri dön', rows: ['Başlarken', 'Button', 'Tabs', 'Card', 'Dialog', 'Toast'] },
  },
}

// Bumped when the set of values changes, so stale saved ones do not override the site's.
const STORE = 'sweep-tuning-7'
const ACTION_STORE = 'sweep-tuning-action-1'

/** A slider with its number beside it, typed in for a finer step than the drag gives. */
function Slider({ label, value, min, max, step, onChange }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void }) {
  const set = (raw: string) => {
    const n = Number(raw)
    if (raw !== '' && Number.isFinite(n)) onChange(Math.min(max, Math.max(min, n)))
  }
  return (
    <div className="flex flex-col gap-1">
      <span className="flex items-baseline justify-between gap-2">
        <span>{label}</span>
        <input
          type="number"
          aria-label={label}
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => set(e.target.value)}
          className="w-16 rounded-md border border-border bg-background px-1.5 py-0.5 text-right font-mono text-caption tabular-nums"
        />
      </span>
      <input type="range" aria-label={label} min={min} max={max} step={step} value={value} onChange={(e) => set(e.target.value)} className="w-full" />
    </div>
  )
}

function SweepLab({ mode }: { mode: For }) {
  const { locale } = Route.useRouteContext() as { locale: Locale }
  const t = COPY[locale]
  const action = mode === 'action'
  const defaults = action ? ACTION_DEFAULTS : DEFAULTS
  const store = action ? ACTION_STORE : STORE
  const [values, setValues] = useState<Values>(defaults)
  const [speed, setSpeed] = useState(1)
  const [look, setLook] = useState<SweepLook>(SWEEP.look)
  const [second, setSecond] = useState(false)
  const [copied, setCopied] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const control = useRef<HTMLDivElement>(null)

  // Values survive a reload, so tuning can go on across sessions.
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(store) ?? 'null')
      if (saved) setValues((v) => ({ ...v, ...saved }))
    } catch {
      // Nothing saved, or storage is unavailable: the defaults stand.
    }
    setLoaded(true)
  }, [])
  useEffect(() => {
    if (!loaded) return
    try {
      localStorage.setItem(store, JSON.stringify(values))
    } catch {
      // Storage is unavailable: the values still apply for this visit.
    }
  }, [values, loaded])

  // The site's own object takes the values, its times stretched by the lab's speed. Leaving the
  // lab gives the site its values back.
  useEffect(() => {
    const { gather, snap, rippleRun, release, run, ramp } = values
    Object.assign(SWEEP, values, { look, gather: gather / speed, snap: snap / speed, rippleRun: rippleRun / speed, release: release / speed, run: run / speed, ramp: ramp / speed })
  }, [values, speed, look])
  useEffect(() => () => void Object.assign(SWEEP, KIT), [])

  // The page leans in as the slide is pulled, as on the landing page (the slide is there on the first page only).
  useEffect(() => {
    const pill = control.current?.querySelector('[data-glass-value]')
    if (pill) return pullPage(pill)
  }, [second])

  /** Turns the page from its own control (the slide, or the button of the second page), as the landing page does. */
  const turn = () => {
    const flip = () => flushSync(() => setSecond((s) => !s))
    const work = new Promise<void>((leaned) => window.setTimeout(leaned, SWEEP.gather))
    const pressed = control.current?.querySelector('[data-glass-value], button')
    // A ring opens from where the slide ended, the far end of its track; a band leans the page in towards its middle.
    if (pressed && sweepPage({ ...sweepFrom(pressed), work, change: flip })) return work
    // No sweep (reduced motion, no WebGL, no view transitions, or one already playing): the page just turns.
    flip()
    return work
  }

  // Play presses the Action Button where there is one, so its own sweep plays.
  const play = () => {
    const button = action && !second ? control.current?.querySelector('button') : null
    if (button) button.click()
    else turn()
  }

  const text = JSON.stringify({ SWEEP: values }, null, 2)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {
      // No clipboard access: the values are in the box below, ready to select.
    }
  }

  const choice = (on: boolean) => `press rounded-md px-2 py-1 text-caption ${on ? 'bg-foreground text-background' : 'text-muted-foreground hover:bg-accent'}`
  const setNumber = (key: keyof Numbers, n: number) => setValues((v) => ({ ...v, [key]: n }))
  const same = (a: string[] | null, b: string[] | null) => (a && b ? a.join() === b.join() : a === b)
  const shown = values.colors ?? KIT_LIKE
  const setStop = (i: number, hex: string) => setValues((v) => ({ ...v, colors: (v.colors ?? KIT_LIKE).map((c, j) => (j === i ? hex : c)) }))
  const row = 'flex items-center justify-between gap-2'

  return (
    <main className="min-h-dvh bg-background pt-24 pb-10 lg:pl-72 xl:pl-80">
      {/* Two pages that look nothing alike, so the turn is plain to see. */}
      {second ? (
        <section className="mx-4 flex min-h-[calc(100dvh-9rem)] flex-col gap-8 rounded-xl bg-stage p-8 text-foreground">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <h1 className="font-display text-[44px] leading-none tracking-[-0.01em]">{t.second.heading}</h1>
              <p className="mt-3 max-w-[44ch] text-body text-muted-foreground">{t.second.body}</p>
            </div>
            <div ref={control}>
              <GlassButton size="lg" onClick={turn}>
                {t.second.back}
              </GlassButton>
            </div>
          </div>
          <div className="grid flex-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {t.second.rows.map((name) => (
              <div key={name} className="flex min-h-32 items-end rounded-xl border border-border bg-background p-4 text-body-sm font-medium">
                {name}
              </div>
            ))}
          </div>
        </section>
      ) : (
        <section className="mx-4 flex min-h-[calc(100dvh-9rem)] flex-col items-center justify-center gap-6 rounded-xl p-8 text-center text-foreground">
          <h1 className="max-w-[16ch] font-display text-[56px] leading-none tracking-[-0.015em] text-balance">{t.first.heading}</h1>
          <p className="max-w-[44ch] text-lead text-balance text-muted-foreground">{action ? t.action.body : t.first.body}</p>
          <div ref={control} className="mt-6 flex w-full justify-center">
            {action ? (
              // The kit's own sweep, as a user's app has it: the action is the work, the change turns the page.
              <GlassActionButton
                size="lg"
                pendingLabel={t.action.pending}
                successLabel={t.action.done}
                sweep={{ change: () => setSecond(true) }}
                onAction={() => new Promise<void>((done) => window.setTimeout(done, 600))}
              >
                {t.action.label}
              </GlassActionButton>
            ) : (
              // Room for the thumb's shadow, as on the landing page: the page leans in around this box.
              <div data-sweep-keep="" className="-mx-20 -mt-12 -mb-28 box-content w-full max-w-sm rounded-[80px] px-20 pt-12 pb-28">
                <GlassSlideToConfirm size="xl" pendingLabel={t.first.turning} successLabel={t.first.turning} onConfirm={turn}>
                  {t.first.slide}
                </GlassSlideToConfirm>
              </div>
            )}
          </div>
        </section>
      )}
      <aside className="fixed top-24 bottom-4 left-4 z-40 flex w-64 flex-col gap-3 overflow-y-auto rounded-xl border border-border bg-background p-4 text-ui text-foreground xl:w-72 max-lg:static max-lg:mx-auto max-lg:mt-6 max-lg:w-[calc(100%-2rem)]">
        <div className="flex items-center justify-between">
          <h2 className="text-body-sm font-semibold">{t.title}</h2>
          <button type="button" onClick={() => setValues(defaults)} className="press rounded-md px-2 py-1 text-caption text-muted-foreground hover:bg-accent">
            {t.reset}
          </button>
        </div>
        <p className="text-caption text-muted-foreground">{t.note}</p>
        <div className="flex gap-1">
          {(['landing', 'action'] as const).map((m) => (
            <Link key={m} to="." search={m === 'action' ? { for: 'action' } : {}} aria-current={mode === m ? 'page' : undefined} className={`${choice(mode === m)} flex-1 text-center`}>
              {t.modes[m]}
            </Link>
          ))}
        </div>
        <div className="flex shrink-0 gap-2">
          <button type="button" onClick={play} className="press flex-1 rounded-md bg-foreground px-3 py-2 text-ui font-medium text-background">
            {t.play}
          </button>
          <button type="button" onClick={copy} className="press flex-1 rounded-md border border-border px-3 py-2 text-ui font-medium">
            {copied ? t.copied : t.copy}
          </button>
        </div>
        <div className={row}>
          <span>{t.speed}</span>
          <span className="flex gap-1">
            {SPEEDS.map((s) => (
              <button key={s} type="button" aria-pressed={speed === s} onClick={() => setSpeed(s)} className={choice(speed === s)}>
                {s}×
              </button>
            ))}
          </span>
        </div>
        <hr className="border-border" />
        <h3 className="font-semibold">{t.look}</h3>
        <div className="flex flex-wrap gap-1">
          {(['wave', 'band'] as const).map((l) => (
            <button key={l} type="button" aria-pressed={look === l} onClick={() => setLook(l)} className={choice(look === l)}>
              {t.looks[l]}
            </button>
          ))}
        </div>
        <p className="text-caption text-muted-foreground">{t.lookNote}</p>
        <hr className="border-border" />
        <h3 className="font-semibold">{t.from}</h3>
        <div className="flex flex-wrap gap-1">
          {FROMS.map((f) => (
            <button key={f} type="button" aria-pressed={values.from === f} onClick={() => setValues((v) => ({ ...v, from: f }))} className={choice(values.from === f)}>
              {f === 'center' && action ? t.action.center : t.froms[f]}
            </button>
          ))}
        </div>
        <hr className="border-border" />
        <h3 className="font-semibold">{t.colour}</h3>
        <div className="flex flex-wrap gap-1">
          {SETS.map((set) => (
            <button key={set.key} type="button" aria-pressed={same(values.colors, set.colors)} onClick={() => setValues((v) => ({ ...v, colors: set.colors && [...set.colors] }))} className={choice(same(values.colors, set.colors))}>
              {t.sets[set.key]}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          {shown.map((hex, i) => (
            <input key={i} type="color" aria-label={`${t.stop} ${i + 1}`} value={hex} onChange={(e) => setStop(i, e.target.value)} className="h-8 min-w-0 flex-1 cursor-pointer rounded-md border border-border bg-background p-0.5" />
          ))}
        </div>
        <hr className="border-border" />
        {!action && (
          <>
            <h3 className="font-semibold">{t.sections.pull}</h3>
            {PULL.map((k) => (
              <Slider key={k.key} label={t.knobs[k.key]} value={values[k.key]} min={k.min} max={k.max} step={k.step} onChange={(n) => setNumber(k.key, n)} />
            ))}
            <hr className="border-border" />
          </>
        )}
        <h3 className="font-semibold">{t.sections.times}</h3>
        {TIMES.map((k) => (
          <Slider key={k.key} label={t.knobs[k.key]} value={values[k.key]} min={k.min} max={k.max} step={k.step} onChange={(n) => setNumber(k.key, n)} />
        ))}
        <hr className="border-border" />
        <h3 className="font-semibold">{t.sections.shape}</h3>
        {SHAPE.map((k) => (
          <Slider key={k.key} label={t.knobs[k.key]} value={values[k.key]} min={k.min} max={k.max} step={k.step} onChange={(n) => setNumber(k.key, n)} />
        ))}
        <textarea readOnly value={text} rows={12} onFocus={(e) => e.currentTarget.select()} className="shrink-0 rounded-md border border-border bg-background p-2 font-mono text-micro" />
      </aside>
    </main>
  )
}
