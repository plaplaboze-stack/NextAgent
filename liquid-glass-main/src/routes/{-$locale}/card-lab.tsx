import { createFileRoute, notFound } from '@tanstack/react-router'
import { HugeiconsIcon } from '@hugeicons/react'
import { CloudIcon, NavigationIcon } from '@hugeicons/core-free-icons'
import { useEffect, useMemo, useState } from 'react'

import { GlassCard } from '@/components/liquid-glass/glass-card'
import type { GlassOptics } from '@/components/liquid-glass/glass-layer'

// Development only (a 404 in production): GlassCard's tint and its lines, on a light stage and a
// dark one side by side. Nothing in the kit changes here: the sliders reach the cards through
// `tint`, `blur` and `optics`. "Copy values" gives the numbers under the names they have in
// glass-card.tsx (TINT, BLUR, CARD_OPTICS, DARK), to paste back as the kit's own.
export const Route = createFileRoute('/{-$locale}/card-lab')({
  beforeLoad: () => {
    if (!import.meta.env.DEV) throw notFound()
  },
  head: () => ({ meta: [{ title: 'GlassCard lab — Liquid Glass UI' }, { name: 'robots', content: 'noindex' }] }),
  component: CardLab,
})

type Locale = 'en' | 'tr'
type Tone = 'light' | 'dark'
type Look = { tint: number; tintColor: string; borderColor: string; borderAlpha: number; outlineColor: string; outlineAlpha: number }
type Values = { light: Look; dark: Look; borderWidth: number; outlineWidth: number; blur: number; saturation: number }

// The kit's own values (glass-card.tsx): TINT, DARK, CARD_OPTICS, BLUR.
const DEFAULTS: Values = {
  light: { tint: 0.85, tintColor: '#ffffff', borderColor: '#000000', borderAlpha: 0, outlineColor: '#000000', outlineAlpha: 0 },
  dark: { tint: 0.62, tintColor: '#282828', borderColor: '#ffffff', borderAlpha: 0.45, outlineColor: '#000000', outlineAlpha: 0.17 },
  borderWidth: 0.95,
  outlineWidth: 0.1,
  blur: 3,
  saturation: 1.5,
}

// The stages the site's previews sit on (--stage in styles.css), one per theme.
const STAGE: Record<Tone, { bg: string; ink: string }> = {
  light: { bg: '#ececee', ink: '#17181a' },
  dark: { bg: '#121315', ink: '#f4f4f5' },
}

type Slide = { key: 'tint' | 'borderAlpha' | 'outlineAlpha'; colour: 'tintColor' | 'borderColor' | 'outlineColor'; max: number; step: number }
// Each tone: a cover and a colour for the tint, the line inside the rim and the outline on the edge.
const LOOK: Slide[] = [
  { key: 'tint', colour: 'tintColor', max: 1, step: 0.01 },
  { key: 'borderAlpha', colour: 'borderColor', max: 1, step: 0.005 },
  { key: 'outlineAlpha', colour: 'outlineColor', max: 1, step: 0.005 },
]
const SHARED: { key: 'borderWidth' | 'outlineWidth' | 'blur' | 'saturation'; max: number; step: number }[] = [
  { key: 'borderWidth', max: 4, step: 0.05 },
  { key: 'outlineWidth', max: 4, step: 0.05 },
  { key: 'blur', max: 20, step: 0.5 },
  { key: 'saturation', max: 3, step: 0.05 },
]

const COPY = {
  en: {
    title: 'Card: tint and lines',
    note: 'Changes apply at once and survive a reload. The line sits just inside the rim; the outline lies on the very edge, outside it.',
    reset: 'Reset',
    copy: 'Copy values',
    copied: 'Copied',
    tones: { light: 'Light glass', dark: 'Dark glass' },
    stages: { light: 'Light page', dark: 'Dark page' },
    both: 'Both',
    backdrop: 'Behind the cards',
    backdrops: { colour: 'Colour', plain: 'Plain' },
    tint: 'Tint',
    borderAlpha: 'Line',
    outlineAlpha: 'Outline',
    borderWidth: 'Line width (px)',
    outlineWidth: 'Outline width (px)',
    blur: 'Frost (px)',
    saturation: 'Saturation',
    colour: 'colour',
    words: ['Atlas', 'Harbour', 'Field notes'],
    city: 'Istanbul',
    sky: 'Cloudy',
    range: 'H:19° L:15°',
    heading: 'Reads over anything',
    body: 'The tint is what keeps this text readable while the colours pass behind the card.',
    small: 'Secondary text at 60%',
  },
  tr: {
    title: 'Card: tint ve çizgiler',
    note: 'Değişiklikler anında uygulanır ve sayfa yenilense de kalır. Çizgi kenarın hemen içindedir; dış çizgi en dışta, onun dışında durur.',
    reset: 'Sıfırla',
    copy: 'Değerleri kopyala',
    copied: 'Kopyalandı',
    tones: { light: 'Açık cam', dark: 'Koyu cam' },
    stages: { light: 'Açık sayfa', dark: 'Koyu sayfa' },
    both: 'İkisi de',
    backdrop: 'Kartların arkası',
    backdrops: { colour: 'Renkli', plain: 'Düz' },
    tint: 'Tint',
    borderAlpha: 'Çizgi',
    outlineAlpha: 'Dış çizgi',
    borderWidth: 'Çizgi kalınlığı (px)',
    outlineWidth: 'Dış çizgi kalınlığı (px)',
    blur: 'Buz (px)',
    saturation: 'Doygunluk',
    colour: 'rengi',
    words: ['Atlas', 'Liman', 'Saha notları'],
    city: 'İstanbul',
    sky: 'Bulutlu',
    range: 'Y:19° D:15°',
    heading: 'Her şeyin üstünde okunur',
    body: 'Renkler kartın arkasından geçerken bu metni okunur tutan şey tinttir.',
    small: 'İkincil metin, %60',
  },
}

// Bumped when the set of values changes, so stale saved ones do not override the kit's.
const STORE = 'glass-card-tuning-1'

const HEX = /^#[0-9a-f]{6}$/i

/** A slider with its number beside it, typed in for a finer step than the drag gives. */
function Knob({ label, value, max, step, onChange }: { label: string; value: number; max: number; step: number; onChange: (v: number) => void }) {
  const set = (raw: string) => {
    const n = Number(raw)
    if (raw !== '' && Number.isFinite(n)) onChange(Math.min(max, Math.max(0, n)))
  }
  return (
    <div className="flex flex-col gap-1">
      <span className="flex items-baseline justify-between gap-2">
        <span>{label}</span>
        <input
          type="number"
          aria-label={label}
          min={0}
          max={max}
          step={step}
          value={value}
          onChange={(e) => set(e.target.value)}
          className="w-16 rounded-md border border-border bg-background px-1.5 py-0.5 text-right font-mono text-caption tabular-nums"
        />
      </span>
      <input type="range" aria-label={label} min={0} max={max} step={step} value={value} onChange={(e) => set(e.target.value)} className="w-full" />
    </div>
  )
}

/** A colour: the picker, and the value as text for any CSS colour. */
function Colour({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-muted-foreground">{label}</span>
      <span className="flex items-center gap-1.5">
        <input type="color" aria-label={label} value={HEX.test(value) ? value : '#000000'} onChange={(e) => onChange(e.target.value)} className="size-6 rounded border border-border bg-background p-0" />
        <input
          type="text"
          aria-label={label}
          value={value}
          spellCheck={false}
          onChange={(e) => onChange(e.target.value)}
          className="w-20 rounded-md border border-border bg-background px-1.5 py-0.5 font-mono text-caption"
        />
      </span>
    </div>
  )
}

/** One page for the glass to stand on, in the light or the dark stage colour, with two cards. */
function Stage({ tone, values, colourful, locale }: { tone: Tone; values: Values; colourful: boolean; locale: Locale }) {
  const t = COPY[locale]
  const look = values[tone]
  // Every value is handed over at the top level, where the card reads it for light and dark glass
  // alike, so each stage shows its own tone's numbers whichever way the tint colour falls.
  const optics = useMemo<GlassOptics>(
    () => ({
      tintColor: look.tintColor,
      borderColor: look.borderColor,
      borderAlpha: look.borderAlpha,
      borderWidth: values.borderWidth,
      outlineColor: look.outlineColor,
      outlineAlpha: look.outlineAlpha,
      outlineWidth: values.outlineWidth,
      saturation: values.saturation,
      dark: { tint: look.tint, tintColor: look.tintColor, borderColor: look.borderColor, borderAlpha: look.borderAlpha, outlineColor: look.outlineColor, outlineAlpha: look.outlineAlpha },
    }),
    [look, values.borderWidth, values.outlineWidth, values.saturation],
  )
  return (
    <section className="relative isolate flex min-h-[38rem] flex-col items-center justify-center gap-6 overflow-hidden rounded-xl px-4 py-14" style={{ background: STAGE[tone].bg, color: STAGE[tone].ink }}>
      <h2 className="absolute top-4 left-4 text-caption opacity-60">{t.stages[tone]}</h2>
      {/* What the glass bends: flat colour and plain shapes, as in the demos. */}
      {colourful && (
        <div aria-hidden className="absolute inset-0 -z-10">
          <span className="absolute top-[12%] left-[8%] size-56 rounded-full bg-[#ff5a36]" />
          <span className="absolute top-[30%] right-[6%] size-64 rounded-full bg-[#2f6bff]" />
          <span className="absolute bottom-[12%] left-[14%] h-32 w-72 rounded-full bg-[#ffc233]" />
          <span className="absolute right-[18%] bottom-[8%] size-28 rounded-full bg-[#30d158]" />
          <div className="absolute top-[26%] left-[12%] flex flex-col gap-1 text-6xl font-semibold tracking-tight">
            {t.words.map((word) => (
              <span key={word}>{word}</span>
            ))}
          </div>
        </div>
      )}
      <GlassCard tint={look.tint} blur={values.blur} optics={optics} className="flex size-44 flex-col justify-between p-4">
        <div>
          <p className="flex items-center gap-1 text-[13px] font-semibold">
            {t.city}
            <HugeiconsIcon icon={NavigationIcon} className="size-2.5 fill-current" />
          </p>
          <p className="mt-0.5 text-[44px] leading-none font-light tracking-[-0.04em]">16°</p>
        </div>
        <div className="text-[12px] leading-snug font-semibold">
          <HugeiconsIcon icon={CloudIcon} className="mb-1 size-4 fill-current" />
          <p>{t.sky}</p>
          <p className="opacity-60">{t.range}</p>
        </div>
      </GlassCard>
      <GlassCard tint={look.tint} blur={values.blur} optics={optics} className="flex w-72 max-w-full flex-col gap-1.5 p-5">
        <p className="text-[15px] font-semibold">{t.heading}</p>
        <p className="text-[13px] leading-snug">{t.body}</p>
        <p className="text-[12px] font-medium opacity-60">{t.small}</p>
      </GlassCard>
    </section>
  )
}

function CardLab() {
  const { locale } = Route.useRouteContext()
  const t = COPY[locale]
  const [values, setValues] = useState<Values>(DEFAULTS)
  const [colourful, setColourful] = useState(true)
  const [copied, setCopied] = useState(false)
  const [loaded, setLoaded] = useState(false)

  // Values survive a reload, so tuning can go on across sessions.
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE) ?? 'null')
      if (saved) setValues((v) => ({ ...v, ...saved, light: { ...v.light, ...saved.light }, dark: { ...v.dark, ...saved.dark } }))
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

  const setLook = (tone: Tone, patch: Partial<Look>) => setValues((v) => ({ ...v, [tone]: { ...v[tone], ...patch } }))

  // Under the names the values have in glass-card.tsx.
  const { light, dark } = values
  const text = JSON.stringify(
    {
      TINT: light.tint,
      BLUR: values.blur,
      CARD_OPTICS: {
        tintColor: light.tintColor,
        borderColor: light.borderColor,
        borderAlpha: light.borderAlpha,
        borderWidth: values.borderWidth,
        outlineColor: light.outlineColor,
        outlineAlpha: light.outlineAlpha,
        outlineWidth: values.outlineWidth,
        saturation: values.saturation,
      },
      DARK: { tintColor: dark.tintColor, tint: dark.tint, borderColor: dark.borderColor, borderAlpha: dark.borderAlpha, outlineColor: dark.outlineColor, outlineAlpha: dark.outlineAlpha },
    },
    null,
    2,
  )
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

  return (
    <main className="min-h-dvh bg-background pt-24 pb-10 lg:pr-72 xl:pr-80">
      <div className="mx-auto grid max-w-5xl gap-4 px-4 md:grid-cols-2">
        <Stage tone="light" values={values} colourful={colourful} locale={locale} />
        <Stage tone="dark" values={values} colourful={colourful} locale={locale} />
      </div>
      <aside
        data-glass-skip=""
        className="fixed top-24 right-4 bottom-4 z-40 flex w-64 flex-col gap-3 overflow-y-auto rounded-xl border border-border bg-background p-4 text-ui text-foreground xl:w-72 max-lg:static max-lg:mx-auto max-lg:mt-6 max-lg:w-[calc(100%-2rem)]"
      >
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
        <div className="flex items-center justify-between gap-2">
          <span>{t.backdrop}</span>
          <span className="flex gap-1">
            {([true, false] as const).map((on) => (
              <button key={String(on)} type="button" aria-pressed={colourful === on} onClick={() => setColourful(on)} className={choice(colourful === on)}>
                {on ? t.backdrops.colour : t.backdrops.plain}
              </button>
            ))}
          </span>
        </div>
        {(['light', 'dark'] as const).map((tone) => (
          <div key={tone} className="flex flex-col gap-3">
            <hr className="border-border" />
            <h3 className="font-semibold">{t.tones[tone]}</h3>
            {LOOK.map((k) => (
              <div key={k.key} className="flex flex-col gap-1.5">
                <Knob label={t[k.key]} value={values[tone][k.key]} max={k.max} step={k.step} onChange={(n) => setLook(tone, { [k.key]: n })} />
                <Colour label={`${t[k.key]} ${t.colour}`} value={values[tone][k.colour]} onChange={(c) => setLook(tone, { [k.colour]: c })} />
              </div>
            ))}
          </div>
        ))}
        <hr className="border-border" />
        <h3 className="font-semibold">{t.both}</h3>
        {SHARED.map((k) => (
          <Knob key={k.key} label={t[k.key]} value={values[k.key]} max={k.max} step={k.step} onChange={(n) => setValues((v) => ({ ...v, [k.key]: n }))} />
        ))}
        <textarea readOnly value={text} rows={10} onFocus={(e) => e.currentTarget.select()} className="shrink-0 rounded-md border border-border bg-background p-2 font-mono text-micro" />
      </aside>
    </main>
  )
}
