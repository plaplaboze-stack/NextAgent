import { HugeiconsIcon } from '@hugeicons/react'
import { CheckIcon, CloudIcon, CopyIcon, NavigationIcon, RotateCcwIcon } from '@hugeicons/core-free-icons'
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'

import { GlassCard, GlassLayer, type GlassOptics } from '@/components/liquid-glass'
import { GlassDialog, GlassDialogClose, GlassDialogContent, GlassDialogDescription, GlassDialogFooter, GlassDialogTitle, GlassDialogTrigger } from '@/components/liquid-glass/glass-dialog'
import { NumberPop } from '@/components/ui/number-pop'

import { column } from './chrome'
import type { Locale } from './i18n'
import { setTheme, useTheme, type Theme } from './theme'

// Development only (route /tune, a 404 in production): GlassCard's glass on sliders, like the
// reference shader's panel. Tune it by eye on the card demo, copy the values, and they become
// the card's fixed defaults. Colours are kept per theme; everything else is shared.
// Two views. Lens: Glisse's "As a lens" (github.com/0kzh/glisse, MIT), a round glass to drag over
// a picture under the same six sliders, drawn by the kit's engine through its bezel bend
// (`bendMode: 'bezel'`, Glisse's own formula). Card: two stages over the same backdrop, today's
// card above (before) and the tuning below (after), with Glisse's glass as presets. Dialog: the
// real GlassDialog, open inside a frame over a page of text, with a tuning of its own and its dim.

type Tone = { tint: string; tintAlpha: number; border: string; borderAlpha: number; shine: number }
type Tuning = {
  light: Tone
  dark: Tone
  borderWidth: number
  frostedRadius: number
  frostedOverlay: number
  frostEdge: number
  saturation: number
  clearBlur: number
  clearBlurEdge: number
  /** How the rim bends: towards the centre (the card's own), along the rim (a button's), or as Glisse's bezel. */
  bendMode: 'radial' | 'edge' | 'bezel'
  zoom: number
  refract: number
  bendDepth: number
  bendCurve: number
  dispersion: number
  magnify: number
  lighting: number
  rim: number
  rimWidth: number
  bevel: number
  fresnel: number
  inner: number
  reflection: number
  caustic: number
  cursorLight: boolean
  shadow: number
  shadowSoftness: number
  shadowOffset: number
}
type Num = Exclude<keyof Tuning, 'light' | 'dark' | 'cursorLight' | 'bendMode'>

/** Today's look: what GlassCard draws with no tuning. */
const DEFAULTS: Tuning = {
  light: { tint: '#ffffff', tintAlpha: 0.85, border: '#000000', borderAlpha: 0.08, shine: 0 },
  dark: { tint: '#282828', tintAlpha: 0.62, border: '#ffffff', borderAlpha: 0.08, shine: 0 },
  borderWidth: 0.5,
  frostedRadius: 6,
  frostedOverlay: 1,
  frostEdge: 1,
  saturation: 1.5,
  clearBlur: 0.35,
  clearBlurEdge: 2.2,
  bendMode: 'radial',
  zoom: 1,
  refract: 1,
  bendDepth: 0.7,
  bendCurve: 12,
  dispersion: 0,
  magnify: 0,
  lighting: 0,
  rim: 1,
  rimWidth: 1,
  bevel: 1,
  fresnel: 1,
  inner: 1,
  reflection: 1,
  caustic: 1,
  cursorLight: false,
  shadow: 1,
  shadowSoftness: 1,
  shadowOffset: 1,
}

// Glisse's glass over a picture (src/styles.css and src/internal/optics.ts there), as it reads its
// own settings, for the stage's cards (176px tall):
// - Tint: `--lg-glass`, white at 0.6 on a light page and rgb(40 40 40) at 0.62 on a dark one.
// - Frost: `blur(16px) saturate(1.5)` on regular glass, 3px on the glass of controls.
// - Bend: a bevel 0.3 of the shorter side wide, 36px at most (0.41 of half a 176px card), bent by
//   2 (the pull at the very edge is half of that, 36px), the colours split by 0.6.
// - Rim: a white light at 0.3 (0.13 on dark) over a 0.5px edge line at 0.08, black or white.
const GLISSE: Partial<Tuning> = {
  light: { tint: '#ffffff', tintAlpha: 0.6, border: '#000000', borderAlpha: 0.08, shine: 0.3 },
  dark: { tint: '#282828', tintAlpha: 0.62, border: '#ffffff', borderAlpha: 0.08, shine: 0.13 },
  borderWidth: 0.5,
  frostedOverlay: 1,
  frostEdge: 1,
  saturation: 1.5,
  bendMode: 'bezel',
  refract: 2,
  bendDepth: 0.41,
  dispersion: 0.6,
  zoom: 1,
  magnify: 0,
}
/** The card's glass before 2.2.1: a heavier tint and frost, a wide deep bend, a white line. */
const PREVIOUS: Tuning = {
  ...DEFAULTS,
  light: { tint: '#ffffff', tintAlpha: 0.7, border: '#ffffff', borderAlpha: 0.6, shine: 0 },
  dark: { tint: '#000000', tintAlpha: 0.7, border: '#ffffff', borderAlpha: 0.25, shine: 0 },
  borderWidth: 1.3,
  frostedRadius: 10,
  saturation: 1,
  bendDepth: 1.35,
  bendCurve: 9.75,
}
type PresetId = 'today' | 'previous' | 'regular' | 'control'
const PRESETS: { id: PresetId; label: L; tuning: Tuning }[] = [
  { id: 'today', label: { en: 'Today', tr: 'Bugünkü' }, tuning: DEFAULTS },
  { id: 'previous', label: { en: 'Before 2.2.1', tr: '2.2.1 öncesi' }, tuning: PREVIOUS },
  { id: 'regular', label: { en: 'Glisse · Regular', tr: 'Glisse · Regular' }, tuning: { ...DEFAULTS, ...GLISSE, frostedRadius: 32 } },
  { id: 'control', label: { en: 'Glisse · Default', tr: 'Glisse · Default' }, tuning: { ...DEFAULTS, ...GLISSE, frostedRadius: 6 } },
]

// Renamed when the defaults change, so values saved for the old look don't come back.
const STORE = 'liquid-glass-tuner-card-7'

// Glisse's "As a lens" (site/src/pages/pages.tsx and site/src/examples/lens.tsx there): the same
// six settings, with its ranges, steps and starting values.
type LensKey = 'size' | 'depth' | 'bend' | 'dispersion' | 'zoom' | 'blur'
type LensTuning = Record<LensKey, number>
const LENS: { key: LensKey; label: string; min: number; max: number; step: number; from: number; digits: number }[] = [
  { key: 'size', label: 'Size', min: 80, max: 240, step: 2, from: 150, digits: 0 },
  { key: 'depth', label: 'Depth', min: 0.05, max: 1, step: 0.01, from: 0.55, digits: 2 },
  { key: 'bend', label: 'Bend', min: -1, max: 3, step: 0.05, from: 1.7, digits: 2 },
  { key: 'dispersion', label: 'Dispersion', min: 0, max: 3, step: 0.05, from: 1.4, digits: 2 },
  { key: 'zoom', label: 'Zoom', min: 1, max: 2, step: 0.01, from: 1.29, digits: 2 },
  { key: 'blur', label: 'Frost', min: 0, max: 12, step: 0.5, from: 0, digits: 1 },
]
const LENS_DEFAULTS = Object.fromEntries(LENS.map((l) => [l.key, l.from])) as LensTuning
const LENS_STORE = 'liquid-glass-tuner-lens'
const VIEW_STORE = 'liquid-glass-tuner-view'
type View = 'lens' | 'card' | 'dialog'
const VIEWS: View[] = ['lens', 'card', 'dialog']
// The dialog's own tuning. Today's pane: the glass of every surface that opens over the page
// (PANE in glass-dialog.tsx, CARD in glass-popup.tsx): a heavier frost and a bend close to the edge.
const DIALOG_DEFAULTS: Tuning = {
  ...DEFAULTS,
  light: { tint: '#ffffff', tintAlpha: 0.6, border: '#000000', borderAlpha: 0.08, shine: 0 },
  dark: { tint: '#000000', tintAlpha: 0.6, border: '#ffffff', borderAlpha: 0.79, shine: 0 },
  borderWidth: 0.3,
  frostedRadius: 20.5,
  frostedOverlay: 0.89,
  frostEdge: 1.15,
  bendDepth: 0.7,
  bendCurve: 12,
}
const DIALOG_PRESETS: typeof PRESETS = [
  { id: 'today', label: { en: 'Today', tr: 'Bugünkü' }, tuning: DIALOG_DEFAULTS },
  { id: 'control', label: { en: 'Card', tr: 'Kart' }, tuning: DEFAULTS },
  { id: 'previous', label: { en: 'Card before 2.2.1', tr: '2.2.1 öncesi kart' }, tuning: PREVIOUS },
]
const DIALOG_STORE = 'liquid-glass-tuner-dialog-3'
const DIM = 0.3

type L = { en: string; tr: string }
type Control = { key: Num; label: string; min: number; max: number; step: number; digits?: number; hint?: string | ((t: Tuning) => string) }
type Section = { title: L; note?: L; controls: Control[] }

// The labels follow the reference panel's English names; notes say what each group does.
const SECTIONS: Section[] = [
  {
    title: { en: 'Frost', tr: 'Buzlu cam' },
    note: {
      en: 'Radius is the reference’s: the blur is half of it. Clear blur only shows where the frost does not cover (overlay below 1, or radius 0).',
      tr: 'Yarıçap referanstaki gibi: bulanıklık bunun yarısı. Berrak bulanıklık yalnız buzun örtmediği yerde görünür (örtü 1’in altında ya da yarıçap 0).',
    },
    controls: [
      { key: 'frostedRadius', label: 'Frosted radius', min: 0, max: 40, step: 0.5, digits: 1, hint: (t) => `blur ${(t.frostedRadius / 2).toFixed(1)} px` },
      { key: 'frostedOverlay', label: 'Frosted overlay', min: 0, max: 1, step: 0.01 },
      { key: 'frostEdge', label: 'Rim frost', min: 0.1, max: 3, step: 0.05, hint: '×' },
      { key: 'saturation', label: 'Saturation', min: 0, max: 2.5, step: 0.05 },
      { key: 'clearBlur', label: 'Clear blur · middle', min: 0, max: 6, step: 0.05, hint: 'mip' },
      { key: 'clearBlurEdge', label: 'Clear blur · rim', min: 0, max: 6, step: 0.05, hint: 'mip' },
    ],
  },
  {
    title: { en: 'Refraction', tr: 'Kırılma' },
    note: {
      en: 'Radial (the card\'s own): the rim pulls what is behind towards the centre, strength × 6.5% of the window, depth × half the card; curve is how fast it fades. Edge (a button\'s): along the rim, through a band 0.15 of the height × depth. Bezel (Glisse\'s): straight in from the rim; depth is the bevel\'s width as a share of half the card\'s shorter side (0–1), strength Glisse\'s bend (half of it × the bevel is the pull at the very edge), and dispersion and zoom are Glisse\'s. Curve and magnify do nothing there.',
      tr: 'Radial (kartın kendi bükümü): kenar arkada kalanı merkeze doğru çeker; güç × pencerenin %6.5\'i, derinlik × kartın yarısı; eğri ne kadar çabuk söndüğü. Edge (butonun bükümü): kenar boyunca, yüksekliğin 0.15\'i × derinlik kadar bir bantta. Bezel (Glisse\'inki): kenardan dümdüz içeri; derinlik, pahın genişliğinin kartın kısa kenarının yarısına oranı (0–1), güç Glisse\'in bend değeri (yarısı × pah genişliği, en kenardaki çekiştir), renk ayrışması ve zoom da Glisse\'inkidir. Eğri ve büyütme orada etkisizdir.',
    },
    controls: [
      { key: 'refract', label: 'Refract strength', min: 0, max: 3, step: 0.05, hint: '×' },
      { key: 'bendDepth', label: 'Bend depth', min: 0.05, max: 3, step: 0.01, hint: '×' },
      { key: 'bendCurve', label: 'Bend curve', min: 0.3, max: 12, step: 0.05, hint: 'exp' },
      { key: 'dispersion', label: 'Dispersion', min: 0, max: 3, step: 0.01 },
      { key: 'magnify', label: 'Magnify', min: 0, max: 1, step: 0.01 },
      { key: 'zoom', label: 'Zoom', min: 1, max: 2, step: 0.01, hint: 'bezel' },
    ],
  },
  {
    title: { en: 'Light', tr: 'Işık' },
    note: {
      en: 'Rim width is the thickness of the light along the edge; bevel widens the whole shaded rim.',
      tr: 'Kenar kalınlığı, kenar boyunca uzanan ışığın kalınlığı; eğim tüm gölgeli kenarı genişletir.',
    },
    controls: [
      { key: 'lighting', label: 'Glass light', min: 0, max: 2, step: 0.05 },
      { key: 'rim', label: 'Rim light', min: 0, max: 3, step: 0.05, hint: '×' },
      { key: 'rimWidth', label: 'Rim width', min: 0.25, max: 4, step: 0.05, hint: '×' },
      { key: 'bevel', label: 'Bevel', min: 0.25, max: 3, step: 0.05, hint: '×' },
      { key: 'fresnel', label: 'Fresnel', min: 0, max: 5, step: 0.05, hint: '×' },
      { key: 'inner', label: 'Inner shade', min: 0, max: 3, step: 0.05, hint: '×' },
      { key: 'reflection', label: 'Top reflection', min: 0, max: 3, step: 0.05, hint: '×' },
      { key: 'caustic', label: 'Caustic', min: 0, max: 3, step: 0.05, hint: '×' },
    ],
  },
  {
    title: { en: 'Shadow', tr: 'Gölge' },
    controls: [
      { key: 'shadow', label: 'Shadow', min: 0, max: 3, step: 0.05, hint: '×' },
      { key: 'shadowSoftness', label: 'Softness', min: 0.2, max: 3, step: 0.05, hint: '×' },
      { key: 'shadowOffset', label: 'Offset', min: 0, max: 3, step: 0.05, hint: '×' },
    ],
  },
]

const COPY = {
  en: {
    title: 'GlassCard tuner',
    note: 'Development only. Colours are kept per theme: switch the mode to tune the other one. Everything else is shared. When it looks right, copy the values and send them: they become the card’s defaults.',
    mode: 'Mode',
    view: 'View',
    lens: 'Lens',
    card: 'Card',
    dialog: 'Dialog',
    dialogStage: 'Dialog · over a page of text',
    dialogNote: 'The real GlassDialog, kept inside the frame (`inline`), with a tuning of its own: the pane\'s glass is the card\'s under a heavier frost. Close it with its buttons or Escape and open it again with the button under it.',
    dim: 'Dim',
    open: 'Open the dialog',
    dialogTitle: 'Publish this article?',
    dialogText: 'It goes out to 1,240 subscribers at once. You can still edit it afterwards, but the email cannot be taken back.',
    cancel: 'Not yet',
    confirm: 'Publish',
    kicker: 'Field notes · 12 min read',
    headline: 'What a pane of glass does to the page behind it',
    paragraphs: [
      'A dialog asks the page to wait. The page does not go away: it dims, it stops answering, and it stays where it was, so that when the dialog is gone you are exactly where you left off. What you see through the pane is the measure of how well that works.',
      'Too clear, and the words behind compete with the words on top. Every line of the article shows through the question you are being asked, and neither can be read. Too frosted, and the pane is a grey box that could be anywhere: nothing ties it to the page it interrupted.',
      'Between the two there is a narrow range where the text behind is still text, soft enough to sit back, sharp enough to tell you what it is. The tint decides how much of it survives, the frost how soft it is, and the bend at the rim whether the edge of the pane reads as glass or as a line.',
      'Colour behaves differently from type. A heading in the brand colour, a highlighted phrase, a red warning: each comes through a tinted pane as a stain of its own hue, larger than the thing that made it. More saturation makes that livelier, and harder to ignore.',
      'So the numbers are tuned against a real page, not a flat one. Open the dialog over the densest paragraph you have, in both themes, and read the question on it out loud. If you stumble, the glass is too clear.',
    ],
    highlight: 'the text behind is still text',
    lensTitle: 'As a lens',
    lensNote: 'Glisse\'s lens: the same six settings, with its ranges and starting values, drawn by the kit\'s engine with Glisse\'s own bend. Drag the lens, or move it with the arrow keys; held, it grows and magnifies a little more.',
    lensLabel: 'Lens. Move it with the arrow keys.',
    shine: 'Rim shine (bezel)',
    preset: 'Preset',
    presetNote: 'Sets every slider below; colours for both themes.',
    before: 'Before · today\'s card',
    after: 'After · the tuning',
    bend: 'Bend',
    colour: 'Colour',
    reset: 'Reset all',
    resetOne: 'Back to default',
    copy: 'Copy values',
    copied: 'Copied',
    cursor: 'Rim light follows the cursor',
  },
  tr: {
    title: 'GlassCard ayarları',
    note: 'Yalnız geliştirmede. Renkler her tema için ayrı tutulur: diğerini ayarlamak için modu değiştir. Geri kalan her şey iki temada ortak. Doğru görününce değerleri kopyalayıp gönder: kartın varsayılanları olacaklar.',
    mode: 'Mod',
    view: 'Görünüm',
    lens: 'Mercek',
    card: 'Kart',
    dialog: 'Dialog',
    dialogStage: 'Dialog · yazılı bir sayfanın üstünde',
    dialogNote: 'Gerçek GlassDialog; çerçevenin içinde tutuluyor (`inline`) ve kendi ayarı var: panonun camı, kartınkinin daha buzlu halidir. Butonlarıyla ya da Escape ile kapat, altındaki butonla yeniden aç.',
    dim: 'Dim',
    open: 'Dialog\'u aç',
    dialogTitle: 'Bu yazı yayınlansın mı?',
    dialogText: 'Aynı anda 1.240 aboneye gider. Sonradan düzenleyebilirsin, ama e-posta geri alınamaz.',
    cancel: 'Henüz değil',
    confirm: 'Yayınla',
    kicker: 'Saha notları · 12 dk okuma',
    headline: 'Bir cam pano, arkasındaki sayfaya ne yapar',
    paragraphs: [
      'Dialog sayfadan beklemesini ister. Sayfa ortadan kalkmaz: kararır, yanıt vermeyi bırakır ve olduğu yerde kalır; böylece dialog gittiğinde tam bıraktığın yerdesindir. Panonun arkasında ne gördüğün, bunun ne kadar iyi işlediğinin ölçüsüdür.',
      'Fazla berraksa arkadaki sözcükler üsttekilerle yarışır. Yazının her satırı sana sorulan sorunun içinden görünür ve ikisi de okunmaz. Fazla buzluysa pano herhangi bir yerde durabilecek gri bir kutudur: onu böldüğü sayfaya bağlayan hiçbir şey kalmaz.',
      'İkisinin arasında dar bir aralık vardır; orada arkadaki yazı hâlâ yazıdır: geride durabilecek kadar yumuşak, ne olduğunu söyleyebilecek kadar net. Ton ne kadarının kalacağına, buz ne kadar yumuşak olacağına, kenardaki büküm de panonun kenarının cam gibi mi yoksa bir çizgi gibi mi okunacağına karar verir.',
      'Renk, yazıdan farklı davranır. Marka renginde bir başlık, vurgulanmış bir ifade, kırmızı bir uyarı: her biri tonlu bir panodan kendi renginde, kendisinden büyük bir leke olarak geçer. Doygunluk arttıkça bu canlanır ve görmezden gelmesi zorlaşır.',
      'Bu yüzden sayılar düz bir zeminde değil, gerçek bir sayfanın üstünde ayarlanır. Dialog\'u en yoğun paragrafının üstünde, iki temada da aç ve üstündeki soruyu yüksek sesle oku. Takılıyorsan cam fazla berraktır.',
    ],
    highlight: 'arkadaki yazı hâlâ yazıdır',
    lensTitle: 'As a lens',
    lensNote: 'Glisse\'in merceği: aynı altı ayar, onun aralıkları ve başlangıç değerleriyle; kitin kendi motoru Glisse\'in büküm formülüyle çiziyor. Merceği sürükle ya da ok tuşlarıyla oynat; tutulunca biraz büyür ve biraz daha büyütür.',
    lensLabel: 'Mercek. Ok tuşlarıyla oynat.',
    shine: 'Rim shine (bezel)',
    preset: 'Ön ayar',
    presetNote: 'Aşağıdaki bütün ayarları kurar; renkleri iki tema için de.',
    before: 'Önce · bugünkü kart',
    after: 'Sonra · ayarların',
    bend: 'Büküm',
    colour: 'Renk',
    reset: 'Hepsini sıfırla',
    resetOne: 'Varsayılana dön',
    copy: 'Değerleri kopyala',
    copied: 'Kopyalandı',
    cursor: 'Kenar ışığı imleci izlesin',
  },
} as const

const label = 'text-[11px] font-medium tracking-[0.08em] text-muted-foreground uppercase'
const number = 'font-mono text-[13px] text-foreground tabular-nums'
const range = 'h-5 w-full cursor-pointer accent-[var(--brand)]'

/** A small "back to default" button, shown only once the value has moved. */
function ResetOne({ show, title, onClick }: { show: boolean; title: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-label={title}
      className={`press flex size-5 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground ${show ? '' : 'pointer-events-none opacity-0'}`}
      tabIndex={show ? 0 : -1}
    >
      <HugeiconsIcon icon={RotateCcwIcon} className="size-3" />
    </button>
  )
}

function Slider(props: { label: string; value: number; def: number; min: number; max: number; step: number; digits?: number; hint?: string; resetTitle: string; onChange: (v: number) => void }) {
  const { digits = 2 } = props
  return (
    <div className="flex flex-col gap-1.5">
      <span className="flex items-center justify-between gap-3">
        {/* lang="en": the labels are the reference panel's English names; a Turkish page would capitalise their i as İ. */}
        <span lang="en" className={label}>
          {props.label}
          {props.hint && <span className="ml-1.5 tracking-normal normal-case opacity-70">{props.hint}</span>}
        </span>
        <span className="flex items-center gap-1">
          <ResetOne show={props.value !== props.def} title={`${props.resetTitle}: ${props.def}`} onClick={() => props.onChange(props.def)} />
          <NumberPop value={props.value} locales="en-US" format={{ minimumFractionDigits: digits, maximumFractionDigits: digits }} className={number} />
        </span>
      </span>
      <input
        type="range"
        min={props.min}
        max={props.max}
        step={props.step}
        value={props.value}
        onChange={(e) => props.onChange(Number(e.target.value))}
        aria-label={props.label}
        className={range}
      />
    </div>
  )
}

function ColorAlpha(props: { label: string; color: string; alpha: number; def: { color: string; alpha: number }; resetTitle: string; onColor: (c: string) => void; onAlpha: (a: number) => void }) {
  const changed = props.alpha !== props.def.alpha || props.color.toLowerCase() !== props.def.color
  return (
    <div className="flex flex-col gap-1.5">
      <span className="flex items-center justify-between gap-3">
        <span lang="en" className={label}>
          {props.label}
        </span>
        <span className="flex items-center gap-1">
          <ResetOne
            show={changed}
            title={`${props.resetTitle}: ${props.def.color} ${props.def.alpha}`}
            onClick={() => {
              props.onColor(props.def.color)
              props.onAlpha(props.def.alpha)
            }}
          />
          <NumberPop value={props.alpha} locales="en-US" format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }} className={number} />
        </span>
      </span>
      <span className="flex items-center gap-3">
        <input
          type="color"
          value={props.color}
          onChange={(e) => props.onColor(e.target.value)}
          aria-label={`${props.label}: colour`}
          className="size-8 shrink-0 cursor-pointer rounded-lg border border-border bg-transparent p-0.5"
        />
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={props.alpha}
          onChange={(e) => props.onAlpha(Number(e.target.value))}
          aria-label={`${props.label}: alpha`}
          className={range}
        />
      </span>
    </div>
  )
}

function Group({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 border-t border-border pt-5">
      <div className="flex flex-col gap-1">
        <h2 className="text-[13px] font-semibold text-foreground">{title}</h2>
        {note && <p className="text-[12px] leading-snug text-muted-foreground">{note}</p>}
      </div>
      {children}
    </section>
  )
}

// The card demo's backdrop: two rows of colour sliding behind the cards.
const colours = ['#0a84ff', '#ff6b3d', '#30d158', '#ff375f', '#ffd60a', '#bf5af2']

function Row({ shift, seconds, reverse = false }: { shift: number; seconds: number; reverse?: boolean }) {
  const pills = [...colours, ...colours].map((_, i) => colours[(i + shift) % colours.length])
  return (
    <div
      data-glass-marquee
      className="flex w-max"
      style={{ '--glass-marquee-duration': `${seconds}s`, animationDirection: reverse ? 'reverse' : undefined } as CSSProperties}
    >
      {[0, 1].map((half) => (
        <div key={half} className="flex gap-3 pr-3">
          {pills.map((colour, i) => (
            <span key={i} className="h-12 w-24 shrink-0 rounded-full" style={{ background: colour }} />
          ))}
        </div>
      ))}
    </div>
  )
}

/** A tuning as the optics a GlassCard (or a dialog's pane) takes. */
const opticsOf = (tone: Tone, tuning: Tuning): GlassOptics => ({
    tintColor: tone.tint,
    borderColor: tone.border,
    borderAlpha: tone.borderAlpha,
    borderWidth: tuning.borderWidth,
    frostMix: tuning.frostedOverlay,
    frostEdge: tuning.frostEdge,
    saturation: tuning.saturation,
    clearBlur: tuning.clearBlur,
    clearBlurEdge: tuning.clearBlurEdge,
    bendMode: tuning.bendMode,
    zoom: tuning.zoom,
    rimShine: tone.shine,
    refraction: tuning.refract,
    bendDepth: tuning.bendDepth,
    bendCurve: tuning.bendCurve,
    dispersion: tuning.dispersion,
    magnify: tuning.magnify,
    light: tuning.lighting,
    rim: tuning.rim,
    rimWidth: tuning.rimWidth,
    bevel: tuning.bevel,
    fresnel: tuning.fresnel,
    inner: tuning.inner,
    reflection: tuning.reflection,
    caustic: tuning.caustic,
    cursorLight: tuning.cursorLight,
    shadow: tuning.shadow,
    shadowSoftness: tuning.shadowSoftness,
    shadowOffset: tuning.shadowOffset,
  })

function Stage({ tone, tuning }: { tone: Tone; tuning: Tuning }) {
  const [today, setToday] = useState<Date | null>(null)
  useEffect(() => setToday(new Date()), [])
  const optics = opticsOf(tone, tuning)
  const glass = { live: true, tint: tone.tintAlpha, blur: tuning.frostedRadius / 2, optics }
  return (
    <div className="relative flex min-h-[272px] flex-wrap items-center justify-center gap-5 overflow-hidden rounded-[28px] bg-stage py-12">
      <div aria-hidden className="absolute inset-0 flex flex-col justify-center gap-3 [mask-image:linear-gradient(to_right,transparent,#000_12%,#000_88%,transparent)]">
        <Row shift={0} seconds={40} />
        <Row shift={3} seconds={48} reverse />
      </div>
      <GlassCard {...glass} className="flex size-44 flex-col justify-between p-4">
        <div>
          <p className="flex items-center gap-1 text-[13px] font-semibold">
            Istanbul
            <HugeiconsIcon icon={NavigationIcon} className="size-2.5 fill-current" />
          </p>
          <p className="mt-0.5 text-[44px] leading-none font-light tracking-[-0.04em]">16°</p>
        </div>
        <div className="text-[12px] leading-snug font-semibold">
          <HugeiconsIcon icon={CloudIcon} className="mb-1 size-4 fill-current" />
          <p>Cloudy</p>
          <p className="opacity-60">H:19° L:15°</p>
        </div>
      </GlassCard>
      <GlassCard {...glass} className="flex h-44 w-64 flex-col justify-between p-5">
        <div className="flex items-baseline justify-between">
          <p className="text-[14px] font-semibold">{today ? today.toLocaleDateString(undefined, { weekday: 'long' }) : 'Today'}</p>
          <p className="text-[34px] leading-none font-semibold tracking-[-0.05em] tabular-nums">{today?.getDate()}</p>
        </div>
        <ul className="flex flex-col gap-2">
          {[
            { title: 'Design review', note: '10:00 · Studio', colour: '#0a84ff' },
            { title: 'Team standup', note: '14:30 · Room 4', colour: '#ff6b3d' },
          ].map((e) => (
            <li key={e.title} className="flex items-stretch gap-2.5">
              <span className="w-1 shrink-0 rounded-full" style={{ background: e.colour }} />
              <span>
                <span className="block text-[13px] leading-tight font-semibold">{e.title}</span>
                <span className="block text-[11px] font-medium opacity-60">{e.note}</span>
              </span>
            </li>
          ))}
        </ul>
      </GlassCard>
    </div>
  )
}

/** How far the lens is lifted, from 0 at rest to 1 held, eased frame by frame (Glisse's own easing). */
function useLift(held: boolean) {
  const [lift, setLift] = useState(0)
  const now = useRef(0)
  useEffect(() => {
    const to = held ? 1 : 0
    let frame = requestAnimationFrame(function step() {
      now.current = Math.abs(to - now.current) < 0.01 ? to : now.current + (to - now.current) * 0.18
      setLift(now.current)
      if (now.current !== to) frame = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(frame)
  }, [held])
  return lift
}

/**
 * Glisse's lens on the kit's engine: a round clear glass whose bevel bends all the way towards its
 * middle. Its tint is white at 0.03, it does not saturate, and its rim shines at 0.8 (1 while
 * held). Held, it is 6% larger and magnifies 0.16 more, as Glisse's does.
 */
function Lens({ lens, label }: { lens: LensTuning; label: string }) {
  const [held, setHeld] = useState(false)
  const [at, setAt] = useState({ x: 0, y: 0 })
  const grab = useRef({ x: 0, y: 0 })
  const lift = useLift(held)
  const size = lens.size * (1 + 0.06 * lift)
  const zoom = lens.zoom + 0.16 * lift
  const optics = useMemo<GlassOptics>(
    () => ({
      bendMode: 'bezel',
      bendDepth: lens.depth,
      refraction: lens.bend,
      dispersion: lens.dispersion,
      zoom,
      rimShine: held ? 1 : 0.8,
      saturation: 1,
      tintColor: '#ffffff',
      // Glisse's 0.5px edge line, under the light.
      borderColor: '#000000',
      borderAlpha: 0.08,
      borderWidth: 0.5,
      light: 0,
      mirror: 0,
      cursorLight: false,
      shadow: 0,
    }),
    [lens.depth, lens.bend, lens.dispersion, zoom, held],
  )
  /** No further than the edge of the picture: past it, there is nothing of it left to bend. */
  const kept = (el: HTMLElement, to: { x: number; y: number }, now: { x: number; y: number }) => {
    const stage = el.offsetParent
    if (!stage) return to
    const [box, room] = [el.getBoundingClientRect(), stage.getBoundingClientRect()]
    const spare = 2 + 0.04 * el.offsetWidth
    const within = (by: number, least: number, most: number) => Math.min(Math.max(by, Math.min(least, most)), Math.max(least, most))
    return {
      x: now.x + within(to.x - now.x, room.left + spare - box.left, room.right - spare - box.right),
      y: now.y + within(to.y - now.y, room.top + spare - box.top, room.bottom - spare - box.bottom),
    }
  }
  return (
    <div
      data-glass-host=""
      role="img"
      tabIndex={0}
      aria-label={label}
      className="absolute top-1/2 left-1/2 touch-none rounded-full outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
      style={{ width: size, height: size, marginLeft: -size / 2, marginTop: -size / 2, translate: `${at.x}px ${at.y}px`, cursor: held ? 'grabbing' : 'grab' }}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId)
        grab.current = { x: event.clientX - at.x, y: event.clientY - at.y }
        setHeld(true)
      }}
      onPointerMove={(event) => {
        if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
        const to = { x: event.clientX - grab.current.x, y: event.clientY - grab.current.y }
        const el = event.currentTarget
        setAt((now) => kept(el, to, now))
      }}
      onPointerUp={() => setHeld(false)}
      onPointerCancel={() => setHeld(false)}
      onKeyDown={(event) => {
        const step = event.shiftKey ? 40 : 10
        const move = ({ ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] } as Record<string, number[]>)[event.key]
        if (!move) return
        event.preventDefault()
        const el = event.currentTarget
        setAt((now) => kept(el, { x: now.x + move[0], y: now.y + move[1] }, now))
      }}
    >
      {/* `live`: the lens moves over the picture, so what is behind it is read again every frame. */}
      <GlassLayer material="clear" tint={0.03} blur={lens.blur} live swell={false} optics={optics} />
    </div>
  )
}

// The picture under the lens: plain DOM the snapshot can read, with edges, colour and type to bend.
const hills = [
  { colour: '#1f7a4d', left: '-12%', width: '62%', bottom: '-46%' },
  { colour: '#2f9e5b', left: '30%', width: '70%', bottom: '-52%' },
  { colour: '#7ccf6a', left: '64%', width: '58%', bottom: '-58%' },
]
const clouds = [
  { left: '8%', top: '16%', width: 120 },
  { left: '58%', top: '10%', width: 168 },
  { left: '74%', top: '34%', width: 96 },
]

function LensStage({ lens, label }: { lens: LensTuning; label: string }) {
  return (
    <div className="relative h-[420px] overflow-clip rounded-[28px] bg-[#1d6fd8] text-white select-none">
      <div aria-hidden className="absolute inset-0">
        <div className="absolute inset-x-0 top-0 h-1/2 bg-[#0b3f9c]" />
        <div className="absolute inset-x-0 top-1/4 h-1/4 bg-[#1557bf]" />
        <div className="absolute top-[12%] left-[38%] size-24 rounded-full bg-[#ffd60a]" />
        {clouds.map((c) => (
          <span key={c.left} className="absolute h-9 rounded-full bg-white/90" style={{ left: c.left, top: c.top, width: c.width }} />
        ))}
        {hills.map((h) => (
          <span key={h.left} className="absolute aspect-square rounded-full" style={{ background: h.colour, left: h.left, width: h.width, bottom: h.bottom }} />
        ))}
        {/* Fine lines: a straight line shows a bend at once. */}
        {Array.from({ length: 13 }, (_, i) => (
          <span key={i} className="absolute inset-y-0 w-px bg-white/25" style={{ left: `${(i + 1) * 7.14}%` }} />
        ))}
        {Array.from({ length: 7 }, (_, i) => (
          <span key={i} className="absolute inset-x-0 h-px bg-white/25" style={{ top: `${(i + 1) * 12.5}%` }} />
        ))}
        <p className="absolute top-[44%] left-[7%] text-[64px] leading-none font-semibold tracking-[-0.04em]">Liquid Glass</p>
        <p className="absolute top-[62%] left-[7%] max-w-[52ch] text-[15px] leading-snug font-medium text-white/85">
          Light bends at the rim of the glass, most at the very edge, and each colour a little further than the last.
        </p>
      </div>
      <Lens lens={lens} label={label} />
    </div>
  )
}

type Words = { [K in 'open' | 'dialogTitle' | 'dialogText' | 'cancel' | 'confirm' | 'kicker' | 'headline' | 'highlight']: string } & { paragraphs: readonly string[] }

/**
 * The dialog over a page of text: an article in the site's own colours, so it follows the theme,
 * with a heading, a phrase in the brand colour and a marked one, to see what type and colour do
 * behind the pane. The dialog is the kit's own, kept inside the frame and open from the start.
 */
function DialogStage({ tone, tuning, dim, words }: { tone: Tone; tuning: Tuning; dim: number; words: Words }) {
  const optics = useMemo(() => opticsOf(tone, tuning), [tone, tuning])
  // The marked phrase, cut out of its paragraph.
  const mark = (text: string) => {
    const at = text.indexOf(words.highlight)
    if (at < 0) return text
    return (
      <>
        {text.slice(0, at)}
        <span className="bg-[#ffd60a] text-neutral-900">{words.highlight}</span>
        {text.slice(at + words.highlight.length)}
      </>
    )
  }
  return (
    <div className="relative isolate flex h-[560px] items-end justify-center overflow-clip rounded-[28px] border border-border bg-background pb-6">
      <article aria-hidden className="absolute inset-0 -z-10 flex flex-col gap-3.5 overflow-hidden px-7 py-7 text-foreground select-none sm:px-10">
        <p className="font-mono text-[11px] tracking-[0.08em] text-muted-foreground uppercase">{words.kicker}</p>
        <h2 className="max-w-[22ch] font-display text-[30px] leading-[1.08] tracking-[-0.02em]">{words.headline}</h2>
        {words.paragraphs.map((text, i) => (
          <p key={i} className={`max-w-[68ch] text-[15px] leading-[1.6] ${i === 3 ? 'font-medium text-[var(--brand)]' : ''}`}>
            {mark(text)}
          </p>
        ))}
      </article>
      {/* `trap-focus`: the sliders beside the frame stay usable while it is open; only its own buttons and Escape close it. */}
      <GlassDialog defaultOpen modal="trap-focus" closeOnOutsidePress={false}>
        <GlassDialogTrigger size="lg">{words.open}</GlassDialogTrigger>
        <GlassDialogContent inline initialFocus="none" dim={dim} tint={tone.tintAlpha} blur={tuning.frostedRadius / 2} optics={optics}>
          <GlassDialogTitle>{words.dialogTitle}</GlassDialogTitle>
          <GlassDialogDescription>{words.dialogText}</GlassDialogDescription>
          <GlassDialogFooter>
            <GlassDialogClose>{words.cancel}</GlassDialogClose>
            <GlassDialogClose variant="solid">{words.confirm}</GlassDialogClose>
          </GlassDialogFooter>
        </GlassDialogContent>
      </GlassDialog>
    </div>
  )
}

export function GlassTuner({ locale }: { locale: Locale }) {
  const t = COPY[locale]
  const [theme] = useTheme()
  const [cardTuning, setCardTuning] = useState<Tuning>(DEFAULTS)
  const [dialogTuning, setDialogTuning] = useState<Tuning>(DIALOG_DEFAULTS)
  const [dim, setDim] = useState(DIM)
  const [lens, setLens] = useState<LensTuning>(LENS_DEFAULTS)
  const [view, setView] = useState<View>('lens')
  const [copied, setCopied] = useState(false)
  const loaded = useRef(false)

  // Kept across reloads while tuning (this browser only).
  useEffect(() => {
    try {
      const merged = (saved: Partial<Tuning> | null) => (d: Tuning) => (saved ? { ...d, ...saved, light: { ...d.light, ...saved.light }, dark: { ...d.dark, ...saved.dark } } : d)
      setCardTuning(merged(JSON.parse(localStorage.getItem(STORE) ?? 'null') as Partial<Tuning> | null))
      const savedDialog = JSON.parse(localStorage.getItem(DIALOG_STORE) ?? 'null') as (Partial<Tuning> & { dim?: number }) | null
      setDialogTuning(merged(savedDialog))
      if (typeof savedDialog?.dim === 'number') setDim(savedDialog.dim)
      const savedLens = JSON.parse(localStorage.getItem(LENS_STORE) ?? 'null') as Partial<LensTuning> | null
      if (savedLens) setLens((d) => ({ ...d, ...savedLens }))
      const savedView = localStorage.getItem(VIEW_STORE) as View | null
      if (savedView && VIEWS.includes(savedView)) setView(savedView)
    } catch {}
    loaded.current = true
  }, [])
  useEffect(() => {
    if (!loaded.current) return
    try {
      localStorage.setItem(STORE, JSON.stringify(cardTuning))
      localStorage.setItem(DIALOG_STORE, JSON.stringify({ ...dialogTuning, dim }))
      localStorage.setItem(LENS_STORE, JSON.stringify(lens))
      localStorage.setItem(VIEW_STORE, view)
    } catch {}
  }, [cardTuning, dialogTuning, dim, lens, view])

  // The sliders work on the glass of the view that is shown: the card's, or the dialog's own.
  const tuning = view === 'dialog' ? dialogTuning : cardTuning
  const setTuning = view === 'dialog' ? setDialogTuning : setCardTuning
  /** What the view's glass is today: the values the sliders go back to. */
  const base = view === 'dialog' ? DIALOG_DEFAULTS : DEFAULTS
  const presets = view === 'dialog' ? DIALOG_PRESETS : PRESETS
  const tone = tuning[theme]
  const setTone = (patch: Partial<Tone>) => setTuning((s) => ({ ...s, [theme]: { ...s[theme], ...patch } }))
  const set = (patch: Partial<Tuning>) => setTuning((s) => ({ ...s, ...patch }))

  // The lens, as the optics a GlassLayer takes (tint 0.03, `blur` in px).
  const lensJson = JSON.stringify({ ...lens, optics: { bendMode: 'bezel', bendDepth: lens.depth, refraction: lens.bend, dispersion: lens.dispersion, zoom: lens.zoom, rimShine: 0.8, saturation: 1 } }, null, 2)
  const json = view === 'lens' ? lensJson : JSON.stringify({ ...tuning, blur: tuning.frostedRadius / 2, ...(view === 'dialog' ? { dim } : null) }, null, 2)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(json)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    } catch {}
  }

  const slider = (c: Control) => (
    <Slider
      key={c.key}
      label={c.label}
      hint={typeof c.hint === 'function' ? c.hint(tuning) : c.hint}
      value={tuning[c.key]}
      def={base[c.key]}
      min={c.min}
      max={c.max}
      step={c.step}
      digits={c.digits}
      resetTitle={t.resetOne}
      onChange={(v) => set({ [c.key]: v } as Partial<Tuning>)}
    />
  )

  return (
    <div className={`${column} px-4 py-10 sm:px-6 lg:py-14`}>
      <h1 className="text-[28px] font-semibold tracking-[-0.03em] text-foreground">{t.title}</h1>
      <p className="mt-2 max-w-[70ch] text-[14px] leading-relaxed text-muted-foreground">{t.note}</p>
      <div className="mt-8 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        {view === 'lens' ? (
          <div className="flex flex-col gap-2 lg:sticky lg:top-24">
            <p lang="en" className={label}>
              {t.lensTitle}
            </p>
            <LensStage lens={lens} label={t.lensLabel} />
          </div>
        ) : view === 'dialog' ? (
          <div className="flex flex-col gap-2 lg:sticky lg:top-24">
            <p className={label}>{t.dialogStage}</p>
            <DialogStage tone={tone} tuning={tuning} dim={dim} words={t} />
          </div>
        ) : (
          <div className="flex flex-col gap-2 lg:sticky lg:top-24">
            <p className={label}>{t.before}</p>
            <Stage tone={DEFAULTS[theme]} tuning={DEFAULTS} />
            <p className={`${label} mt-3`}>{t.after}</p>
            <Stage tone={tone} tuning={tuning} />
          </div>
        )}
        <div className="flex flex-col gap-5 rounded-[20px] border border-border bg-surface p-5">
          <div className="flex items-center justify-between gap-3">
            <span className={label}>{t.view}</span>
            <div role="group" aria-label={t.view} className="flex rounded-full border border-border p-0.5 text-[12px]">
              {VIEWS.map((v) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={view === v}
                  onClick={() => setView(v)}
                  className={`press h-7 cursor-pointer rounded-full px-3 ${view === v ? 'bg-muted text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
                >
                  {t[v]}
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className={label}>{t.mode}</span>
            <div role="group" aria-label={t.mode} className="flex rounded-full border border-border p-0.5 text-[12px]">
              {(['light', 'dark'] as Theme[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={theme === m}
                  onClick={() => setTheme(m)}
                  className={`press h-7 cursor-pointer rounded-full px-3 capitalize ${theme === m ? 'bg-muted text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                if (view === 'lens') return setLens(LENS_DEFAULTS)
                setTuning(base)
                if (view === 'dialog') setDim(DIM)
              }}
              className="press flex h-9 cursor-pointer items-center gap-2 rounded-full border border-border px-4 text-[13px] text-foreground hover:bg-muted"
            >
              <HugeiconsIcon icon={RotateCcwIcon} className="size-3.5" />
              {t.reset}
            </button>
            <button
              type="button"
              onClick={copy}
              className="press flex h-9 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full bg-foreground px-4 text-[13px] font-medium text-background hover:opacity-90"
            >
              {copied ? <HugeiconsIcon icon={CheckIcon} className="size-3.5" /> : <HugeiconsIcon icon={CopyIcon} className="size-3.5" />}
              {copied ? t.copied : t.copy}
            </button>
          </div>

          {view === 'lens' && (
            <Group title={t.lensTitle} note={t.lensNote}>
              {LENS.map((l) => (
                <Slider
                  key={l.key}
                  label={l.label}
                  value={lens[l.key]}
                  def={l.from}
                  min={l.min}
                  max={l.max}
                  step={l.step}
                  digits={l.digits}
                  resetTitle={t.resetOne}
                  onChange={(v) => setLens((s) => ({ ...s, [l.key]: v }))}
                />
              ))}
            </Group>
          )}

          {view === 'dialog' && (
            <Group title={t.dialog} note={t.dialogNote}>
              <Slider label={t.dim} value={dim} def={DIM} min={0} max={1} step={0.01} resetTitle={t.resetOne} onChange={setDim} />
            </Group>
          )}

          {view !== 'lens' && (
          <>
          <Group title={t.preset} note={t.presetNote}>
            <div role="group" aria-label={t.preset} className="flex flex-wrap gap-1.5">
              {presets.map((preset) => {
                const on = JSON.stringify(preset.tuning) === JSON.stringify(tuning)
                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setTuning(preset.tuning)}
                    className={`press h-8 cursor-pointer rounded-full border px-3.5 text-[12.5px] ${on ? 'border-foreground bg-foreground text-background' : 'border-border text-foreground hover:bg-muted'}`}
                  >
                    {preset.label[locale]}
                  </button>
                )
              })}
            </div>
          </Group>

          <Group title={t.colour}>
            <ColorAlpha
              label="Tint color (RGB + alpha)"
              color={tone.tint}
              alpha={tone.tintAlpha}
              def={{ color: base[theme].tint, alpha: base[theme].tintAlpha }}
              resetTitle={t.resetOne}
              onColor={(c) => setTone({ tint: c })}
              onAlpha={(a) => setTone({ tintAlpha: a })}
            />
            <ColorAlpha
              label="Border color (RGB + alpha)"
              color={tone.border}
              alpha={tone.borderAlpha}
              def={{ color: base[theme].border, alpha: base[theme].borderAlpha }}
              resetTitle={t.resetOne}
              onColor={(c) => setTone({ border: c })}
              onAlpha={(a) => setTone({ borderAlpha: a })}
            />
            {slider({ key: 'borderWidth', label: 'Border width', min: 0, max: 4, step: 0.1, digits: 1, hint: 'px' })}
            <Slider label={t.shine} value={tone.shine} def={base[theme].shine} min={0} max={1} step={0.01} resetTitle={t.resetOne} onChange={(v) => setTone({ shine: v })} />
          </Group>

          {SECTIONS.map((s) => (
            <Group key={s.title.en} title={s.title[locale]} note={s.note?.[locale]}>
              {s.title.en === 'Refraction' && (
                <div className="flex items-center justify-between gap-3">
                  <span lang="en" className={label}>
                    Bend mode
                  </span>
                  <div role="group" aria-label={t.bend} className="flex rounded-full border border-border p-0.5 text-[12px]">
                    {(['radial', 'edge', 'bezel'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        aria-pressed={tuning.bendMode === m}
                        onClick={() => set({ bendMode: m })}
                        className={`press h-7 cursor-pointer rounded-full px-3 capitalize ${tuning.bendMode === m ? 'bg-muted text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {s.controls.map(slider)}
              {s.title.en === 'Light' && (
                <label className="flex cursor-pointer items-center gap-2.5 text-[12.5px] text-foreground">
                  <input type="checkbox" checked={tuning.cursorLight} onChange={(e) => set({ cursorLight: e.target.checked })} className="size-4 cursor-pointer accent-[var(--brand)]" />
                  {t.cursor}
                </label>
              )}
            </Group>
          ))}
          </>
          )}

          <details className="border-t border-border pt-4">
            <summary className="cursor-pointer text-[12px] text-muted-foreground hover:text-foreground">JSON</summary>
            <pre className="mt-3 max-h-72 overflow-auto rounded-xl border border-border bg-background p-3 font-mono text-[11.5px] leading-relaxed text-muted-foreground">{json}</pre>
          </details>
        </div>
      </div>
    </div>
  )
}
