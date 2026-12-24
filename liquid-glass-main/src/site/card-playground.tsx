import { useEffect, useRef, useState, type ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { GlassCard, type GlassCardProps } from '@/components/liquid-glass/glass-card'

import { CodeBlock } from './code'
import type { Locale } from './i18n'
import { useTheme, type Theme } from './theme'

// The Card page's playground: its two glasses side by side, and what a caller can say about them
// (GlassCard's own props) as controls, after the Materials page of moerat's Liquid Glass. The code
// is what is on the stage. Behind the cards lies the grid of the demos, in plain DOM.

const COPY = {
  en: {
    label: 'Card playground',
    preview: 'Preview',
    code: 'Code',
    stage: 'Page',
    light: 'Light',
    dark: 'Dark',
    amount: 'Tint',
    clear: 'Clear',
    default: 'Default',
    tinted: 'Tinted',
    adaptive: 'Adaptive',
    on: 'On',
    off: 'Off',
    tint: 'Colour',
    strength: 'Strength',
    regular: 'Regular',
    strong: 'Strong',
    reset: 'Reset',
    frosted: 'Frosted',
    sharp: 'Clear',
    colours: ['Red', 'Orange', 'Green', 'Blue', 'Purple', 'Pink', 'Ink'],
  },
  tr: {
    label: 'Card oyun alanı',
    preview: 'Önizleme',
    code: 'Kod',
    stage: 'Sayfa',
    light: 'Açık',
    dark: 'Koyu',
    amount: 'Ton',
    clear: 'Şeffaf',
    default: 'Varsayılan',
    tinted: 'Yoğun',
    adaptive: 'Uyum',
    on: 'Açık',
    off: 'Kapalı',
    tint: 'Renk',
    strength: 'Renk gücü',
    regular: 'Normal',
    strong: 'Güçlü',
    reset: 'Sıfırla',
    frosted: 'Buzlu',
    sharp: 'Berrak',
    colours: ['Kırmızı', 'Turuncu', 'Yeşil', 'Mavi', 'Mor', 'Pembe', 'Siyah'],
  },
}

const COLOURS = ['#ff3b30', '#ff9500', '#34c759', '#0088ff', '#af52de', '#ff2d55', '#111111']
/** How much a colour takes over the glass, as the alpha of its hex. */
const STRENGTH = { regular: '40', strong: 'b3' }
const STAGE: Record<Theme, { background: string; color: string }> = {
  light: { background: '#ececee', color: '#17181a' },
  dark: { background: '#121315', color: '#f4f4f5' },
}

type Amount = 'clear' | 'default' | 'tinted'

const COLS = 15
const ROWS = 9

/** 1 around the middle of the grid, falling to 0 at its edge. */
const fade = (col: number, row: number) => {
  const distance = Math.hypot((col - (COLS - 1) / 2) / (COLS / 2), (row - (ROWS - 1) / 2) / (ROWS / 2))
  return Math.min(1, Math.max(0, (1 - distance) / 0.45))
}

/** The demos' fine grid, centred on the cards: every cell draws its own top and left line, fainter towards the edge. */
function Grid({ dark }: { dark: boolean }) {
  const line = dark ? 'bg-white/10' : 'bg-black/10'
  return (
    <div className="absolute top-1/2 left-1/2 grid -translate-x-1/2 -translate-y-1/2 grid-cols-[repeat(15,40px)]">
      {Array.from({ length: COLS * ROWS }, (_, i) => (
        <span key={i} className="relative size-10" style={{ opacity: fade(i % COLS, Math.floor(i / COLS)) }}>
          <span className={`absolute inset-x-0 top-0 h-px ${line}`} />
          <span className={`absolute inset-y-0 left-0 w-px ${line}`} />
        </span>
      ))}
    </div>
  )
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2.5">
      <span aria-hidden className="text-ui text-muted-foreground">
        {label}
      </span>
      {children}
    </div>
  )
}

function Choice<T extends string>({ label, value, onChange, options }: { label: string; value: T; onChange: (value: T) => void; options: [T, string][] }) {
  return (
    // (Pressing the chosen one again keeps it: there is always one.)
    <ToggleGroup type="single" size="sm" aria-label={label} value={value} onValueChange={(next) => next && onChange(next as T)}>
      {options.map(([id, name]) => (
        <ToggleGroupItem key={id} value={id}>
          {name}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}

export function CardPlayground({ locale }: { locale: Locale }) {
  const t = COPY[locale]
  const [theme] = useTheme()
  // The page's own theme until you pick one.
  const [picked, setPicked] = useState<Theme | null>(null)
  const [amount, setAmount] = useState<Amount>('default')
  const [adaptive, setAdaptive] = useState(true)
  const [colour, setColour] = useState<string | null>(null)
  const [strength, setStrength] = useState<keyof typeof STRENGTH>('strong')
  const stage = picked ?? theme

  const tintColor = colour ? colour + STRENGTH[strength] : undefined
  // The glass reads the colour of the page around it when it is measured, and a stage that changes under it is nothing it can see.
  const cards = useRef<HTMLDivElement>(null)
  useEffect(() => cards.current?.querySelectorAll('[data-glass-host]').forEach((card) => card.dispatchEvent(new Event('glass-measure'))), [stage])

  const shared: Partial<GlassCardProps> = { tintColor, adaptive }
  const written = (own: string) => {
    const props = [own, tintColor && `tintColor="${tintColor}"`, !adaptive && 'adaptive={false}', 'className="size-36 rounded-[32px] p-4"'].filter(Boolean)
    return props.length < 3 ? `<GlassCard ${props.join(' ')}>…</GlassCard>` : `<GlassCard\n  ${props.join('\n  ')}\n>\n  …\n</GlassCard>`
  }
  const code = `import { GlassCard } from '@/components/liquid-glass'

${written(amount === 'default' ? '' : `tintAmount="${amount}"`)}
${written('surface="clear"')}`

  const card = (name: string, own: Partial<GlassCardProps>) => (
    <figure className="relative flex flex-col items-center gap-3">
      <GlassCard {...own} {...shared} className="flex size-30 items-end rounded-[32px] p-4 sm:size-36">
        <span aria-hidden className="text-title font-semibold">
          Aa
        </span>
      </GlassCard>
      <figcaption className="rounded-full px-2.5 py-0.5 text-ui font-medium" style={STAGE[stage]}>
        {name}
      </figcaption>
    </figure>
  )

  return (
    <Tabs defaultValue="preview" className="overflow-hidden rounded-2xl border border-border bg-background">
      <div className="flex min-h-11 flex-wrap items-center gap-1 border-b border-border px-2 py-1.5">
        <TabsList aria-label={t.label}>
          <TabsTrigger value="preview">{t.preview}</TabsTrigger>
          <TabsTrigger value="code">{t.code}</TabsTrigger>
        </TabsList>
        <div className="ml-auto">
          <Choice label={t.stage} value={stage} onChange={setPicked} options={[['light', t.light], ['dark', t.dark]]} />
        </div>
      </div>
      {/* The stage stays mounted so the glass keeps its state when you peek at the code. */}
      <TabsContent value="preview" forceMount className="data-[state=inactive]:hidden">
        <div ref={cards} className="relative isolate flex min-h-[340px] items-center justify-center gap-6 overflow-hidden p-6 sm:gap-8" style={STAGE[stage]}>
          <div aria-hidden className="absolute inset-0">
            <Grid dark={stage === 'dark'} />
          </div>
          {card(t.frosted, { surface: 'frosted', tintAmount: amount })}
          {card(t.sharp, { surface: 'clear' })}
        </div>
      </TabsContent>
      <TabsContent value="code">
        <CodeBlock code={code} locale={locale} bare />
      </TabsContent>
      <div className="divide-y divide-border border-t border-border">
        <Row label={t.amount}>
          <Choice label={t.amount} value={amount} onChange={setAmount} options={[['clear', t.clear], ['default', t.default], ['tinted', t.tinted]]} />
        </Row>
        <Row label={t.adaptive}>
          <Choice label={t.adaptive} value={adaptive ? 'on' : 'off'} onChange={(v) => setAdaptive(v === 'on')} options={[['on', t.on], ['off', t.off]]} />
        </Row>
        <Row label={t.tint}>
          <div role="group" aria-label={t.tint} className="flex flex-wrap items-center gap-2">
            {colour && (
              <Button variant="ghost" size="xs" onClick={() => setColour(null)}>
                {t.reset}
              </Button>
            )}
            {COLOURS.map((hex, i) => (
              <button
                key={hex}
                type="button"
                aria-label={t.colours[i]}
                aria-pressed={colour === hex}
                onClick={() => setColour(hex)}
                className="press size-6 cursor-pointer rounded-full border border-border aria-pressed:outline-2 aria-pressed:outline-offset-2 aria-pressed:outline-foreground"
                style={{ background: hex }}
              />
            ))}
          </div>
        </Row>
        {colour && (
          <Row label={t.strength}>
            <Choice label={t.strength} value={strength} onChange={setStrength} options={[['regular', t.regular], ['strong', t.strong]]} />
          </Row>
        )}
      </div>
    </Tabs>
  )
}
