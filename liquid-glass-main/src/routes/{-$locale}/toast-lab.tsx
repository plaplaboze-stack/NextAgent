import { createFileRoute, notFound } from '@tanstack/react-router'
import { useEffect, useMemo, useRef, useState } from 'react'

import { GlassButton } from '@/components/liquid-glass'
import { GATHER } from '@/components/liquid-glass/glass-gather'
import { ARRIVE, createToaster, GlassToaster, HAZE, LEAVE } from '@/components/liquid-glass/glass-toast'

// Development only (a 404 in production): a toast's arrival, tuned by hand. The sliders write
// the kit's own objects, GATHER in glass-gather.ts (the page leaning in and the ripple) and
// ARRIVE in glass-toast.tsx (when the toast comes up, on what spring, and the toast's own ring of
// blur in the lean, which Sweep's lean does not share), and LEAVE beside it
// (how a toast goes: how long it takes, how far it blurs and grows), and HAZE (the frost behind
// the open list's header: how far it reaches and how gradually it comes on); the glass goes in
// through GlassToaster's `tint` and `blur`. "Copy values" gives them under those names, to paste
// back as the kit's defaults. Speed and "hold the lean" are the lab's own: they slow the motion
// down or stop it at its deepest, to look at, and are not copied.
export const Route = createFileRoute('/{-$locale}/toast-lab')({
  beforeLoad: () => {
    if (!import.meta.env.DEV) throw notFound()
  },
  head: () => ({ meta: [{ title: 'GlassToast lab — Liquid Glass UI' }, { name: 'robots', content: 'noindex' }] }),
  component: ToastLab,
})

type Locale = 'en' | 'tr'
type Gather = Pick<typeof GATHER, 'pull' | 'falloff' | 'span' | 'in' | 'release' | 'crest' | 'trough' | 'run' | 'tight' | 'wake' | 'split'>
type Values = { gather: Gather; arrive: typeof ARRIVE; leave: typeof LEAVE; haze: typeof HAZE; tint: number; blur: number }

// The kit's own values, as they stood when the page loaded.
const KIT_GATHER = { ...GATHER }
const KIT_ARRIVE = { ...ARRIVE }
const KIT_LEAVE = { ...LEAVE }
const KIT_HAZE = { ...HAZE }
const pick = ({ pull, falloff, span, in: lean, release, crest, trough, run, tight, wake, split }: typeof GATHER): Gather => ({ pull, falloff, span, in: lean, release, crest, trough, run, tight, wake, split })
const DEFAULTS: Values = { gather: pick(KIT_GATHER), arrive: { ...KIT_ARRIVE }, leave: { ...KIT_LEAVE }, haze: { ...KIT_HAZE }, tint: 0.6, blur: 10.25 }

type Knob<K extends string> = { key: K; min: number; max: number; step: number }
const LEAN: Knob<keyof Gather>[] = [
  { key: 'pull', min: 0, max: 0.6, step: 0.01 },
  { key: 'falloff', min: 0.1, max: 1, step: 0.01 },
  { key: 'span', min: 150, max: 900, step: 10 },
  { key: 'in', min: 60, max: 1500, step: 10 },
  { key: 'release', min: 40, max: 1200, step: 10 },
]
const RIPPLE: Knob<keyof Gather>[] = [
  { key: 'crest', min: 0, max: 80, step: 1 },
  { key: 'trough', min: 0, max: 40, step: 1 },
  { key: 'run', min: 200, max: 4000, step: 20 },
  { key: 'tight', min: 4, max: 80, step: 1 },
  { key: 'wake', min: 0, max: 40, step: 0.5 },
  { key: 'split', min: 0, max: 10, step: 0.1 },
]
const COMING: Knob<keyof typeof ARRIVE>[] = [
  { key: 'wait', min: 0, max: 1.5, step: 0.05 },
  { key: 'from', min: 0.2, max: 1, step: 0.01 },
  { key: 'mass', min: 0.2, max: 10, step: 0.1 },
  { key: 'stiffness', min: 20, max: 800, step: 2 },
  { key: 'damping', min: 2, max: 80, step: 0.2 },
]
const GOING: Knob<keyof typeof LEAVE>[] = [
  { key: 'time', min: 0.05, max: 0.8, step: 0.01 },
  { key: 'blur', min: 0, max: 24, step: 0.5 },
  { key: 'scale', min: 0.9, max: 1.12, step: 0.005 },
]
// (Where the screen ends the kit cuts the frost, and keeps its masks where they would be.)
const FROST: Knob<keyof typeof HAZE>[] = [
  { key: 'x', min: 0, max: 120, step: 1 },
  { key: 'top', min: 0, max: 160, step: 1 },
  { key: 'bottom', min: 0, max: 120, step: 1 },
  { key: 'rampX', min: 0, max: 300, step: 1 },
  { key: 'rampTop', min: 0, max: 240, step: 1 },
  { key: 'rampBottom', min: 0, max: 120, step: 1 },
  { key: 'layers', min: 1, max: 8, step: 1 },
  { key: 'peak', min: 0, max: 4, step: 0.05 },
]
const SPEEDS = [1, 0.5, 0.25, 0.1]
const SIDES = ['top', 'bottom'] as const
const ALIGNS = ['start', 'center', 'end'] as const

const COPY = {
  en: {
    title: 'Toast: the arrival',
    note: 'Changes apply to the next toast and survive a reload. Speed and holding the lean are for looking: they are not copied.',
    reset: 'Reset',
    copy: 'Copy values',
    copied: 'Copied',
    notify: 'Notify',
    three: 'Three at once',
    clear: 'Clear',
    repeat: 'Keep sending',
    hold: 'Hold the lean',
    keep: 'Keep the list open',
    lean: 'The page leans in',
    speed: 'Speed',
    place: 'Place',
    backdrop: 'Page',
    backdrops: { colour: 'Colour', plain: 'Text' },
    sections: { lean: 'The page leaning in', ripple: 'The ripple', coming: 'The toast coming up', going: 'The toast going', head: 'Frost behind the list\'s header', glass: 'Glass' },
    on: 'On',
    off: 'Off',
    sides: { top: 'Top', bottom: 'Bottom' },
    aligns: { start: 'Start', center: 'Middle', end: 'End' },
    knobs: {
      pull: 'Pull',
      falloff: 'Spread (share of the field)',
      span: 'Field (px)',
      in: 'Lean time (ms)',
      release: 'Letting go (ms)',
      haze: 'Ring of blur (px)',
      crest: 'Crest (px)',
      trough: 'Trough (px)',
      run: 'Ripple time (ms)',
      tight: 'Ripple narrowness',
      wake: 'Blur behind the crest (px)',
      split: 'Colour split (px)',
      wait: 'Wait (share of the lean)',
      from: 'Size it starts at',
      mass: 'Mass',
      stiffness: 'Stiffness',
      damping: 'Damping',
      tint: 'Tint',
      blur: 'Frost (px)',
    },
    going: { time: 'Time (s)', blur: 'Blur of what it says (px)', scale: 'Size it grows to' },
    frost: { x: 'Past the sides (px)', top: 'Above (px)', bottom: 'Below (px)', rampX: 'Coming on from the sides (px)', rampTop: 'Coming on from the top (px)', rampBottom: 'Coming on from the bottom (px)', layers: 'Layers', peak: 'Strength in the middle (× frost)' },
    heading: 'Notifications',
    less: 'Show less',
    words: ['Harbour', 'Atlas', 'Field notes', 'Orchard'],
    lines: [
      'The page around the corner leans in towards the place a toast is about to stand.',
      'Half way through, the toast comes up out of it, a little past its size, then settled.',
      'Then the page lets go, and one crest runs outwards and leaves it flat again.',
      'Rows of plain text show the lean best: watch the ends of the lines nearest the corner.',
    ],
    news: [
      { title: 'Event created', description: 'Friday, June 12 at 10:00', action: 'Undo' },
      { title: 'Message sent', description: 'To the whole design team', action: 'Undo' },
      { title: 'Changes saved', description: '', action: '' },
      { title: 'Invoice sent', description: 'Inès Moreau · $240.00', action: 'View' },
    ],
  },
  tr: {
    title: 'Toast: geliş',
    note: 'Değişiklikler bir sonraki bildirime uygulanır ve sayfa yenilense de kalır. Hız ve bükülmeyi tutmak bakmak içindir: kopyalanmaz.',
    reset: 'Sıfırla',
    copy: 'Değerleri kopyala',
    copied: 'Kopyalandı',
    notify: 'Bildirim gönder',
    three: 'Üçü birden',
    clear: 'Temizle',
    repeat: 'Göndermeye devam et',
    hold: 'Bükülmeyi tut',
    keep: 'Listeyi açık tut',
    lean: 'Sayfa içe bükülsün',
    speed: 'Hız',
    place: 'Yer',
    backdrop: 'Sayfa',
    backdrops: { colour: 'Renkli', plain: 'Yazı' },
    sections: { lean: 'Sayfanın içe bükülmesi', ripple: 'Dalga', coming: 'Bildirimin çıkışı', going: 'Bildirimin gidişi', head: 'Liste başlığının arkasındaki buz', glass: 'Cam' },
    on: 'Açık',
    off: 'Kapalı',
    sides: { top: 'Üst', bottom: 'Alt' },
    aligns: { start: 'Baş', center: 'Orta', end: 'Son' },
    knobs: {
      pull: 'Çekim',
      falloff: 'Yayılma (alanın payı)',
      span: 'Alan (px)',
      in: 'Bükülme süresi (ms)',
      release: 'Bırakma (ms)',
      haze: 'Bulanıklık halkası (px)',
      crest: 'Dalga tepesi (px)',
      trough: 'Dalga çukuru (px)',
      run: 'Dalga süresi (ms)',
      tight: 'Dalga darlığı',
      wake: 'Tepenin ardındaki bulanıklık (px)',
      split: 'Renk ayrışması (px)',
      wait: 'Bekleme (bükülmenin payı)',
      from: 'Başlangıç boyu',
      mass: 'Kütle',
      stiffness: 'Sertlik',
      damping: 'Sönüm',
      tint: 'Tint',
      blur: 'Buz (px)',
    },
    going: { time: 'Süre (sn)', blur: 'Yazının bulanıklığı (px)', scale: 'Büyüdüğü boy' },
    frost: { x: 'Yanlardan taşma (px)', top: 'Üste taşma (px)', bottom: 'Alta taşma (px)', rampX: 'Yanlardan geçiş (px)', rampTop: 'Üstten geçiş (px)', rampBottom: 'Alttan geçiş (px)', layers: 'Katman', peak: 'Ortadaki güç (× buz)' },
    heading: 'Bildirimler',
    less: 'Daha az göster',
    words: ['Liman', 'Atlas', 'Saha notları', 'Bahçe'],
    lines: [
      'Köşenin etrafındaki sayfa, bildirimin duracağı yere doğru içe bükülür.',
      'Yolun yarısında bildirim oradan çıkar; boyunu biraz aşar, sonra yerine oturur.',
      'Sonra sayfa kendini bırakır, dışarı tek bir dalga yayılır ve sayfa yine düzleşir.',
      'Bükülmeyi en iyi düz yazı satırları gösterir: satırların köşeye yakın uçlarına bak.',
    ],
    news: [
      { title: 'Etkinlik oluşturuldu', description: '12 Haziran Cuma, 10:00', action: 'Geri al' },
      { title: 'Mesaj gönderildi', description: 'Bütün tasarım ekibine', action: 'Geri al' },
      { title: 'Değişiklikler kaydedildi', description: '', action: '' },
      { title: 'Fatura gönderildi', description: 'Inès Moreau · 240,00 $', action: 'Gör' },
    ],
  },
}

// Bumped when the set of values changes, so stale saved ones do not override the kit's.
const STORE = 'glass-toast-tuning-1'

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

function ToastLab() {
  const { locale } = Route.useRouteContext() as { locale: Locale }
  const t = COPY[locale]
  const [toast] = useState(() => createToaster())
  const [values, setValues] = useState<Values>(DEFAULTS)
  const [speed, setSpeed] = useState(1)
  const [hold, setHold] = useState(false)
  const [lean, setLean] = useState(true)
  const [repeat, setRepeat] = useState(false)
  const [keep, setKeep] = useState(false)
  const [colourful, setColourful] = useState(true)
  const [side, setSide] = useState<(typeof SIDES)[number]>('top')
  const [align, setAlign] = useState<(typeof ALIGNS)[number]>('end')
  const [copied, setCopied] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const sent = useRef(0)

  // Values survive a reload, so tuning can go on across sessions.
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE) ?? 'null')
      if (saved) setValues((v) => ({ ...v, ...saved, gather: pick({ ...KIT_GATHER, ...v.gather, ...saved.gather }), arrive: { ...v.arrive, ...saved.arrive }, leave: { ...v.leave, ...saved.leave }, haze: { ...v.haze, ...saved.haze } }))
    } catch {
      // Nothing saved, or storage is unavailable: the defaults stand.
    }
    setLoaded(true)
  }, [])
  useEffect(() => {
    if (!loaded) return
    try {
      localStorage.setItem(STORE, JSON.stringify(values))
    } catch {
      // Storage is unavailable: the values still apply for this visit.
    }
  }, [values, loaded])

  // The kit's own objects take the values, at the lab's speed: times stretch by it, and the
  // spring is the same spring run that much slower (stiffness by its square, damping by it).
  // Holding the lean never lets it go. Leaving the lab gives the kit its values back.
  useEffect(() => {
    const g = values.gather
    const never = 1e9
    Object.assign(GATHER, g, { in: g.in / speed, release: hold ? never : g.release / speed, run: hold ? never : g.run / speed, ramp: hold ? never : KIT_GATHER.ramp / speed, ringIn: KIT_GATHER.ringIn / speed })
    Object.assign(ARRIVE, values.arrive, { stiffness: values.arrive.stiffness * speed * speed, damping: values.arrive.damping * speed })
    Object.assign(LEAVE, values.leave, { time: values.leave.time / speed })
  }, [values, speed, hold])
  // The header reads HAZE as it renders, so it takes the values before the lab's children render.
  useMemo(() => Object.assign(HAZE, values.haze), [values.haze])
  useEffect(
    () => () => {
      Object.assign(GATHER, KIT_GATHER)
      Object.assign(ARRIVE, KIT_ARRIVE)
      Object.assign(LEAVE, KIT_LEAVE)
      Object.assign(HAZE, KIT_HAZE)
      toast.dismiss()
    },
    [toast],
  )

  const notify = () => {
    const news = t.news[sent.current++ % t.news.length]
    toast(news.title, { description: news.description || undefined, action: news.action ? { label: news.action } : undefined, type: news.action ? 'default' : 'success', duration: keep ? Infinity : 6000 / speed })
  }
  // One after another for as long as it is on, each once the last has landed.
  const send = useRef(notify)
  send.current = notify
  useEffect(() => {
    if (!repeat) return
    const timer = window.setInterval(() => send.current(), 2800 / speed)
    return () => clearInterval(timer)
  }, [repeat, speed])

  // Under the names the values have in the kit.
  const text = JSON.stringify({ GATHER: values.gather, ARRIVE: values.arrive, LEAVE: values.leave, HAZE: values.haze, TINT: values.tint, BLUR: values.blur }, null, 2)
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
  const setGather = (key: keyof Gather, n: number) => setValues((v) => ({ ...v, gather: { ...v.gather, [key]: n } }))
  const setArrive = (key: keyof typeof ARRIVE, n: number) => setValues((v) => ({ ...v, arrive: { ...v.arrive, [key]: n } }))
  const setLeave = (key: keyof typeof LEAVE, n: number) => setValues((v) => ({ ...v, leave: { ...v.leave, [key]: n } }))
  const setHaze = (key: keyof typeof HAZE, n: number) => setValues((v) => ({ ...v, haze: { ...v.haze, [key]: n } }))
  const row = 'flex items-center justify-between gap-2'

  return (
    <main className="min-h-dvh bg-background pt-24 pb-10 lg:pl-72 xl:pl-80">
      {/* A page for the toast to arrive on, full of things to bend: flat colour, plain shapes, rows of text. */}
      <section className="relative isolate mx-4 flex min-h-[calc(100dvh-9rem)] flex-col justify-between gap-10 overflow-hidden rounded-xl bg-stage p-8 text-foreground">
        {colourful && (
          <div aria-hidden className="absolute inset-0 -z-10">
            <span className="absolute -top-10 right-[6%] size-64 rounded-full bg-[#2f6bff]" />
            <span className="absolute top-[18%] right-[30%] size-40 rounded-full bg-[#ff5a36]" />
            <span className="absolute right-[10%] bottom-[14%] h-36 w-80 rounded-full bg-[#ffc233]" />
            <span className="absolute bottom-[-8%] left-[12%] size-72 rounded-full bg-[#30d158]" />
            <span className="absolute top-[40%] left-[4%] h-24 w-64 rounded-full bg-[#b45cff]" />
          </div>
        )}
        <div className="flex flex-wrap justify-between gap-x-10 gap-y-2 text-6xl font-semibold tracking-tight">
          {t.words.map((word) => (
            <span key={word}>{word}</span>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <GlassButton size="lg" onClick={notify}>
            {t.notify}
          </GlassButton>
          <GlassButton
            onClick={() => {
              notify()
              setTimeout(notify, 140)
              setTimeout(notify, 280)
            }}
          >
            {t.three}
          </GlassButton>
          <GlassButton onClick={() => toast.dismiss()}>{t.clear}</GlassButton>
        </div>
        <div className="grid gap-x-10 gap-y-3 text-body leading-relaxed md:grid-cols-2">
          {[...t.lines, ...t.lines].map((line, i) => (
            <p key={i}>{line}</p>
          ))}
        </div>
      </section>
      <GlassToaster toaster={toast} side={side} align={align} gather={lean} expanded={keep} tint={values.tint} blur={values.blur} title={t.heading} labels={{ less: t.less, clear: t.clear }} aria-label={t.heading} />
      {/* On the left, and part of the page: the toasts arrive on the right, and the panel bends with the rest. */}
      <aside className="fixed top-24 bottom-4 left-4 z-40 flex w-64 flex-col gap-3 overflow-y-auto rounded-xl border border-border bg-background p-4 text-ui text-foreground xl:w-72 max-lg:static max-lg:mx-auto max-lg:mt-6 max-lg:w-[calc(100%-2rem)]">
        <div className="flex items-center justify-between">
          <h2 className="text-body-sm font-semibold">{t.title}</h2>
          <button type="button" onClick={() => setValues(DEFAULTS)} className="press rounded-md px-2 py-1 text-caption text-muted-foreground hover:bg-accent">
            {t.reset}
          </button>
        </div>
        <p className="text-caption text-muted-foreground">{t.note}</p>
        <button type="button" onClick={copy} className="press shrink-0 rounded-md bg-foreground px-3 py-2 text-ui font-medium text-background">
          {copied ? t.copied : t.copy}
        </button>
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
        {(
          [
            [t.lean, lean, setLean],
            [t.hold, hold, setHold],
            [t.repeat, repeat, setRepeat],
            [t.keep, keep, setKeep],
          ] as const
        ).map(([label, on, set]) => (
          <div key={label} className={row}>
            <span>{label}</span>
            <span className="flex gap-1">
              {[true, false].map((to) => (
                <button key={String(to)} type="button" aria-pressed={on === to} onClick={() => set(to)} className={choice(on === to)}>
                  {to ? t.on : t.off}
                </button>
              ))}
            </span>
          </div>
        ))}
        <div className={row}>
          <span>{t.place}</span>
          <span className="flex flex-wrap justify-end gap-1">
            {SIDES.map((s) => (
              <button key={s} type="button" aria-pressed={side === s} onClick={() => setSide(s)} className={choice(side === s)}>
                {t.sides[s]}
              </button>
            ))}
            {ALIGNS.map((a) => (
              <button key={a} type="button" aria-pressed={align === a} onClick={() => setAlign(a)} className={choice(align === a)}>
                {t.aligns[a]}
              </button>
            ))}
          </span>
        </div>
        <div className={row}>
          <span>{t.backdrop}</span>
          <span className="flex gap-1">
            {[true, false].map((on) => (
              <button key={String(on)} type="button" aria-pressed={colourful === on} onClick={() => setColourful(on)} className={choice(colourful === on)}>
                {on ? t.backdrops.colour : t.backdrops.plain}
              </button>
            ))}
          </span>
        </div>
        <hr className="border-border" />
        <h3 className="font-semibold">{t.sections.lean}</h3>
        {LEAN.map((k) => (
          <Slider key={k.key} label={t.knobs[k.key]} value={values.gather[k.key]} min={k.min} max={k.max} step={k.step} onChange={(n) => setGather(k.key, n)} />
        ))}
        {/* The toast's own (ARRIVE.haze): Sweep's lean keeps GATHER's. */}
        <Slider label={t.knobs.haze} value={values.arrive.haze} min={0} max={80} step={0.5} onChange={(n) => setArrive('haze', n)} />
        <hr className="border-border" />
        <h3 className="font-semibold">{t.sections.ripple}</h3>
        {RIPPLE.map((k) => (
          <Slider key={k.key} label={t.knobs[k.key]} value={values.gather[k.key]} min={k.min} max={k.max} step={k.step} onChange={(n) => setGather(k.key, n)} />
        ))}
        <hr className="border-border" />
        <h3 className="font-semibold">{t.sections.coming}</h3>
        {COMING.map((k) => (
          <Slider key={k.key} label={t.knobs[k.key]} value={values.arrive[k.key]} min={k.min} max={k.max} step={k.step} onChange={(n) => setArrive(k.key, n)} />
        ))}
        <hr className="border-border" />
        <h3 className="font-semibold">{t.sections.going}</h3>
        {GOING.map((k) => (
          <Slider key={k.key} label={t.going[k.key]} value={values.leave[k.key]} min={k.min} max={k.max} step={k.step} onChange={(n) => setLeave(k.key, n)} />
        ))}
        <hr className="border-border" />
        <h3 className="font-semibold">{t.sections.head}</h3>
        {FROST.map((k) => (
          <Slider key={k.key} label={t.frost[k.key]} value={values.haze[k.key]} min={k.min} max={k.max} step={k.step} onChange={(n) => setHaze(k.key, n)} />
        ))}
        <hr className="border-border" />
        <h3 className="font-semibold">{t.sections.glass}</h3>
        <Slider label={t.knobs.tint} value={values.tint} min={0} max={1} step={0.01} onChange={(n) => setValues((v) => ({ ...v, tint: n }))} />
        <Slider label={t.knobs.blur} value={values.blur} min={0} max={24} step={0.25} onChange={(n) => setValues((v) => ({ ...v, blur: n }))} />
        <textarea readOnly value={text} rows={12} onFocus={(e) => e.currentTarget.select()} className="shrink-0 rounded-md border border-border bg-background p-2 font-mono text-micro" />
      </aside>
    </main>
  )
}
