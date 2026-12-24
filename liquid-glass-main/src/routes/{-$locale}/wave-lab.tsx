import { createFileRoute, notFound } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'

import { createWave, defaultStyle, PALETTES } from '@/site/wave/wave'
import type { PaletteName, Wave, WaveStyle, WaveType } from '@/site/wave/wave'

// Development only (a 404 in production): the wave of libraries.dev/waves, tried on this site.
// The timeline and the shader are that package's own files (glass-wave-model.ts and
// glass-wave-renderer.ts in the kit, MIT); the pictures of the two views are taken with the kit's `drawDom` (src/site/wave/wave.ts).
// The card is the one of that page's "Center" example, box for box, so that a recording of this
// page can be laid over a recording of that one, frame by frame. "Copy values" gives the type,
// the palette and every number that differs from the type's defaults.
export const Route = createFileRoute('/{-$locale}/wave-lab')({
  beforeLoad: () => {
    if (!import.meta.env.DEV) throw notFound()
  },
  head: () => ({ meta: [{ title: 'Wave lab — Liquid Glass UI' }, { name: 'robots', content: 'noindex' }] }),
  component: WaveLab,
})

type Locale = 'en' | 'tr'
type Key = Exclude<keyof WaveStyle, 'type' | 'palette' | 'cornerRadius' | 'easeX1' | 'easeY1' | 'easeX2' | 'easeY2' | 'returnSpeed' | 'launchGap' | 'orientation' | 'gatherGlow' | 'gatherDots'>
type Tune = Record<Key, number>
type Values = { type: WaveType; palette: PaletteName; tune: Tune }

type Knob = { key: Key; min: number; max: number; step: number }
const GROUPS: { id: 'time' | 'pull' | 'swell' | 'blur' | 'front' | 'edges' | 'dots'; knobs: Knob[] }[] = [
  {
    id: 'time',
    knobs: [
      { key: 'anticipation', min: 0, max: 1.5, step: 0.01 },
      { key: 'travel', min: 0.5, max: 8, step: 0.01 },
      { key: 'linger', min: -1, max: 1, step: 0.01 },
      { key: 'rimFade', min: 0.2, max: 6, step: 0.01 },
      { key: 'hairlineLinger', min: 0, max: 3, step: 0.01 },
      { key: 'hairlineFade', min: 0.2, max: 6, step: 0.01 },
    ],
  },
  {
    id: 'pull',
    knobs: [
      { key: 'pull', min: 0, max: 60, step: 0.2 },
      { key: 'inhale', min: 0, max: 120, step: 0.2 },
    ],
  },
  {
    id: 'swell',
    knobs: [
      { key: 'amplitude', min: 0, max: 80, step: 0.2 },
      { key: 'lensWidth', min: 20, max: 300, step: 1 },
      { key: 'swell', min: 0, max: 60, step: 0.2 },
      { key: 'aberration', min: 0, max: 2, step: 0.01 },
    ],
  },
  {
    id: 'blur',
    knobs: [
      { key: 'blur', min: 0, max: 40, step: 0.2 },
      { key: 'blurAhead', min: 10, max: 300, step: 1 },
      { key: 'blurBehind', min: 10, max: 500, step: 1 },
    ],
  },
  {
    id: 'front',
    knobs: [
      { key: 'lead', min: 10, max: 300, step: 1 },
      { key: 'tail', min: 20, max: 600, step: 1 },
      { key: 'strength', min: 0, max: 1, step: 0.01 },
    ],
  },
  {
    id: 'edges',
    knobs: [
      { key: 'rimWidth', min: 0, max: 60, step: 0.5 },
      { key: 'rimUnevenness', min: 0, max: 2, step: 0.01 },
      { key: 'rimStrength', min: 0, max: 1, step: 0.01 },
      { key: 'rimSoftness', min: 20, max: 600, step: 1 },
      { key: 'rimPulse', min: 0, max: 1, step: 0.01 },
      { key: 'hairlineWidth', min: 0, max: 4, step: 0.1 },
      { key: 'hairlineOpacity', min: 0, max: 1, step: 0.01 },
      { key: 'hairlineWhite', min: 0, max: 1, step: 0.01 },
    ],
  },
  {
    id: 'dots',
    knobs: [
      { key: 'particleCount', min: 0, max: 200, step: 1 },
      { key: 'particleSize', min: 0.5, max: 5, step: 0.1 },
      { key: 'particleReach', min: 20, max: 300, step: 1 },
      { key: 'particleFlight', min: 0, max: 80, step: 1 },
      { key: 'particleGap', min: 0, max: 60, step: 1 },
      { key: 'particleLife', min: 0.5, max: 8, step: 0.01 },
      { key: 'particleSpread', min: 0, max: 1, step: 0.01 },
    ],
  },
]
const KEYS = GROUPS.flatMap((g) => g.knobs.map((k) => k.key))
const tuneOf = (type: WaveType): Tune => {
  const s = defaultStyle(type)
  return Object.fromEntries(KEYS.map((k) => [k, s[k]])) as Tune
}
const TYPES: WaveType[] = ['center', 'vertical', 'horizontal']
const NAMES = Object.keys(PALETTES) as PaletteName[]
const SPEEDS = [1, 0.5, 0.25, 0.1]
const DEFAULTS: Values = { type: 'center', palette: 'green', tune: tuneOf('center') }
/** Seconds the button says it is working before the wave leaves, as on the page it is taken from. */
const BUSY = 1.2
/** Seconds the second view stands before the card goes back. */
const REST = 2

const COPY = {
  en: {
    title: 'Wave: one view into the next',
    note: 'Press the button on the card. Changes apply to the next wave and survive a reload. Speed and the still frame are for looking: they are not copied.',
    reset: 'Reset',
    copy: 'Copy values',
    copied: 'Copied',
    type: 'Type',
    types: { center: 'Center', vertical: 'Vertical', horizontal: 'Horizontal' },
    palette: 'Colour',
    speed: 'Speed',
    still: 'Still frame',
    groups: { time: 'Timing (s)', pull: 'The pull before it leaves', swell: 'The swell', blur: 'Progressive blur', front: 'Colour on the front', edges: 'Colour on the edges', dots: 'Particles' },
    knobs: {
      anticipation: 'Wait before it leaves',
      travel: 'Travel',
      linger: 'Edges stay',
      rimFade: 'Edges fade',
      hairlineLinger: 'Hairline stays',
      hairlineFade: 'Hairline fades',
      pull: 'Pull (pt)',
      inhale: 'Breath in (pt)',
      amplitude: 'Bend (pt)',
      lensWidth: 'Width of the bend (pt)',
      swell: 'Unevenness of the front (pt)',
      aberration: 'Colour split',
      blur: 'Blur (pt)',
      blurAhead: 'Reach ahead (pt)',
      blurBehind: 'Reach behind (pt)',
      lead: 'Ahead of the front (pt)',
      tail: 'Behind the front (pt)',
      strength: 'Strength',
      rimWidth: 'Width (pt)',
      rimUnevenness: 'Unevenness',
      rimStrength: 'Strength',
      rimSoftness: 'Softness (pt)',
      rimPulse: 'Pulse',
      hairlineWidth: 'Hairline (pt)',
      hairlineOpacity: 'Hairline strength',
      hairlineWhite: 'Hairline white',
      particleCount: 'Count',
      particleSize: 'Size (pt)',
      particleReach: 'Reach (pt)',
      particleFlight: 'Flight (pt)',
      particleGap: 'Gap (pt)',
      particleLife: 'Life (s)',
      particleSpread: 'Spread',
    },
    card: {
      title: ['Add credits', 'Credits added'],
      balance: ['Current balance: $65.73', 'Current balance: $85.73'],
      features: ['Balance goes to $85.73 right away', 'Use credits for document rewrites', 'Credits never expire'],
      button: { rest: 'Buy $20 tokens', busy: 'Processing...', done: 'Done' },
    },
  },
  tr: {
    title: 'Dalga: bir görünümden ötekine',
    note: 'Karttaki düğmeye bas. Değişiklikler bir sonraki dalgaya uygulanır ve sayfa yenilense de kalır. Hız ve durgun kare bakmak içindir: kopyalanmaz.',
    reset: 'Sıfırla',
    copy: 'Değerleri kopyala',
    copied: 'Kopyalandı',
    type: 'Tür',
    types: { center: 'Merkez', vertical: 'Dikey', horizontal: 'Yatay' },
    palette: 'Renk',
    speed: 'Hız',
    still: 'Durgun kare',
    groups: { time: 'Zamanlama (sn)', pull: 'Çıkmadan önceki çekim', swell: 'Kabarma', blur: 'Kademeli bulanıklık', front: 'Dalganın rengi', edges: 'Kenarlardaki renk', dots: 'Parçacıklar' },
    knobs: {
      anticipation: 'Çıkmadan önce bekleme',
      travel: 'Yol',
      linger: 'Kenarın kalışı',
      rimFade: 'Kenarın sönüşü',
      hairlineLinger: 'İnce çizginin kalışı',
      hairlineFade: 'İnce çizginin sönüşü',
      pull: 'Çekim (pt)',
      inhale: 'İçe nefes (pt)',
      amplitude: 'Bükülme (pt)',
      lensWidth: 'Bükülmenin eni (pt)',
      swell: 'Dalganın eğriliği (pt)',
      aberration: 'Renk ayrışması',
      blur: 'Bulanıklık (pt)',
      blurAhead: 'Öne uzanışı (pt)',
      blurBehind: 'Arkaya uzanışı (pt)',
      lead: 'Dalganın önü (pt)',
      tail: 'Dalganın arkası (pt)',
      strength: 'Güç',
      rimWidth: 'En (pt)',
      rimUnevenness: 'Düzensizlik',
      rimStrength: 'Güç',
      rimSoftness: 'Yumuşaklık (pt)',
      rimPulse: 'Nabız',
      hairlineWidth: 'İnce çizgi (pt)',
      hairlineOpacity: 'İnce çizginin gücü',
      hairlineWhite: 'İnce çizginin beyazı',
      particleCount: 'Sayı',
      particleSize: 'Boy (pt)',
      particleReach: 'Uzanış (pt)',
      particleFlight: 'Uçuş (pt)',
      particleGap: 'Boşluk (pt)',
      particleLife: 'Ömür (sn)',
      particleSpread: 'Saçılma',
    },
    card: {
      title: ['Kredi ekle', 'Kredi eklendi'],
      balance: ['Güncel bakiye: 65,73 $', 'Güncel bakiye: 85,73 $'],
      features: ['Bakiye hemen 85,73 $ olur', 'Krediler belge yazımında kullanılır', 'Kredilerin süresi dolmaz'],
      button: { rest: '20 $ kredi al', busy: 'İşleniyor...', done: 'Tamam' },
    },
  },
}

// Bumped when the set of values changes, so stale saved ones do not override the defaults.
const STORE = 'wave-tuning-1'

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

type CardCopy = (typeof COPY)['en']['card']

/** One view of the card: what it says before, or after. */
function View({ t, done }: { t: CardCopy; done: boolean }) {
  return (
    <div className="flex h-full flex-col gap-5 bg-[#202020] px-[21px] pt-[31px] pb-[21px]">
      <div className="flex flex-col items-center gap-0.5">
        <div className="flex flex-col items-center gap-3">
          {/* The token's place: the token itself lies over the canvas (see the card), where it can change by itself. */}
          <span className="block size-[46px]" />
          <span className="text-[28px] leading-[34px] font-medium tracking-[-0.7px] text-white">{t.title[done ? 1 : 0]}</span>
        </div>
        <span className="text-[14px] leading-[17px] text-[#8f8f8f]">{t.balance[done ? 1 : 0]}</span>
      </div>
      <div className="flex flex-col gap-4">
        <div className="rounded-[24px] border border-[#ebebeb1a] bg-[#30303080] px-[14px] py-px">
          {t.features.map((feature, i) => (
            <div key={feature}>
              <div className="flex h-11 items-center gap-3">
                <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-[#3a3a3a] text-[11px] leading-none text-white">✓</span>
                <span className="text-[14px] leading-[17px] text-white">{feature}</span>
              </div>
              <span className={`block h-px ${i < t.features.length - 1 ? 'bg-[#ebebeb0d]' : ''}`} />
            </div>
          ))}
        </div>
        <span className="block h-12" />
      </div>
    </div>
  )
}

function WaveLab() {
  const { locale } = Route.useRouteContext() as { locale: Locale }
  const t = COPY[locale]
  const [values, setValues] = useState<Values>(DEFAULTS)
  const [speed, setSpeed] = useState(1)
  const [still, setStill] = useState<number | null>(null)
  const [phase, setPhase] = useState<'rest' | 'busy' | 'done'>('rest')
  const [copied, setCopied] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const revealed = useRef<HTMLDivElement>(null)
  const wave = useRef<Wave | null>(null)
  const timers = useRef<number[]>([])
  const running = useRef(false)

  // Values survive a reload, so tuning can go on across sessions.
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE) ?? 'null')
      if (saved) setValues((v) => ({ ...v, ...saved, tune: { ...v.tune, ...saved.tune } }))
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

  useEffect(() => {
    if (!root.current || !content.current || !revealed.current) return
    const made = createWave(root.current, { content: content.current, revealed: revealed.current })
    wave.current = made
    return () => {
      timers.current.forEach(clearTimeout)
      made.destroy()
      wave.current = null
    }
  }, [])

  const options = () => ({
    source: values.type === 'center' ? root.current?.querySelector('[data-wave-token]') : root.current?.querySelector('[data-wave-cta]'),
    type: values.type,
    palette: values.palette,
    tune: values.tune,
  })
  const later = (seconds: number, run: () => void) => timers.current.push(window.setTimeout(run, (seconds * 1000) / speed))
  const rest = () => {
    timers.current.forEach(clearTimeout)
    timers.current = []
    running.current = false
    wave.current?.reset()
    setPhase('rest')
  }
  // As on the page the card is taken from: the button works for a moment, the wave leaves the token, and the card goes back a while after it has landed.
  const buy = () => {
    if (running.current) return
    if (phase === 'done') return rest()
    running.current = true
    setStill(null)
    setPhase('busy')
    later(BUSY, () => {
      wave.current?.play({ ...options(), speed, onFinish: () => later(REST, rest) })
      later(values.tune.anticipation + values.tune.travel * 0.03, () => {
        setPhase('done')
        running.current = false
      })
    })
  }

  // A still frame of the wave, to look at one moment of it.
  useEffect(() => {
    if (still === null) return
    timers.current.forEach(clearTimeout)
    timers.current = []
    running.current = false
    setPhase('rest')
    wave.current?.scrub(still, options())
    // The values are read when the frame is drawn.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [still, values])

  // Only what differs from the type's own defaults: that is what a caller would pass.
  const base = tuneOf(values.type)
  const changed = Object.fromEntries(KEYS.filter((k) => values.tune[k] !== base[k]).map((k) => [k, values.tune[k]]))
  const text = JSON.stringify({ WAVE: { type: values.type, palette: values.palette, tune: changed } }, null, 2)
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
  const row = 'flex items-center justify-between gap-2'
  const label = phase === 'rest' ? t.card.button.rest : phase === 'busy' ? t.card.button.busy : t.card.button.done

  return (
    <main className="min-h-dvh bg-background pt-24 pb-10 lg:pl-72 xl:pl-80">
      <section className="mx-4 flex min-h-[calc(100dvh-9rem)] items-center justify-center rounded-xl bg-[#171717] p-8">
        {/* The card of the "Center" example, box for box: 380 × 386, corners of 38. */}
        <div ref={root} data-wave-card="" className="relative isolate grid h-[386px] w-[380px] overflow-hidden rounded-[38px] bg-[#202020] font-sans">
          <div ref={content} className="col-start-1 row-start-1 min-h-0 min-w-0">
            <View t={t.card} done={false} />
          </div>
          <div ref={revealed} className="col-start-1 row-start-1 min-h-0 min-w-0">
            <View t={t.card} done />
          </div>
          {/* Over the canvas, and left out of its pictures: the button and the token are never bent. The wave leaves from the
              token, which is held still by it, and turns into the tick as the front goes. */}
          <div data-wave-skip="" className="pointer-events-none relative z-2 col-start-1 row-start-1 flex min-h-0 min-w-0 flex-col justify-end p-[21px]">
            {/* The box the wave leaves from keeps its size; what squeezes while the button works is the disc inside it. */}
            <span data-wave-token="" className="absolute top-[31px] left-[167px] size-[46px]">
              <span
                className={`flex size-full items-center justify-center rounded-full text-[20px] leading-none font-semibold transition-[background-color,scale] duration-200 ${
                  phase === 'done' ? 'bg-[#35ba00]' : 'bg-[#2d2d2d]'
                } ${phase === 'busy' ? 'motion-safe:scale-[0.94]' : ''}`}
              >
                <span className={`absolute text-[#9a9a9a] transition-opacity duration-150 ${phase === 'done' ? 'opacity-0' : ''}`}>$</span>
                <span className={`absolute text-white transition-opacity duration-200 ${phase === 'done' ? 'delay-150' : 'opacity-0'}`}>✓</span>
              </span>
            </span>
            <button
              type="button"
              data-wave-cta=""
              onClick={buy}
              className="press pointer-events-auto h-12 w-full rounded-full text-[14px] font-medium text-[#161616] transition-[background-color] duration-200"
              style={{ backgroundColor: phase === 'busy' ? '#bcbcbc' : phase === 'done' ? '#e4e4e4' : '#f8f8f8' }}
            >
              {label}
            </button>
          </div>
        </div>
      </section>

      <aside className="fixed inset-x-4 bottom-4 z-40 flex max-h-[46dvh] flex-col gap-3 overflow-y-auto rounded-xl border border-border bg-background p-4 text-ui lg:inset-x-auto lg:top-24 lg:bottom-4 lg:left-4 lg:max-h-none lg:w-64 xl:w-72">
        <h1 className="font-display text-title">{t.title}</h1>
        <p className="text-caption text-muted-foreground">{t.note}</p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              setValues(DEFAULTS)
              setStill(null)
              rest()
            }}
            className="press shrink-0 rounded-md border border-border px-3 py-2 text-ui font-medium"
          >
            {t.reset}
          </button>
          <button type="button" onClick={copy} className="press shrink-0 rounded-md bg-foreground px-3 py-2 text-ui font-medium text-background">
            {copied ? t.copied : t.copy}
          </button>
        </div>
        <div className={row}>
          <span>{t.type}</span>
          <span className="flex flex-wrap justify-end gap-1">
            {TYPES.map((type) => (
              <button key={type} type="button" aria-pressed={values.type === type} onClick={() => setValues((v) => ({ ...v, type, tune: tuneOf(type), palette: type === 'center' ? 'green' : 'colorful' }))} className={choice(values.type === type)}>
                {t.types[type]}
              </button>
            ))}
          </span>
        </div>
        <div className={row}>
          <span>{t.palette}</span>
          <span className="flex flex-wrap justify-end gap-1">
            {NAMES.map((name) => (
              <button
                key={name}
                type="button"
                aria-label={name}
                aria-pressed={values.palette === name}
                onClick={() => setValues((v) => ({ ...v, palette: name }))}
                className={`press size-6 rounded-full border-2 ${values.palette === name ? 'border-foreground' : 'border-transparent'}`}
                style={{ backgroundColor: `rgb(${PALETTES[name].colors[0].join(' ')})` }}
              />
            ))}
          </span>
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
        <Slider label={t.still} value={still ?? 0} min={0} max={1} step={0.001} onChange={setStill} />
        {GROUPS.map((group) => (
          <div key={group.id} className="flex flex-col gap-3">
            <hr className="border-border" />
            <h3 className="font-semibold">{t.groups[group.id]}</h3>
            {group.knobs.map((k) => (
              <Slider key={k.key} label={t.knobs[k.key]} value={values.tune[k.key]} min={k.min} max={k.max} step={k.step} onChange={(n) => setValues((v) => ({ ...v, tune: { ...v.tune, [k.key]: n } }))} />
            ))}
          </div>
        ))}
        <textarea readOnly value={text} rows={8} onFocus={(e) => e.currentTarget.select()} className="shrink-0 rounded-md border border-border bg-background p-2 font-mono text-micro" />
      </aside>
    </main>
  )
}
