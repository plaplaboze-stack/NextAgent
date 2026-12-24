import { createFileRoute, notFound } from '@tanstack/react-router'
import { FavouriteIcon, LibraryIcon, MusicNote03Icon, UserIcon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { useEffect, useState } from 'react'

import { GlassActionButton } from '@/components/liquid-glass/glass-action-button'
import { GlassButton } from '@/components/liquid-glass/glass-button'
import { GlassCard } from '@/components/liquid-glass/glass-card'
import { GlassInput } from '@/components/liquid-glass/glass-input'
import { GlassSelect } from '@/components/liquid-glass/glass-select'
import { GlassSurfaceProvider, type GlassSurface } from '@/components/liquid-glass/glass-surface'
import { GlassTabBar } from '@/components/liquid-glass/glass-tab-bar'
import { GlassTabs } from '@/components/liquid-glass/glass-tabs'

// Development only (a 404 in production): the kit's surfaces one under the other, the same
// components on the same backdrop, on a light stage and a dark one. Nothing is tuned here: the
// numbers of each surface live in the kit (glass-surface.tsx).
export const Route = createFileRoute('/{-$locale}/surface-lab')({
  beforeLoad: () => {
    if (!import.meta.env.DEV) throw notFound()
  },
  head: () => ({ meta: [{ title: 'Surface lab — Liquid Glass UI' }, { name: 'robots', content: 'noindex' }] }),
  component: SurfaceLab,
})

const COPY = {
  en: {
    title: 'Surface lab',
    lead: 'The same components in every kind of glass. Press and drag them: only the glass differs.',
    backdrop: 'Backdrop',
    backdrops: { grid: 'Grid', colour: 'Colour', text: 'Text' },
    surfaces: { liquid: 'liquid', frosted: 'frosted', hybrid: 'hybrid (default): frosted body, the clear lens of liquid on Tabs, the lens of frosted on Tab Bar, light that follows the pointer' },
    range: 'Range',
    options: ['Day', 'Week', 'Month', 'Year'],
    tabs: ['Music', 'Library', 'Saved', 'Profile'],
    save: 'Save changes',
    send: 'Send',
    field: 'City',
    value: 'Istanbul',
    clear: 'Clear',
    card: 'Weekly summary',
    body: 'You walked 42 km this week, 6 more than the last.',
    filler: 'What lies behind the glass is what tells one kind from the other. ',
  },
  tr: {
    title: 'Yüzey laboratuvarı',
    lead: 'Aynı bileşenler üç ayrı camda. Basıp sürükle: yalnız cam değişiyor.',
    backdrop: 'Zemin',
    backdrops: { grid: 'Izgara', colour: 'Renk', text: 'Yazı' },
    surfaces: { liquid: 'liquid', frosted: 'frosted', hybrid: 'hybrid (melez, varsayılan): buzlu gövde, Tabs\'ta liquid camının berrak merceği, Tab Bar\'da frosted merceği, imleci izleyen ışık' },
    range: 'Aralık',
    options: ['Gün', 'Hafta', 'Ay', 'Yıl'],
    tabs: ['Müzik', 'Kitaplık', 'Kayıtlı', 'Profil'],
    save: 'Değişiklikleri kaydet',
    send: 'Gönder',
    field: 'Şehir',
    value: 'İstanbul',
    clear: 'Temizle',
    card: 'Haftalık özet',
    body: 'Bu hafta 42 km yürüdün, geçen haftadan 6 km fazla.',
    filler: 'Bir camı ötekinden ayıran, arkasında duran şeydir. ',
  },
}
type Copy = (typeof COPY)['en']
type Backdrop = keyof Copy['backdrops']

const VALUES = ['a', 'b', 'c', 'd'] as const
const ICONS = [MusicNote03Icon, LibraryIcon, FavouriteIcon, UserIcon]
const SHAPES = ['left-[-3rem] top-6 size-56 bg-rose-500', 'right-[-2rem] top-24 size-64 bg-blue-600', 'left-10 top-72 size-52 bg-amber-400', 'right-8 bottom-6 size-48 bg-emerald-500']

function Behind({ kind, copy }: { kind: Backdrop; copy: Copy }) {
  if (kind === 'colour') return SHAPES.map((at) => <span key={at} className={`absolute rounded-full ${at}`} />)
  if (kind === 'text') return <p className="p-2 text-sm leading-6 text-neutral-700 dark:text-neutral-300">{copy.filler.repeat(40)}</p>
  return (
    <>
      {Array.from({ length: 19 }, (_, i) => (
        <span key={`r${i}`} className="absolute inset-x-0 h-px bg-black/10 dark:bg-white/10" style={{ top: 20 + i * 40 }} />
      ))}
      {Array.from({ length: 16 }, (_, i) => (
        <span key={`c${i}`} className="absolute inset-y-0 w-px bg-black/10 dark:bg-white/10" style={{ left: 20 + i * 40 }} />
      ))}
    </>
  )
}

function Stage({ surface, tone, kind, copy }: { surface: GlassSurface; tone: 'light' | 'dark'; kind: Backdrop; copy: Copy }) {
  const [range, setRange] = useState<string>('b')
  return (
    <div data-theme={tone} data-lab={`${surface}-${tone}`} className="relative isolate flex h-[46rem] min-w-0 flex-col items-center justify-evenly overflow-hidden rounded-2xl bg-[#ebebed] p-4 text-neutral-900 dark:bg-[#101113] dark:text-white" style={{ colorScheme: tone }}>
      <div aria-hidden className="absolute inset-0 -z-10 overflow-hidden">
        <Behind kind={kind} copy={copy} />
      </div>
      <GlassSurfaceProvider surface={surface}>
        <GlassCard className="w-72 p-5">
          <p className="text-sm font-semibold">{copy.card}</p>
          <p className="mt-1 text-sm">{copy.body}</p>
        </GlassCard>
        <GlassButton size="lg">{copy.save}</GlassButton>
        <GlassActionButton onAction={() => new Promise((done) => setTimeout(done, 900))} resetAfter={1500}>
          {copy.send}
        </GlassActionButton>
        <GlassInput aria-label={copy.field} size="lg" clearable clearLabel={copy.clear} defaultValue={copy.value} />
        <GlassSelect label={copy.range} options={VALUES.map((value, i) => ({ value, label: copy.options[i] }))} defaultValue="b" />
        <GlassTabs aria-label={copy.range} size="lg" value={range} onValueChange={setRange} options={VALUES.map((value, i) => ({ value: value as string, label: copy.options[i] }))} />
        <GlassTabBar aria-label={copy.title} items={VALUES.map((value, i) => ({ value, label: copy.tabs[i], icon: <HugeiconsIcon icon={ICONS[i]} /> }))} />
      </GlassSurfaceProvider>
    </div>
  )
}

function SurfaceLab() {
  const { locale } = Route.useRouteContext()
  const copy = COPY[locale]
  const [kind, setKind] = useState<Backdrop>('grid')
  // The dark stage sets its own theme, a light one inside a dark page cannot: the lab's page is light while it is open.
  useEffect(() => {
    const root = document.documentElement
    const was = root.dataset.theme
    root.dataset.theme = 'light'
    return () => {
      root.dataset.theme = was
    }
  }, [])
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-10">
      <h1 className="font-display text-3xl">{copy.title}</h1>
      <p className="mt-2 text-body text-muted-foreground">{copy.lead}</p>
      <fieldset className="mt-6 flex items-center gap-4 text-ui">
        <legend className="sr-only">{copy.backdrop}</legend>
        {(Object.keys(copy.backdrops) as Backdrop[]).map((k) => (
          <label key={k} className="flex items-center gap-1.5">
            <input type="radio" name="backdrop" value={k} checked={kind === k} onChange={() => setKind(k)} />
            {copy.backdrops[k]}
          </label>
        ))}
      </fieldset>
      {(['hybrid', 'liquid', 'frosted'] as const).map((surface) => (
        <section key={surface} className="mt-8">
          <h2 className="mb-3 font-mono text-ui">{copy.surfaces[surface]}</h2>
          <div className="grid gap-4 md:grid-cols-2">
            {/* A new backdrop is a new stage: glass at rest does not watch what lies behind it. */}
            <Stage key={`light-${kind}`} surface={surface} tone="light" kind={kind} copy={copy} />
            <Stage key={`dark-${kind}`} surface={surface} tone="dark" kind={kind} copy={copy} />
          </div>
        </section>
      ))}
    </main>
  )
}
