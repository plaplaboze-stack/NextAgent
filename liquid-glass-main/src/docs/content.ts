// The single source of truth for the documentation. Plain data, no React:
// the site renders it (EN + TR), and the build turns it into llms.txt, llms-full.txt,
// per-page Markdown, the shadcn registry and the agent skill reference (scripts/ai-files.ts).
// Live examples are files in ./demos — the code shown on a page IS that file.
import type { L } from '../site/i18n'

export type PropRow = { name: string; type: string; default?: string; description: L }

export type Block =
  | { type: 'p'; text: L }
  | { type: 'h'; text: L }
  | { type: 'list'; items: L[] }
  | { type: 'note'; text: L }
  | { type: 'demo'; id: string; title?: L }
  | { type: 'code'; code: string; title?: string }
  | { type: 'install'; item: string }
  | { type: 'props'; rows: PropRow[] }
  /** "Use it for / Not for": what sets this component apart from the others. */
  | { type: 'when'; use: L[]; avoid: L[] }
  /** The components as live cards. */
  | { type: 'index' }
  /** The frameworks the kit is for (`FRAMEWORKS`), each with its mark: here, or coming soon. */
  | { type: 'frameworks' }
  /** The Card's glasses to try, with their props as controls (src/site/card-playground.tsx). */
  | { type: 'playground' }

/**
 * The frameworks the kit is for: the ones UI SDK has a package for (`@ui-sdk/<id>`). The
 * components are written for the ready ones; the rest are shown as coming soon.
 */
export const FRAMEWORKS: { id: string; name: string; ready: boolean }[] = [
  { id: 'react', name: 'React', ready: true },
  { id: 'vue', name: 'Vue', ready: false },
  { id: 'svelte', name: 'Svelte', ready: false },
  { id: 'solid', name: 'Solid', ready: false },
  { id: 'angular', name: 'Angular', ready: false },
]

export type DocGroup = 'start' | 'components'

export type DocPage = {
  slug: string
  group: DocGroup
  /** What the docs call it. The site is Liquid Glass, so components drop the prefix: "Button". */
  title: L
  /** Components: the export you import (`GlassButton`). Code, llms files and Markdown use it. */
  name?: string
  description: L
  /** Components: the one verb that names what it does (Press, Merge, Travel, Flow, Drag). */
  verb?: L
  /** One line: the single thing this component does that the others don't. */
  signature?: L
  /** Shown first on the page and used as the card preview. */
  hero?: string
  /** Components with a `tempo` prop: the hero preview offers Default / Quick. */
  tempo?: boolean
  blocks: Block[]
}

export const GROUPS: { id: DocGroup; title: L }[] = [
  { id: 'start', title: { en: 'Get started', tr: 'Başlarken' } },
  { id: 'components', title: { en: 'Components', tr: 'Bileşenler' } },
]

/**
 * Components held back from the site for now, by slug. A slug here keeps its page, demos,
 * registry item and release notes in this file but takes them off the site, the registry,
 * the Markdown and the llms files; the docs menu shows its name with "Soon" beside it,
 * unless it is parked (`PARKED`): then the site does not name it at all.
 * Take the slug out to bring it back (and its rows in README.md and skills/liquid-glass/SKILL.md).
 */
const HELD = new Set<string>(['carousel'])
/** Held components set aside with no date to come back: nothing on the site says they are coming. */
const PARKED = new Set<string>(['carousel'])

// ── Registry ────────────────────────────────────────────────────────────────
// Every item installs into components/liquid-glass/. Files are copied byte-for-byte;
// nothing is generated or rewritten.

export type RegistryItem = {
  name: string
  title: string
  description: string
  /**
   * Entry files (repo paths). The build follows their relative imports and ships the
   * whole closure, each file to the same path under the user's `components/` folder
   * (src/components/liquid-glass/x.tsx → components/liquid-glass/x.tsx).
   */
  entries: string[]
  /** The docs page (slug) the item points to. Defaults to its name. */
  docs?: string
  dependencies?: string[]
  /** Tailwind v4 CSS the CLI merges into the user's stylesheet. */
  css?: Record<string, unknown>
  cssVars?: Record<string, Record<string, string>>
}

const liquid = (file: string) => `src/components/liquid-glass/${file}`

/** One item per component. The item that installs all of them is built from this list below, so it can never fall behind it. */
const ITEMS: RegistryItem[] = [
  { name: 'button', title: 'GlassButton', description: 'Press: a clear or tinted glass button that swells under the pointer. Needs @ui-sdk/core and @ui-sdk/react.', entries: [liquid('glass-button.tsx')], dependencies: ['@ui-sdk/core'] },
  {
    name: 'action-button',
    title: 'GlassActionButton',
    description: 'Merge: an async action button whose arrow droplet melts into the body when pressed, and stays; with `sweep`, its success turns the whole page behind a wave of colour (sweepPage, its wave and the page\'s gather included). Needs @ui-sdk/core and @ui-sdk/react.',
    entries: [liquid('glass-action-button.tsx')],
    dependencies: ['@ui-sdk/core'],
  },
  { name: 'tabs', title: 'GlassTabs', description: 'Travel: a segmented control whose selection travels as a lens (GlassLens included). Needs @ui-sdk/core and @ui-sdk/react.', entries: [liquid('glass-tabs.tsx'), liquid('glass-counter.tsx')], dependencies: ['@ui-sdk/core'] },
  {
    name: 'tab-bar',
    title: 'GlassTabBar',
    description: 'Navigate: a floating tab bar. The selection lifts into a lens and follows a drag; past either end the bar stretches and springs back. Needs @ui-sdk/core and @ui-sdk/react.',
    entries: [liquid('glass-tab-bar.tsx')],
    dependencies: ['@ui-sdk/core'],
  },
  { name: 'badge', title: 'GlassBadge', description: 'Flow: a glass badge with its text flowing through the lens.', entries: [liquid('glass-badge.tsx')] },
  {
    name: 'slide-to-confirm',
    title: 'GlassSlideToConfirm',
    description: 'Drag: a slide-to-confirm track whose glass thumb is dragged to the end to run one deliberate action. Needs @ui-sdk/core and @ui-sdk/react.',
    entries: [liquid('glass-slide-to-confirm.tsx')],
    dependencies: ['@ui-sdk/core'],
  },
  {
    name: 'card',
    title: 'GlassCard',
    description: 'Hold: a glass card, frosted or clear, that holds your content and adapts to what is behind it.',
    entries: [liquid('glass-card.tsx')],
  },
  {
    name: 'button-group',
    title: 'GlassButtonGroup',
    description: 'Share: related actions in one body of glass, side by side or stacked, with separators and text; a toolbar with one tab stop and arrow keys between its items. Needs @ui-sdk/core and @ui-sdk/react.',
    entries: [liquid('glass-button-group.tsx')],
    dependencies: ['@ui-sdk/core'],
  },
  // The controls below are drawn by their own renderer (controls/glass), plain WebGL2 like the engine; their behaviour is UI SDK's.
  { name: 'slider', title: 'RangeSlider', description: 'Slide: a range slider whose glass thumb opens into a wide lens while held. Needs @ui-sdk/core and @ui-sdk/react.', entries: [liquid('controls/RangeSlider.tsx')], dependencies: ['@ui-sdk/core'] },
  { name: 'switch', title: 'Switch', description: 'Flip: an on/off switch whose knob swells into a clear lens as it crosses the track. Needs @ui-sdk/core and @ui-sdk/react.', entries: [liquid('controls/Switch.tsx')], dependencies: ['@ui-sdk/core'] },
  { name: 'checkbox', title: 'Checkbox', description: 'Tick: a checkbox under a cap of clear glass. Needs @ui-sdk/core and @ui-sdk/react.', entries: [liquid('controls/Checkbox.tsx')], dependencies: ['@ui-sdk/core'] },  // Behaviour (keyboard, focus, the top layer, ARIA) comes from UI SDK; the glass is the kit's own engine.
  {
    name: 'select',
    title: 'GlassSelect',
    description: 'Stretch: a select whose list swells out of its button as one body of glass, on a neck that stretches and snaps (GlassPopup included). Needs @ui-sdk/core and @ui-sdk/react.',
    entries: [liquid('glass-select.tsx')],
    dependencies: ['@ui-sdk/core'],
  },
  {
    name: 'dropdown-menu',
    title: 'GlassDropdownMenu',
    description: 'Open: a menu of actions that swells out of its trigger, or out of a whole GlassButtonGroup, as one body of glass (GlassPopup included). Needs @ui-sdk/core and @ui-sdk/react.',
    entries: [liquid('glass-dropdown-menu.tsx')],
    dependencies: ['@ui-sdk/core'],
  },
  {
    name: 'popover',
    title: 'GlassPopover',
    description: 'Unfold: a small surface its button unfolds into, right where the button is (GlassPopup included). Needs @ui-sdk/core and @ui-sdk/react.',
    entries: [liquid('glass-popover.tsx')],
    dependencies: ['@ui-sdk/core'],
  },
  {
    name: 'menu',
    title: 'GlassMenu',
    description: 'Grow: a menu its button (or a whole GlassButtonGroup) grows into, on any side, with submenus, checkbox and radio items, groups and shortcuts (GlassPopup included). Needs @ui-sdk/core and @ui-sdk/react.',
    entries: [liquid('glass-menu.tsx')],
    dependencies: ['@ui-sdk/core'],
  },
  {
    name: 'search',
    title: 'GlassSearch',
    description: 'Find: a search field that looks in several layers at once, lets them bud off its end as droplets when it is left empty, and grows down into its results. Needs @ui-sdk/core and @ui-sdk/react.',
    entries: [liquid('glass-search.tsx')],
    dependencies: ['@ui-sdk/core'],
  },
  {
    name: 'input',
    title: 'GlassInput',
    description: 'Type: a text field of frosted glass whose clear button pinches off its end as a droplet while there is text, and melts back in as the text goes; a value that fails its check shakes it, and its message rises in under it as a pill (GlassInputError). Needs @ui-sdk/core and @ui-sdk/react.',
    entries: [liquid('glass-input.tsx')],
    dependencies: ['@ui-sdk/core'],
  },
  {
    name: 'dialog',
    title: 'GlassDialog',
    description: 'Rise: a pane of frosted glass that rises over the whole page while the page dims and waits, as a dialog or an alert dialog that asks a question (GlassCard and GlassButton included). Needs @ui-sdk/core and @ui-sdk/react.',
    entries: [liquid('glass-dialog.tsx')],
    dependencies: ['@ui-sdk/core'],
  },
  {
    name: 'accordion',
    title: 'GlassAccordion',
    description: 'Expand: a list of glass pills that each expand into a card while the others make room, with up, down and close buttons; or, as tiles, a block that parts to let one open. Needs @ui-sdk/core and @ui-sdk/react.',
    entries: [liquid('glass-accordion.tsx')],
    dependencies: ['@ui-sdk/core'],
  },
  {
    name: 'toast',
    title: 'GlassToaster',
    description: 'Arrive: toasts of frosted glass that the page leans in towards as they arrive, piled up behind the newest, opened by a press into a list with a header that shows less or clears it, and swiped away (the page\'s gather and GlassButton included). Needs @ui-sdk/core and @ui-sdk/react.',
    entries: [liquid('glass-toast.tsx')],
    dependencies: ['@ui-sdk/core'],
  },
  {
    name: 'date-reel',
    title: 'GlassDateReel',
    description: 'Spin: a date and time picker of wheels that glide on when flicked and land on an entry, each wheel a segment of UI SDK\'s Date Input, so the keyboard, typing and the form are its. Needs @ui-sdk/core and @ui-sdk/react.',
    entries: [liquid('glass-date-reel.tsx')],
    dependencies: ['@ui-sdk/core'],
  },
  {
    name: 'carousel',
    title: 'GlassCarousel',
    description: 'Browse: a row of slides (or a column, `orientation="vertical"`) with the current one in the middle and its neighbours at the sides, smaller and dimmer; dragged, flicked or stepped through with round glass buttons, over a pill of dots whose current one is a bar that fills while it rotates (GlassButton included). Needs @ui-sdk/core and @ui-sdk/react.',
    entries: [liquid('glass-carousel.tsx')],
    dependencies: ['@ui-sdk/core'],
  },
  {
    name: 'sweep',
    title: 'sweepPage',
    description: 'Turn: a page that turns behind a wave of colour that bends and blurs it as it crosses the screen, from the side you choose and in your colours, after it has drawn the page a little towards where it leaves from (the page\'s gather and the wave\'s two files included). No packages.',
    entries: [liquid('glass-sweep.ts')],
  },
]

const LIVE_ITEMS = ITEMS.filter((item) => !HELD.has(item.name))

export const REGISTRY: RegistryItem[] = [
  {
    name: 'liquid-glass',
    title: 'Liquid Glass (everything)',
    description: 'Every component of the kit and its building blocks, in `components/liquid-glass/`. Needs @ui-sdk/core and @ui-sdk/react.',
    // The index, and every file a component's own item installs: the controls and the components imported from their own file are not in the index.
    entries: [liquid('index.ts'), ...LIVE_ITEMS.flatMap((item) => item.entries)],
    dependencies: ['@ui-sdk/core'],
    docs: 'introduction',
  },
  ...LIVE_ITEMS,
]

// ── Pages ───────────────────────────────────────────────────────────────────

const t = (en: string, tr: string): L => ({ en, tr })

const h = (en: string, tr: string): Block => ({ type: 'h', text: t(en, tr) })

const EVERY_PAGE: DocPage[] = [
  {
    slug: 'introduction',
    group: 'start',
    title: t('Introduction', 'Giriş'),
    description: t(
      'Glass components for React. Copy a file, get exactly what the demo shows.',
      'React için cam bileşenleri. Dosyayı kopyala, demoda gördüğünün aynısını al.',
    ),
    blocks: [
      {
        type: 'p',
        text: t(
          'Liquid Glass UI is a set of React components drawn in WebGL2. Each does one thing the others don\'t. There is no npm package: you copy the files into your project, and they are yours.',
          'Liquid Glass UI, WebGL2 ile çizilen React bileşenleridir. Her biri, diğerlerinin yapmadığı tek bir işi yapar. npm paketi yok: dosyaları projene kopyalarsın ve artık senindir.',
        ),
      },
      { type: 'index' },
      h('How it works', 'Nasıl çalışır'),
      {
        type: 'list',
        items: [
          t('**One engine.** One WebGL2 context draws every glass surface on the page, in plain TypeScript files with no graphics library; only Slider, Switch and Checkbox keep a renderer of their own, a second context in the same plain WebGL2. Where a component needs behaviour (keyboard, focus, forms, ARIA), it comes from UI SDK.', '**Tek motor.** Sayfadaki cam yüzeyleri tek bir WebGL2 bağlamı çizer, düz TypeScript dosyalarında, grafik kütüphanesi olmadan; yalnızca Slider, Switch ve Checkbox kendi çizicisini kullanır, o da aynı düz WebGL2 ile ikinci bir bağlamdır. Bir bileşenin davranışa (klavye, odak, formlar, ARIA) ihtiyacı varsa, o UI SDK\'dan gelir.'),
          t('**Your DOM.** The glass is a canvas behind your own elements, so any router, any styling and your own markup keep working.', '**Senin DOM\'un.** Cam, senin öğelerinin arkasındaki bir tuvaldir; her router, her stil ve kendi işaretlemen çalışmaya devam eder.'),
          t('**Free at rest.** The render loop runs only while a spring moves and stops completely when nothing does.', '**Dururken bedava.** Çizim döngüsü yalnız bir yay hareket ederken çalışır, hiçbir şey kıpırdamıyorsa tamamen durur.'),
        ],
      },
      h('Browser support', 'Tarayıcı desteği'),
      {
        type: 'p',
        text: t(
          'The glass needs WebGL2, which current desktop and mobile browsers have. Without it, or before the first frame, every component keeps its plain CSS look: never a blank box. With reduced motion the springs stand still and the badge text stops.',
          'Cam WebGL2 ister; güncel masaüstü ve mobil tarayıcılarda vardır. Yoksa ya da ilk kare çizilene dek her bileşen sade CSS görünümünü korur: asla boş bir kutu değil. Hareketi azalt açıksa yaylar durur, rozetteki yazı akmaz.',
        ),
      },
      h('The one rule', 'Tek kural'),
      {
        type: 'p',
        text: t(
          'Copy the files verbatim. The look lives in the exact shader constants and spring values. Customise through props and class names, never by editing the engine.',
          'Dosyaları birebir kopyala. Görünüm gölgelendiricinin ve yayların tam değerlerinde yaşar. Özelleştirmeyi prop ve sınıf adlarıyla yap, motoru düzenleyerek değil.',
        ),
      },
    ],
  },
  {
    slug: 'installation',
    group: 'start',
    title: t('Installation', 'Kurulum'),
    description: t('Add components with the shadcn CLI, or copy the folder by hand.', 'Bileşenleri shadcn CLI ile ekle ya da klasörü elle kopyala.'),
    blocks: [
      h('Requirements', 'Gereksinimler'),
      {
        type: 'list',
        items: [
          t('React 19 (Next.js 15+, Vite, TanStack Start, React Router…)', 'React 19 (Next.js 15+, Vite, TanStack Start, React Router…)'),
          t('Tailwind CSS v4', 'Tailwind CSS v4'),
          t('An `@/` import alias pointing at your source folder (the shadcn default).', 'Kaynak klasörünü gösteren bir `@/` içe aktarma takma adı (shadcn varsayılanı).'),
        ],
      },
      h('Frameworks', 'Framework\'ler'),
      {
        type: 'p',
        text: t(
          'The kit is written for React today. The glass is drawn by an engine in plain TypeScript that knows no framework, and the behaviour comes from UI SDK, which has a package for each framework below. So the same components are on their way to every one of them.',
          'Kit bugün React için yazılı. Camı, hiçbir framework\'ü bilmeyen düz TypeScript bir motor çizer; davranış da aşağıdaki her framework için bir paketi olan UI SDK\'dan gelir. Bu yüzden aynı bileşenler hepsine geliyor.',
        ),
      },
      { type: 'frameworks' },
      h('With the CLI', 'CLI ile'),
      {
        type: 'p',
        text: t(
          'Every component page has its own command. This one installs all of them into `components/liquid-glass/`:',
          'Her bileşen sayfasının kendi komutu var. Bu komut hepsini birden `components/liquid-glass/` içine kurar:',
        ),
      },
      { type: 'install', item: 'liquid-glass' },
      h('By hand', 'Elle'),
      {
        type: 'p',
        text: t(
          'Copy `src/components/liquid-glass/` from the repository into your project as `components/liquid-glass/`. Nothing else is needed: no npm package, no CSS file (the components inject the few rules they need).',
          'Depodaki `src/components/liquid-glass/` klasörünü projene `components/liquid-glass/` olarak kopyala. Başka bir şey gerekmez: npm paketi yok, CSS dosyası yok (bileşenler ihtiyaç duydukları birkaç kuralı kendileri ekler).',
        ),
      },
      {
        type: 'code',
        title: 'app.tsx',
        code: `import { GlassButton } from '@/components/liquid-glass'

export function Hero() {
  return <GlassButton material="tinted" className="bg-sky-500 text-white">Get started</GlassButton>
}`,
      },
      h('Dark mode', 'Karanlık mod'),
      {
        type: 'p',
        text: t(
          'The glass reads its colours from your CSS (the nearest opaque background and the element\'s own colours), so it follows whatever theme system you use. Clear glass picks its text colour from the tone it ends up, so labels stay readable on light and dark backdrops alike.',
          'Cam renklerini senin CSS\'inden okur (en yakın opak arka plan ve öğenin kendi renkleri); hangi tema sistemini kullanırsan onu izler. Berrak cam yazı rengini vardığı tondan seçer; etiketler açık ve koyu zeminlerde aynı şekilde okunur.',
        ),
      },
      h('Next.js', 'Next.js'),
      {
        type: 'p',
        text: t(
          'The files already start with `"use client"`. Import them from server components as usual.',
          'Dosyalar zaten `"use client"` ile başlıyor. Sunucu bileşenlerinden her zamanki gibi içe aktar.',
        ),
      },
    ],
  },
  {
    slug: 'layout',
    group: 'start',
    title: t('Building a screen', 'Ekran kurmak'),
    description: t(
      'The rules for a whole screen of glass: where it goes, one height per row, icons, gaps, and a list to check before you finish.',
      'Camdan bütün bir ekranın kuralları: nereye konur, her satıra tek boy, ikonlar, boşluklar ve bitirmeden önce bakılacak bir liste.',
    ),
    blocks: [
      {
        type: 'p',
        text: t(
          'Each component page shows one glass on its own. A real screen (an editor, a dashboard, a settings page) holds many at once, and the layout is yours: panels, grid and spacing are your own plain markup. The heights and the 8 px between glass buttons are the kit\'s and always hold. The gaps are starting points: where your project has a spacing scale, use its tokens.',
          'Her bileşen sayfası tek bir camı tek başına gösterir. Gerçek bir ekranda (bir editör, bir pano, bir ayarlar sayfası) aynı anda pek çoğu durur ve yerleşim senindir: paneller, ızgara ve boşluklar kendi düz işaretlemen. Boylar ve cam butonlar arasındaki 8 px kitindir, her zaman geçerlidir. Boşluklar başlangıç değeridir: projenin bir boşluk ölçeği varsa onun değerlerini kullan.',
        ),
      },
      h('Three surfaces', 'Üç yüzey'),
      {
        type: 'p',
        text: t(
          'The kit draws three kinds of glass. `hybrid`, the default, blurs what is behind it to the very edge, so text reads on it, and has a bright rim, lit from the side the pointer is on. On a dark page its light is that of `liquid`. `liquid` is clear all through, with a bright rim. `frosted` blurs the same way under a quieter light from above, and is what a Card is made of by default; a Card can also be `clear`. The lens that moves over Tabs is clear on `hybrid` and `liquid`; that of Tab Bar is `frosted` on `hybrid`, and its `lens` prop changes it. Only the glass changes; motion, keyboard and props stay the same. Set it once for the whole app, or give one component its own `surface`: Button, Action Button, Button Group, Tabs, Tab Bar, Card, Select, Dropdown Menu, Popover, Menu, Search and Input take it. What opens out of them keeps its own frosted glass in Card\'s frame, as Dialog does, and the other components have one glass. `tint`, `blur` and `optics` belong to `liquid`: a component you give one of them stays `liquid`, unless its `surface` or a provider says otherwise. The optics of `frosted`, which `hybrid` builds on, are ported from the open-source `unzoid/liquid-glass` (MIT).',
          'Kit üç tür cam çizer. Varsayılan `hybrid` arkasını kenarına kadar bulanıklaştırır, bu yüzden üstünde yazı okunur; kenarı parlaktır ve ışığı imlecin olduğu yandan gelir. Koyu sayfada ışığı `liquid` camının ışığıdır. `liquid` baştan sona berraktır, kenarı parlaktır. `frosted` aynı biçimde bulanıklaştırır, ışığı yukarıdan ve daha sakindir; Card\'ın varsayılan camıdır; Card ayrıca `clear` olabilir. Tabs\'ın üstünde gezen mercek `hybrid` ve `liquid` camda berraktır; Tab Bar\'ınki `hybrid` camda `frosted`\'dır, `lens` prop\'uyla değişir. Yalnız cam değişir; hareket, klavye ve prop\'lar aynı kalır. Bütün uygulama için bir kez ver ya da tek bir bileşene kendi `surface` değerini ver: Button, Action Button, Button Group, Tabs, Tab Bar, Card, Select, Dropdown Menu, Popover, Menu, Search ve Input alıyor. Bunlardan açılan yüzeyler, Dialog gibi, kendi buzlu camında kalır ve Card\'ın çerçevesini taşır; öteki bileşenlerin tek bir camı var. `tint`, `blur` ve `optics` `liquid` içindir: bunlardan birini verdiğin bileşen, kendi `surface` değeri ya da bir sağlayıcı başka bir şey demedikçe `liquid` kalır. `hybrid`\'in de üzerine kurulduğu `frosted` yüzeyinin optiği açık kaynak `unzoid/liquid-glass` projesinden (MIT) taşındı.',
        ),
      },
      {
        type: 'code',
        code: `import { GlassSurfaceProvider } from '@/components/liquid-glass/glass-surface'

<GlassSurfaceProvider surface="liquid">
  <App />
</GlassSurfaceProvider>`,
      },
      h('Glass on the controls, plain panels', 'Cam kontrollerde, paneller düz'),
      {
        type: 'p',
        text: t(
          'Buttons, a toolbar, tabs, a slider and a menu are glass. The panels that hold them (a sidebar, an inspector, a timeline) are plain elements with your own background and border. `GlassCard` is a small card of content over colour or motion, never a layout box. Keep `GlassActionButton` to one per screen, for the action the screen exists for.',
          'Butonlar, araç çubuğu, sekmeler, kaydırıcı ve menü camdır. Onları taşıyan paneller (kenar çubuğu, denetçi, zaman çizelgesi) kendi arka planı ve kenarlığı olan düz öğelerdir. `GlassCard` renk ya da hareket üstünde duran küçük bir içerik kartıdır, asla yerleşim kutusu değil. `GlassActionButton` ekranda bir tane olsun: ekranın var olma sebebi olan eylem için.',
        ),
      },
      h('Give clear glass something to bend', 'Berrak cama bükecek bir şey ver'),
      {
        type: 'p',
        text: t(
          'Clear glass shows what is behind it: colour, an image, text, shapes. Over a flat, empty panel it reads as a grey pill; there, use `material="tinted"` with a `bg-*` class. The backdrop is painted from your DOM: background colours, linear and radial gradients, images, text and inline SVG. A mask that is one gradient (a fade at an edge) is seen too. The glass does not see shadows, `::before`/`::after`, conic gradients, other masks, rotation or CSS filters.',
          'Berrak cam arkasındakini gösterir: renk, görsel, yazı, şekiller. Düz, boş bir panelin üstünde gri bir hap gibi okunur; orada `material="tinted"` ile bir `bg-*` sınıfı kullan. Zemin senin DOM\'undan boyanır: arka plan renkleri, doğrusal ve dairesel gradyanlar, görseller, yazı ve satır içi SVG. Tek bir gradyandan oluşan bir maske de (bir kenardaki sönme) görülür. Cam gölgeleri, `::before`/`::after` öğelerini, konik gradyanları, diğer maskeleri, döndürmeyi ve CSS filtrelerini görmez.',
        ),
      },
      h('One height per row', 'Her satıra tek boy'),
      {
        type: 'p',
        text: t(
          'A row of controls is 40 or 48 px tall, and everything in it takes the `size` that gives that height. Set density with `size`, never by scaling or by overriding the height.',
          'Bir kontrol satırı 40 ya da 48 px boyundadır ve içindeki her şey o boyu veren `size`\'ı alır. Sıklığı `size` ile kur; ölçekleyerek ya da yüksekliği ezerek değil.',
        ),
      },
      {
        type: 'list',
        items: [
          t(
            'A 40 px row: `GlassButton`, `GlassActionButton`, `GlassButtonGroup` and `GlassTabs` at `md` (their default), `GlassSlideToConfirm` at `sm`.',
            '40 px\'lik satır: `GlassButton`, `GlassActionButton`, `GlassButtonGroup` ve `GlassTabs` `md` boyda (varsayılanları), `GlassSlideToConfirm` `sm` boyda.',
          ),
          t(
            'A 48 px row: the same four at `lg`, `GlassSlideToConfirm` at `md`, and `GlassSelect` and `GlassSearch`, which are 48 px and take no `size`. A row that holds a select or a search is a 48 px row.',
            '48 px\'lik satır: aynı dördü `lg` boyda, `GlassSlideToConfirm` `md` boyda, bir de 48 px olan ve `size` almayan `GlassSelect` ile `GlassSearch`. İçinde select ya da arama olan satır 48 px\'lik satırdır.',
          ),
          t(
            'A compact 32 px row: `GlassButton`, `GlassActionButton` and `GlassButtonGroup` at `sm`. `GlassTabs` at `sm` is 36 px.',
            'Sıkışık, 32 px\'lik satır: `GlassButton`, `GlassActionButton` ve `GlassButtonGroup` `sm` boyda. `GlassTabs` `sm` boyda 36 px\'tir.',
          ),
          t(
            '`Switch` (22, 28, 36 px) and `Checkbox` (18, 22, 28 px) sit centred in the row. `RangeSlider` and `GlassSlideToConfirm` fill the width of their container; `GlassSelect` is 256 px wide unless `className` gives it a width (`w-full`), and `GlassSearch` takes its width from `className`.',
            '`Switch` (22, 28, 36 px) ve `Checkbox` (18, 22, 28 px) satırın ortasında durur. `RangeSlider` ve `GlassSlideToConfirm` kabının genişliğini doldurur; `GlassSelect`, `className` bir genişlik vermedikçe (`w-full`) 256 px enindedir, `GlassSearch` enini `className`\'den alır.',
          ),
        ],
      },
      h('Icons for actions, words for choices', 'Eylemlere ikon, seçimlere kelime'),
      {
        type: 'p',
        text: t(
          'The kit ships no icons: install an icon set before you build a toolbar. The examples use Hugeicons (`@hugeicons/react` with `@hugeicons/core-free-icons`), written `<HugeiconsIcon icon={PlayIcon} />`; any set of inline SVG icons works. Transport and editing actions (play, skip, undo, redo, split, zoom) are icons, each with an `aria-label`. Choices the user reads (tabs, options, the main call to action) stay words. `GlassButton` takes its icon as `icon`; an icon alone is `className="w-10 !px-0"` at `md`. The component sizes the icon: never set its size.',
          'Kit ikon getirmez: araç çubuğu kurmadan önce bir ikon seti kur. Örnekler Hugeicons kullanır (`@hugeicons/react` ile `@hugeicons/core-free-icons`), `<HugeiconsIcon icon={PlayIcon} />` diye yazılır; satır içi SVG olan her set çalışır. Oynatma ve düzenleme eylemleri (oynat, atla, geri al, yinele, böl, yakınlaştır) ikondur ve her biri bir `aria-label` taşır. Kullanıcının okuduğu seçimler (sekmeler, seçenekler, ana eylem) kelime kalır. `GlassButton` ikonunu `icon` ile alır; tek başına ikon `md` boyda `className="w-10 !px-0"` olur. İkonun boyunu bileşen kurar: asla kendin verme.',
        ),
      },
      {
        type: 'code',
        title: 'toolbar.tsx',
        code: `import { HugeiconsIcon } from '@hugeicons/react'
import { PlayIcon, Redo02Icon, ScissorsIcon, SkipBackIcon, SkipForwardIcon, Undo02Icon } from '@hugeicons/core-free-icons'
import { GlassButton, GlassButtonGroup, GlassButtonGroupItem, GlassButtonGroupSeparator } from '@/components/liquid-glass'

// Good: one 40 px row. Actions that belong together share a group, icons carry the
// actions, the action that cannot run is disabled, and one tinted button is the main action.
export function Toolbar() {
  return (
    <header className="flex h-14 items-center gap-2 px-4">
      <span className="text-sm font-semibold">Untitled project</span>
      <GlassButtonGroup aria-label="Transport" className="mx-auto">
        <GlassButtonGroupItem aria-label="Back 2 seconds"><HugeiconsIcon icon={SkipBackIcon} /></GlassButtonGroupItem>
        <GlassButtonGroupItem aria-label="Play"><HugeiconsIcon icon={PlayIcon} /></GlassButtonGroupItem>
        <GlassButtonGroupItem aria-label="Forward 2 seconds"><HugeiconsIcon icon={SkipForwardIcon} /></GlassButtonGroupItem>
      </GlassButtonGroup>
      <GlassButtonGroup aria-label="Edit">
        <GlassButtonGroupItem aria-label="Undo"><HugeiconsIcon icon={Undo02Icon} /></GlassButtonGroupItem>
        <GlassButtonGroupItem aria-label="Redo" disabled><HugeiconsIcon icon={Redo02Icon} /></GlassButtonGroupItem>
        <GlassButtonGroupSeparator />
        <GlassButtonGroupItem aria-label="Split"><HugeiconsIcon icon={ScissorsIcon} /></GlassButtonGroupItem>
      </GlassButtonGroup>
      <GlassButton material="tinted" className="bg-blue-600 text-white">Export</GlassButton>
    </header>
  )
}`,
      },
      {
        type: 'code',
        title: 'toolbar.tsx',
        code: `// Bad: words where icons belong, three heights in one row, buttons 4 px apart (they melt),
// a button faded by hand, a badge holding a sentence and an empty strip in the middle.
<header className="flex items-center gap-1 px-2">
  <GlassBadge>draft · saved</GlassBadge>
  <div className="flex-1" />
  <GlassButton size="sm">Undo</GlassButton>
  <GlassButton size="lg">Redo</GlassButton>
  <GlassButton className="opacity-40">Split</GlassButton>
</header>`,
      },
      h('Group with space, on one scale', 'Boşlukla grupla, tek ölçekte'),
      {
        type: 'list',
        items: [
          t(
            'Without a scale of your own, start here: 8 px between the controls of a row, 12 px between rows, 16 px of padding inside a panel, 12 px between panels. The gap between two groups is at least twice the gap inside one.',
            'Kendi ölçeğin yoksa buradan başla: bir satırın kontrolleri arasında 8 px, satırlar arasında 12 px, panelin içinde 16 px dolgu, paneller arasında 12 px. İki grup arasındaki boşluk, grubun içindekinin en az iki katıdır.',
          ),
          t(
            'Two glass buttons closer than 6 px begin to melt into one body. Keep separate buttons 8 px or more apart, whatever your scale says; actions that belong together go into one `GlassButtonGroup` instead of standing side by side.',
            'Aralarında 6 px\'ten az kalan iki cam buton tek gövdede erimeye başlar. Ölçeğin ne derse desin ayrı butonları 8 px ya da daha uzak tut; birbirine ait eylemler yan yana durmak yerine tek bir `GlassButtonGroup` içine girer.',
          ),
          t(
            'Every label, value and control of a panel sits on the panel\'s two edges: the label on the leading edge, the value on the trailing one. A control that floats between them looks misplaced.',
            'Bir panelin her etiketi, değeri ve kontrolü panelin iki kenarına oturur: etiket baştaki kenara, değer sondakine. İkisinin arasında yüzen kontrol yanlış yerde durur gibi görünür.',
          ),
        ],
      },
      h('Fill the screen', 'Ekranı doldur'),
      {
        type: 'p',
        text: t(
          'The columns stretch to the bottom and each scrolls inside itself; a panel that ends where its content ends leaves a hole under it. A bar across the top is full: the name at one end, the actions at the other and the screen\'s main control between them.',
          'Sütunlar en alta kadar uzar ve her biri kendi içinde kayar; içeriğinin bittiği yerde biten panel altında bir boşluk bırakır. Üstteki çubuk doludur: bir ucunda ad, öbür ucunda eylemler, ikisinin arasında ekranın ana kontrolü.',
        ),
      },
      {
        type: 'code',
        title: 'editor.tsx',
        code: `// Good: the page is as tall as the viewport, the row under the bar takes what is left
// (minmax(0, 1fr), so a long list scrolls instead of pushing the page) and every panel scrolls inside itself.
<div className="grid h-dvh grid-rows-[auto_minmax(0,1fr)]">
  <Toolbar />
  <main className="grid min-h-0 grid-cols-[280px_minmax(0,1fr)_320px] gap-3 p-3">
    <aside className="min-h-0 overflow-auto rounded-2xl border border-white/10 bg-white/5 p-4">{/* media */}</aside>
    <section className="grid min-h-0 grid-rows-[minmax(0,1fr)_auto] gap-3">{/* preview, timeline */}</section>
    <aside className="min-h-0 overflow-auto rounded-2xl border border-white/10 bg-white/5 p-4">{/* inspector */}</aside>
  </main>
</div>`,
      },
      h('One word in a badge', 'Rozete tek kelime'),
      {
        type: 'p',
        text: t(
          '`GlassBadge` is 22 by 64 px and its text flows through the glass, over and over. It is made for one short word that fits the glass whole ("New", "Beta": about six letters). Anything longer is never seen in one piece: a status with more to say ("Draft · saved") is a plain element of your own.',
          '`GlassBadge` 22\'ye 64 px\'tir ve yazısı camın içinden durmadan akar. Cama bütün olarak sığan tek, kısa bir kelime içindir ("Yeni", "Beta": altı harf kadar). Daha uzunu hiçbir an tek parça görünmez: söyleyecek daha çok şeyi olan durum ("Taslak · kaydedildi") senin kendi düz öğendir.',
        ),
      },
      h('Pick what opens by what it holds', 'Açılanı, taşıdığına göre seç'),
      {
        type: 'list',
        items: [
          t('A value of a form field, one among several (a blend mode, a role): `GlassSelect`.', 'Bir form alanının değeri, birkaçından biri (bir karışım modu, bir rol): `GlassSelect`.'),
          t('A few plain actions out of a button, or out of the three dots of a `GlassButtonGroup`: `GlassDropdownMenu`.', 'Bir butondan ya da bir `GlassButtonGroup`\'un üç noktasından çıkan birkaç düz eylem: `GlassDropdownMenu`.'),
          t('Checkbox or radio items, groups, shortcuts, submenus, or a menu that must open on a set side: `GlassMenu`.', 'Onay ya da radyo öğeleri, gruplar, kısayollar, alt menüler ya da belli bir yöne açılması gereken menü: `GlassMenu`.'),
          t('A little more about one control, with the page still usable around it: `GlassPopover`.', 'Tek bir kontrol hakkında biraz daha fazlası, çevresindeki sayfa kullanılır kalırken: `GlassPopover`.'),
          t('A task the whole page waits for: `GlassDialog`.', 'Bütün sayfanın beklediği bir iş: `GlassDialog`.'),
        ],
      },
      h('Before you finish', 'Bitirmeden önce'),
      {
        type: 'p',
        text: t(
          'Look for each of these in what you built. Each is a mistake a first draft of a screen makes, with its fix.',
          'Kurduğun şeyde bunların her birini ara. Her biri bir ekranın ilk taslağında yapılan bir hata ve düzeltmesi.',
        ),
      },
      {
        type: 'list',
        items: [
          t(
            'A word on a transport or editing action (`>Undo<`, `>Play<`, `>+2s<`) → an icon with an `aria-label`.',
            'Oynatma ya da düzenleme eyleminde kelime (`>Undo<`, `>Play<`, `>+2s<`) → `aria-label` taşıyan bir ikon.',
          ),
          t(
            'Two values of `size` in one row, or `h-*` and `scale-*` on a glass control → one `size` for the row: 40 or 48 px.',
            'Aynı satırda iki ayrı `size` ya da cam bir kontrolde `h-*` ve `scale-*` → satıra tek `size`: 40 ya da 48 px.',
          ),
          t(
            '`gap-1` or `gap-0.5` between `GlassButton`s → `gap-2` or more, or one `GlassButtonGroup`.',
            '`GlassButton`\'lar arasında `gap-1` ya da `gap-0.5` → `gap-2` ya da fazlası, ya da tek bir `GlassButtonGroup`.',
          ),
          t(
            '`GlassBadge` with a space or more than about six letters in it → a plain element.',
            'İçinde boşluk ya da altı harften fazlası olan `GlassBadge` → düz bir öğe.',
          ),
          t(
            '`opacity-*` on a button that cannot be used → `disabled`.',
            'Kullanılamayan butonda `opacity-*` → `disabled`.',
          ),
          t(
            '`GlassCard` around a sidebar, an inspector or the whole page → a plain panel.',
            'Kenar çubuğunu, denetçiyi ya da bütün sayfayı saran `GlassCard` → düz bir panel.',
          ),
          t(
            'Clear glass over a panel of one flat colour → `material="tinted"` and a `bg-*` class.',
            'Tek düz renkli bir panelin üstünde berrak cam → `material="tinted"` ve bir `bg-*` sınıfı.',
          ),
          t(
            'A panel shorter than its column, or `1fr` beside a long list → `min-h-0` on the panel, `minmax(0, 1fr)` on the track, the scrolling inside the panel.',
            'Sütunundan kısa bir panel ya da uzun bir listenin yanında `1fr` → panelde `min-h-0`, izde `minmax(0, 1fr)`, kaydırma panelin içinde.',
          ),
          t(
            'A `flex-1` spacer with nothing in it across the top bar → the screen\'s main control goes there, or the bar closes up.',
            'Üst çubukta içi boş bir `flex-1` ara parçası → oraya ekranın ana kontrolü gelir ya da çubuk toplanır.',
          ),
          t(
            'A `GlassSelect` and a `md` button in one row → the row is 48 px: the button takes `lg`.',
            'Aynı satırda bir `GlassSelect` ve `md` bir buton → satır 48 px\'tir: buton `lg` alır.',
          ),
        ],
      },
    ],
  },
  {
    slug: 'ai',
    group: 'start',
    title: t('For AI agents', 'Yapay zekâ ajanları için'),
    description: t(
      'Machine-readable docs and a skill, so assistants install the real components instead of re-inventing them.',
      'Makinece okunur dokümanlar ve bir skill: asistanlar bileşenleri yeniden icat etmek yerine gerçeğini kursun.',
    ),
    blocks: [
      {
        type: 'p',
        text: t(
          'Every page of these docs exists as Markdown, and the whole set is published as `llms.txt` and `llms-full.txt`. Point your assistant at them, or install the skill.',
          'Bu dokümanın her sayfası Markdown olarak da var; tamamı `llms.txt` ve `llms-full.txt` olarak yayımlanır. Asistanını bunlara yönlendir ya da skill\'i kur.',
        ),
      },
      {
        type: 'list',
        items: [
          t('`/llms.txt` — index of every page with one line each.', '`/llms.txt` — her sayfanın tek satırlık dizini.'),
          t('`/llms-full.txt` — every page, every example, every prop in one file.', '`/llms-full.txt` — tüm sayfalar, örnekler ve prop\'lar tek dosyada.'),
          t('`/docs/<page>.md` — one page as Markdown (also under `/tr/docs/`).', '`/docs/<sayfa>.md` — tek sayfa Markdown olarak (`/tr/docs/` altında da).'),
          t('`/r/<item>.json` — shadcn registry items.', '`/r/<öğe>.json` — shadcn registry öğeleri.'),
        ],
      },
      h('Install the skill', 'Skill\'i kur'),
      { type: 'code', title: 'terminal', code: `npx skills add bilalgursen/liquid-glass` },
      {
        type: 'p',
        text: t(
          'The skill teaches an agent which component fits which need, the install command, the props, and the rule that matters most: copy the files verbatim and customise only through props and classes. From an example it takes how a component is called; the example\'s text, data and links are placeholders it replaces with yours.',
          'Skill, ajana hangi bileşenin hangi ihtiyaca uyduğunu, kurulum komutunu, prop\'ları ve en önemli kuralı öğretir: dosyaları birebir kopyala, yalnız prop ve sınıflarla özelleştir. Bir örnekten bileşenin nasıl çağrıldığını alır; örneğin metni, verisi ve bağlantıları yer tutucudur, onları seninkilerle değiştirir.',
        ),
      },
      h('A prompt that works', 'İşe yarayan bir istem'),
      {
        type: 'code',
        title: 'prompt',
        code: `Add a glass "Deploy" button that shows Deploying… then Deployed ✓.
Use Liquid Glass UI (https://liquidglass.onemorethink.dev/llms.txt):
install it with the shadcn CLI, use its GlassActionButton as documented,
and do not modify the files in components/liquid-glass/.`,
      },
    ],
  },

  // ── Components ──
  {
    slug: 'button',
    group: 'components',
    title: t('Button', 'Button'),
    name: 'GlassButton',
    description: t(
      'A button made of glass. Clear glass bends the page behind it; tinted glass takes your background colour.',
      'Camdan bir buton. Berrak cam arkasındaki sayfayı büker; renkli cam senin arka plan rengini alır.',
    ),
    verb: t('Press', 'Bas'),
    signature: t('Swells under the pointer, bends the page behind it.', 'İmleç altında şişer, arkasındaki sayfayı büker.'),
    hero: 'glass-button-clear',
    blocks: [
      {
        type: 'when',
        use: [
          t('One action: a call to action, a toolbar button, a link that looks like a button.', 'Tek bir eylem: harekete geçirici buton, araç çubuğu butonu, buton gibi görünen bir bağlantı.'),
          t('Clear glass over imagery or colour, where the bend shows.', 'Bükülmenin göründüğü görsel ya da renk üstünde berrak cam.'),
        ],
        avoid: [
          t('An async action whose result should show on the button: use GlassActionButton.', 'Sonucu butonda görünmesi gereken asenkron bir eylem: GlassActionButton kullan.'),
          t('Choosing between options: use GlassTabs.', 'Seçenekler arasında seçim: GlassTabs kullan.'),
          t('Every button of a dense form: keep the glass for the action that matters.', 'Yoğun bir formun her butonu: camı önemli olan eyleme sakla.'),
        ],
      },
      { type: 'install', item: 'button' },
      {
        type: 'note',
        text: t(
          'The button underneath is UI SDK\'s, so Button needs `@ui-sdk/core` and `@ui-sdk/react`. Return a Promise from `onClick` and the button stays pending until it settles: it ignores further presses and says so to screen readers. The install command adds both packages at the exact version this was built on: UI SDK is in beta and its API may still change.',
          'Alttaki buton UI SDK\'nın butonudur; bu yüzden Button `@ui-sdk/core` ve `@ui-sdk/react` paketlerine ihtiyaç duyar. `onClick`\'ten bir Promise döndürürsen buton, o sonuçlanana kadar beklemede kalır: yeni basışları yok sayar ve bunu ekran okuyuculara bildirir. Kurulum komutu iki paketi, bileşenin yazıldığı tam sürümle ekler: UI SDK beta aşamasında ve API\'si hâlâ değişebilir.',
        ),
      },
      h('Usage', 'Kullanım'),
      {
        type: 'code',
        title: 'app.tsx',
        code: `import { GlassButton } from '@/components/liquid-glass'

<GlassButton>Get started</GlassButton>
<GlassButton material="tinted" className="bg-sky-500 text-white">Save</GlassButton>
<GlassButton asChild>
  <Link href="/docs">Read the docs</Link>
</GlassButton>`,
      },
      h('Examples', 'Örnekler'),
      { type: 'demo', id: 'glass-button-props', title: t('Every prop, side by side', 'Bütün prop\'lar yan yana') },
      {
        type: 'p',
        text: t(
          'One row per prop, its values next to each other: `material` (clear glass and three colours of tinted glass), `tint` in five steps from 0 to 1 over flat colour, the four of `size`, `icon` with `iconPosition`, and `pull`. The buttons of a row sit 10 px apart: hold one and pull it towards its neighbour, and the two melt into one body.',
          'Her prop için bir satır, değerleri yan yana: `material` (berrak cam ve üç renkte renkli cam), düz renk üstünde 0\'dan 1\'e beş adımda `tint`, dört `size`, `iconPosition` ile `icon` ve `pull`. Bir satırdaki butonlar arasında 10 px var: birini basılı tutup komşusuna doğru çek, ikisi tek gövdede kaynaşır.',
        ),
      },
      { type: 'demo', id: 'glass-button-tinted', title: t('Tinted colours and sizes', 'Renkli cam ve boyutlar') },
      {
        type: 'p',
        text: t(
          'Colour tinted glass with a normal class such as `bg-sky-500`; the glass paints itself in that colour and adds light and shadow. A `border-*` class becomes the glass rim.',
          'Renkli camı `bg-sky-500` gibi sıradan bir sınıfla boya; cam kendini o renge boyar, ışık ve gölge ekler. Bir `border-*` sınıfı camın kenarı olur.',
        ),
      },
      { type: 'demo', id: 'glass-button-link', title: t('As a link (asChild)', 'Bağlantı olarak (asChild)') },
      {
        type: 'p',
        text: t(
          'With `asChild` the glass goes on your single child element instead of a `<button>`: an `<a>`, a Next.js `<Link>`, a TanStack Router `<Link>`. Your element keeps its own props and navigation.',
          '`asChild` ile cam, `<button>` yerine tek çocuk öğene gelir: bir `<a>`, Next.js `<Link>`, TanStack Router `<Link>`. Öğen kendi prop\'larını ve gezinmesini korur.',
        ),
      },
      { type: 'demo', id: 'glass-button-scrim', title: t('Over colour with a scrim', 'Örtülü renkler üstünde') },
      {
        type: 'p',
        text: t(
          'Clear glass repaints what lies behind it: background colours, gradients and images, `<img>` and `<video>` the way the page crops them (`object-fit`), text, inline SVG icons and backdrop blur, in their stacking order. Shadows, `::before`/`::after` and conic gradients are not painted.',
          'Berrak cam arkasında kalanı yeniden boyar: arka plan renkleri, gradyanlar ve görseller, sayfanın kırptığı haliyle `<img>` ve `<video>` (`object-fit`), yazı, satır içi SVG ikonlar ve arka plan bulanıklığı; hepsi kendi yığın sırasıyla. Gölgeler, `::before`/`::after` ve konik gradyanlar boyanmaz.',
        ),
      },
      {
        type: 'note',
        text: t(
          'An image from another origin must be served with CORS headers (image CDNs usually send them): the glass requests it again with CORS, and leaves it out if the server refuses.',
          'Başka bir kaynaktan gelen görsel CORS başlıklarıyla sunulmalıdır (görsel CDN\'leri çoğunlukla gönderir): cam görseli CORS ile yeniden ister, sunucu izin vermezse onu dışarıda bırakır.',
        ),
      },
      { type: 'demo', id: 'glass-button-corners', title: t('Square corners', 'Köşeli') },
      {
        type: 'p',
        text: t(
          'The glass takes the corners of the element it sits on. Add a `rounded-*` class and the lens, its rim and its shadow follow; the bend stays as deep as on a pill.',
          'Cam, üstünde durduğu öğenin köşelerini alır. Bir `rounded-*` sınıfı ekle; mercek, kenarı ve gölgesi onu izler, bükülme haptaki kadar derin kalır.',
        ),
      },
      { type: 'demo', id: 'glass-button-pull', title: t('Hold and drag (pull)', 'Basılı tutup çek (pull)') },
      {
        type: 'p',
        text: t(
          'A pointer that holds the button and drags away pulls it after itself. The button follows a little way through a rubber band (10 px at most on a wide button), stretches along the pull and thins across it, and swings back like gel when you let go. A button up to 72 px follows from the point it was pressed at; a wider one moves only once the pointer is past its edge. On by default (`pull={false}` keeps the button in its place), and still under reduced motion. Let go outside the button and nothing is clicked, as with any button.',
          'Butonu basılı tutup uzağa sürükleyen imleç onu peşinden çeker. Buton bir lastik bantla biraz gelir (geniş butonda en çok 10 px), çekiş yönünde uzar, karşı yönde incelir; bırakınca jöle gibi yerine yaylanır. 72 px\'e kadar olan buton basıldığı noktadan itibaren imleci izler; daha geniş olan, imleç kenarını geçince kıpırdar. Varsayılan olarak açıktır (`pull={false}` butonu yerinde tutar); azaltılmış harekette buton yerinde durur. Butonun dışında bırakırsan, her butonda olduğu gibi tıklama gerçekleşmez.',
        ),
      },
      {
        type: 'p',
        text: t(
          'Two buttons that come near each other melt into one body, as two drops of liquid do: pull the round button towards the wide one above. Within reach the sides that face each other lean out, nearer still a bridge forms, and it thins and lets go as they part. They begin to melt once the gap between them is under 6 px, and join under half of that (`COHESION` in `engine.ts`). Joined, hold one and part of its light runs on into the other. Every button of the kit does it, Action Button and Button Group included; a card, a menu or a lens never melts.',
          'Birbirine yaklaşan iki buton, iki damla sıvı gibi tek gövdede kaynaşır: yukarıdaki yuvarlak butonu geniş olana doğru çek. Erime girince birbirine bakan kenarlar dışa doğru uzanır, daha da yaklaşınca aralarında bir köprü oluşur, ayrılırken köprü incelip kopar. Aradaki boşluk 6 px\'in altına inince kaynaşmaya başlarlar, bunun yarısının altında birleşirler (`engine.ts` içinde `COHESION`). Birleşince birini basılı tut, ışığının bir kısmı ötekine de akar. Kitin her butonu bunu yapar, Action Button ve Button Group da; kart, menü ya da mercek asla kaynaşmaz.',
        ),
      },
            { type: 'note', text: t('Speed: the kit has two, Default and Quick. Quick plays Emil Kowalski\'s timings; the default is the speed the glass was made with. Set it on one component with `tempo`, or for the whole page once with `setGlassTempo(\'quick\')`; the prop wins over the page. Nothing extra to install.', 'Hız: kitin iki hızı var, Varsayılan ve Hızlı. Hızlı, Emil Kowalski\'nin sürelerini oynar; varsayılan, camın yapıldığı hızdır. Tek bir bileşende `tempo` ile ya da bütün sayfa için bir kez `setGlassTempo(\'quick\')` ile ayarla; prop sayfadakini geçer. Ek bir kurulum gerekmez.') },
      h('API reference', 'API referansı'),
      {
        type: 'props',
        rows: [
          { name: 'tempo', type: "'default' | 'quick'", default: "'default'", description: t('On `GlassButton`: `quick`: the label changes in 250 ms instead of about 400 (Emil Kowalski\'s timings). Left out: the page\'s tempo (`setGlassTempo`), else `default`, the speed it was made with.', '`GlassButton` üzerinde: `quick`: etiket yaklaşık 400 ms yerine 250 ms\'de değişir (Emil Kowalski\'nin süreleri). Verilmezse sayfanın hızı (`setGlassTempo`), o da yoksa `default`, yapıldığı hız.') },
          { name: 'material', type: "'clear' | 'tinted'", default: "'clear'", description: t('Clear bends the page; tinted uses the background colour.', 'Clear sayfayı büker; tinted arka plan rengini kullanır.') },
          { name: 'surface', type: "'hybrid' | 'liquid' | 'frosted'", default: "'hybrid'", description: t('Which glass: `hybrid`, frosted with a bright rim, the clear `liquid` or the milky `frosted`; clear glass only. Without it, the nearest `GlassSurfaceProvider` decides, else `hybrid`, or `liquid` where you give a `tint`.', 'Hangi cam: parlak kenarlı buzlu `hybrid`, berrak `liquid` ya da sütlü `frosted`; yalnız clear cam. Verilmezse en yakın `GlassSurfaceProvider`, o da yoksa `hybrid`; `tint` verirsen `liquid`.') },
          { name: 'size', type: "'sm' | 'md' | 'lg' | 'xl'", default: "'md'", description: t('Height 32, 40, 48 or 64 px.', 'Yükseklik 32, 40, 48 ya da 64 px.') },
          { name: 'icon', type: 'ReactNode', description: t('An icon element (e.g. a Hugeicons icon).', 'Bir ikon öğesi (ör. Hugeicons ikonu).') },
          { name: 'iconPosition', type: "'start' | 'end'", default: "'end'", description: t('Which side the icon sits on.', 'İkonun hangi tarafta durduğu.') },
          { name: 'tint', type: 'number', default: '0.6', description: t('Clear glass only: how much tint covers the backdrop (0–1). Left out, glass with text behind it covers 0.85 and blurs by 3 px, as Card does, so the label reads.', 'Yalnız clear: renk tonunun arkayı ne kadar örttüğü (0–1). Verilmezse, arkasında yazı olan cam Card gibi 0.85 örter ve 3 px bulanıklaştırır; böylece etiket okunur.') },
          { name: 'asChild', type: 'boolean', default: 'false', description: t('Put the glass on the single child element instead of a `<button>`.', 'Camı `<button>` yerine tek çocuk öğeye koy.') },
          { name: 'pull', type: 'boolean', default: 'true', description: t('Hold and drag: the button follows the pointer a little way, stretches along the pull and swings back when let go.', 'Basılı tutup sürükle: buton imlecin peşinden biraz gelir, çekiş yönünde uzar, bırakınca yerine yaylanır.') },
          { name: '…rest', type: 'button attributes', description: t('Passed to the button: `onClick`, `disabled`, `type`, and UI SDK\'s `pendingAnnouncement` and `focusableWhenDisabled`.', 'Butona aktarılır: `onClick`, `disabled`, `type` ve UI SDK\'nın `pendingAnnouncement` ile `focusableWhenDisabled` prop\'ları.') },
        ],
      },
      h('Accessibility', 'Erişilebilirlik'),
      {
        type: 'list',
        items: [
          t('A real `<button>` (or your own element with `asChild`): focus, Enter and Space work as usual.', 'Gerçek bir `<button>` (ya da `asChild` ile kendi öğen): odak, Enter ve Space her zamanki gibi çalışır.'),
          t('The glass canvas is `aria-hidden`; only your label is announced.', 'Cam tuvali `aria-hidden`; yalnız senin etiketin okunur.'),
          t('Icon-only buttons need an `aria-label`.', 'Yalnız ikonlu butonlar `aria-label` ister.'),
        ],
      },
    ],
  },
  {
    slug: 'action-button',
    group: 'components',
    title: t('Action Button', 'Action Button'),
    name: 'GlassActionButton',
    description: t(
      'A button for one async action. Its arrow floats apart as a glass droplet; press it and the droplet melts into the body, and stays.',
      'Tek bir asenkron eylem için buton. Oku ayrı bir cam damlası olarak durur; basınca damla gövdeye karışır ve öyle kalır.',
    ),
    verb: t('Merge', 'Birleş'),
    signature: t('The arrow is a droplet: press it and it melts in for good.', 'Ok bir damla: basınca gövdeye karışır ve öyle kalır.'),
    hero: 'glass-action-button-basic',
    blocks: [
      {
        type: 'when',
        use: [
          t('One async commit whose result belongs on the button: Deploy, Publish, Add to cart, Subscribe.', 'Sonucu butonun üstünde görünmesi gereken tek bir asenkron eylem: Yayınla, Gönder, Sepete ekle, Abone ol.'),
          t('Actions that stay done: the merged "Deployed ✓" is the new state of the page.', 'Bir kez yapılınca öyle kalan eylemler: birleşmiş "Deployed ✓" sayfanın yeni durumudur.'),
        ],
        avoid: [
          t('Plain links and instant actions: use GlassButton.', 'Sıradan bağlantılar ve anlık eylemler: GlassButton kullan.'),
          t('Toggling back and forth between two states: use GlassTabs.', 'İki durum arasında gidip gelmek: GlassTabs kullan.'),
          t('More than one per screen: the droplet is the kit\'s one gooey effect, keep it special.', 'Ekran başına birden fazla: damla setin tek yapışkan efekti, özel kalsın.'),
        ],
      },
      { type: 'install', item: 'action-button' },
      {
        type: 'p',
        text: t(
          'The button itself (no second press while the action runs, the busy state, focus, a disabled `<fieldset>`) is UI SDK\'s Button, so Action Button needs `@ui-sdk/core` and `@ui-sdk/react`. The install command adds them at the exact version this was built on: UI SDK is in beta and its API may still change.',
          'Butonun kendisi (eylem sürerken ikinci basışı almaması, meşgul durumu, odak, devre dışı bir `<fieldset>`) UI SDK\'nın Button\'ıdır; bu yüzden Action Button `@ui-sdk/core` ve `@ui-sdk/react` paketlerine ihtiyaç duyar. Kurulum komutu onları, bileşenin yazıldığı tam sürümle ekler: UI SDK beta aşamasında ve API\'si hâlâ değişebilir.',
        ),
      },
      h('Usage', 'Kullanım'),
      {
        type: 'code',
        title: 'app.tsx',
        code: `import { GlassActionButton } from '@/components/liquid-glass'

<GlassActionButton
  material="tinted"
  className="bg-neutral-900 text-white"
  pendingLabel="Deploying"
  successLabel="Deployed"
  onAction={deploy} // return the promise
>
  Deploy
</GlassActionButton>`,
      },
      h('The flow', 'Akış'),
      {
        type: 'list',
        items: [
          t('**Idle.** The arrow floats apart from the body as a separate glass droplet.', '**Boşta.** Ok, gövdeden ayrı bir cam damlası olarak durur.'),
          t('**Press.** The droplet stretches back on a gooey bridge and melts into the body.', '**Bas.** Damla yapışkan bir köprüyle geri uzanır ve gövdeye karışır.'),
          t('**Pending.** One body; the label morphs to `pendingLabel` and a spinner turns where the arrow was, until the promise from `onAction` settles.', '**Bekleme.** Tek gövde; etiket `pendingLabel`\'a dönüşür ve okun yerinde bir döner simge, `onAction`\'ın döndürdüğü söz sonuçlanana dek döner.'),
          t('**Success.** Still one body: `successLabel` and a check that draws itself in. As it lands the glass swells, as if hovered and pressed at the same time, lights up from its middle as a press lights it, and stretches the label and the check with it; it lets go a moment after the label is in. It stays merged, unless you set `resetAfter`.', '**Başarı.** Hâlâ tek gövde: `successLabel` ve kendini çizen bir onay işareti. O anda cam, aynı anda hem üstüne gelinmiş hem basılmış gibi şişer, bir basışın yaktığı gibi ortasından ışır; etiketi ve onay işaretini de kendisiyle birlikte esnetir, etiket yerine geldikten bir an sonra da bırakır. `resetAfter` vermezsen öyle kalır.'),
          t('**Error.** If `onAction` throws, the droplet splits off again, `errorLabel` takes the label\'s place until the next press and `onActionError` gets the error.', '**Hata.** `onAction` hata fırlatırsa damla yeniden ayrılır, bir sonraki basışa dek etiketin yerini `errorLabel` alır ve hata `onActionError`\'a gider.'),
          t('**Start over.** Change `resetKey` and the droplet splits off again from any state. Don\'t remount the button with `key`: that snaps it back.', '**Baştan başla.** `resetKey`\'i değiştirince damla her durumdan yeniden ayrılır. Butonu `key` ile baştan kurma: o zaman birden atlar.'),
        ],
      },
      h('Examples', 'Örnekler'),
      { type: 'demo', id: 'glass-action-button-reset', title: t('Reset after success, and a failing action', 'Başarıdan sonra sıfırlama ve başarısız bir eylem') },
      {
        type: 'p',
        text: t(
          'With `resetAfter={2400}` the droplet splits off again 2.4 seconds after a success, ready for the next press. Any icon element can be the droplet with `icon`; the spinner and the check are built in.',
          '`resetAfter={2400}` ile damla, başarıdan 2,4 saniye sonra yeniden ayrılır ve bir sonraki basışa hazır olur. `icon` ile herhangi bir ikon damla olabilir; döner simge ve onay işareti hazır gelir.',
        ),
      },
      h('An action that turns the page', 'Sayfayı çeviren bir eylem'),
      {
        type: 'p',
        text: t(
          'Some actions change everything on the screen: Publish, Pay, Sign in. Give that one button `sweep`. The button shows its `pendingLabel` and its spinner for as long as the action runs; when the action succeeds the page is drawn a little towards where the wave will leave from (the top of the screen, unless `from` says otherwise), a wave of colour crosses the screen, and behind it the success has landed and the page is the next one. The button at the top of this page has it, as a ring opening from under the button (`from: \'center\'`) in four blues of its own (`colors`): press Deploy.',
          'Bazı eylemler ekrandaki her şeyi değiştirir: Yayınla, Öde, Giriş yap. O tek butona `sweep` ver. Eylem sürdükçe buton `pendingLabel`\'ını ve döner simgesini gösterir; eylem başarıyla bitince sayfa dalganın kalkacağı yere doğru (`from` başka bir şey demedikçe ekranın üstüne doğru) biraz çekilir, ekrandan bir renk dalgası geçer ve onun ardında başarı yerine oturmuş, sayfa da sıradaki sayfa olmuştur. Bu sayfanın başındaki butonda var; butonun altından açılan bir halka olarak (`from: \'center\'`) ve kendi dört mavisiyle (`colors`): Deploy\'a bas.',
        ),
      },
      {
        type: 'code',
        title: 'publish.tsx',
        code: `<GlassActionButton
  pendingLabel="Publishing"
  successLabel="Published"
  onAction={publish}                                   // what the page waits on
  sweep={{
    change: () => router.push('/published'),           // what turns the page
    from: 'top',                                       // or bottom, left, right, center
    colors: ['#cb30e0', '#ff2d55', '#ff8d28', '#ffcc00'],
  }}
>
  Publish
</GlassActionButton>`,
      },
      {
        type: 'p',
        text: t(
          'This is Sweep (`sweepPage` of `glass-sweep.ts`), called from the button: `onAction` is the work the page waits on, and `sweep.change` is what turns the page, a navigation or a state update (flushed for you). `from` and `colors` are Sweep\'s own, and default to `SWEEP`\'s; `sweep` alone, with no `change`, sends the band across the page as it is. The page is given a second and a half to lean in however soon the action is done, so keep `sweep` for an action worth that wait. An action that fails lets the page go without turning it. Where no sweep can play (reduced motion, no WebGL, no view transitions) the button behaves as it does without `sweep`, and `change` is still called. It is the same motion as glimm\'s Publish demo (glimm.dev, MIT), from which Sweep is ported.',
          'Bu, butondan çağrılan Sweep\'tir (`glass-sweep.ts` içindeki `sweepPage`): `onAction` sayfanın beklediği iştir, `sweep.change` de sayfayı çeviren şeydir; bir gezinme ya da bir durum güncellemesi (senin yerine hemen işlenir). `from` ve `colors` Sweep\'in kendi seçenekleridir, varsayılanları `SWEEP`\'ten gelir; `change` vermeden yalnızca `sweep` yazarsan bant sayfanın üstünden olduğu gibi geçer. Eylem ne kadar çabuk biterse bitsin sayfaya bükülmesi için bir buçuk saniye verilir; bu yüzden `sweep`\'i o bekleyişe değen bir eyleme sakla. Başarısız olan bir eylem sayfayı çevirmeden bırakır. Dönüşün oynayamadığı yerde (hareketi azalt açıkken, WebGL ya da görünüm geçişi yokken) buton `sweep` yokmuş gibi davranır ve `change` yine çağrılır. Hareket, Sweep\'in taşındığı glimm\'in Publish demosundaki hareketle aynıdır (glimm.dev, MIT).',
        ),
      },
      h('API reference', 'API referansı'),
      {
        type: 'props',
        rows: [
          { name: 'children', type: 'ReactNode', description: t('The idle label, and the button\'s accessible name.', 'Boştaki etiket; butonun erişilebilir adı da budur.') },
          { name: 'onAction', type: '() => unknown', description: t('Required. Runs on press; return a promise to stay pending until it settles.', 'Zorunlu. Basınca çalışır; sonuçlanana dek beklemede kalmak için bir söz (promise) döndür.') },
          { name: 'onActionError', type: '(error) => void', description: t('Called when `onAction` throws; the button returns to idle.', '`onAction` hata fırlatınca çağrılır; buton boşta durumuna döner.') },
          { name: 'pendingLabel', type: 'ReactNode', default: 'children', description: t('Label while `onAction` runs.', '`onAction` çalışırken etiket.') },
          { name: 'successLabel', type: 'ReactNode', default: 'children', description: t('Label after it succeeds.', 'Başarıdan sonraki etiket.') },
          { name: 'errorLabel', type: 'ReactNode', default: 'children', description: t('Replaces the idle label after a failure, until the next press. Say what went wrong and that a press tries again.', 'Bir hatadan sonra, bir sonraki basışa dek boştaki etiketin yerini alır. Neyin olmadığını ve bir basışın yeniden denediğini söylesin.') },
          { name: 'resetAfter', type: 'number', default: '0', description: t('Milliseconds before splitting off again after a success. `0` stays merged.', 'Başarıdan sonra yeniden ayrılmadan önceki milisaniye. `0` birleşik kalır.') },
          { name: 'resetKey', type: 'unknown', description: t('Change it to return to idle: the droplet splits off again. A running action\'s result is dropped.', 'Değiştirince buton boşta durumuna döner: damla yeniden ayrılır. Süren eylemin sonucu yok sayılır.') },
          { name: 'icon', type: 'ReactNode', default: 'arrow', description: t('The droplet\'s idle icon.', 'Damlanın boştaki ikonu.') },
          {
            name: 'sweep',
            type: 'boolean | { change?: () => unknown; from?: SweepFrom; colors?: string[] | null; tune?: Partial<typeof SWEEP> }',
            default: 'false',
            description: t(
              'Turns the page on a success: when the action is done the page is drawn a little towards where the wave will leave from, then a wave of colour crosses the screen with the success, and what `change` did, behind it. `from`, `colors` and `tune` (numbers of `SWEEP` for this turn alone) as on Sweep.',
              'Başarıyla birlikte sayfayı çevirir: eylem bitince sayfa dalganın kalkacağı yere doğru biraz çekilir, sonra ekrandan bir renk dalgası geçer; başarı ve `change`\'in yaptığı onun ardındadır. `from`, `colors` ve `tune` (yalnız bu çeviriş için `SWEEP` sayıları) Sweep\'teki gibidir.',
            ),
          },
          { name: 'material', type: "'clear' | 'tinted'", default: "'clear'", description: t('As on GlassButton.', 'GlassButton\'daki gibi.') },
          { name: 'surface', type: "'hybrid' | 'liquid' | 'frosted'", default: "'hybrid'", description: t('Which glass: `hybrid`, frosted with a bright rim, the clear `liquid` or the milky `frosted`; clear glass only. Without it, the nearest `GlassSurfaceProvider` decides, else `hybrid`, or `liquid` where you give a `tint`.', 'Hangi cam: parlak kenarlı buzlu `hybrid`, berrak `liquid` ya da sütlü `frosted`; yalnız clear cam. Verilmezse en yakın `GlassSurfaceProvider`, o da yoksa `hybrid`; `tint` verirsen `liquid`.') },
          { name: 'size', type: "'sm' | 'md' | 'lg'", default: "'md'", description: t('Height 32, 40 or 48 px.', 'Yükseklik 32, 40 ya da 48 px.') },
          { name: '…rest', type: 'UI SDK Button props', description: t('Passed to UI SDK\'s Button and on to the `<button>`: `disabled`, `focusableWhenDisabled`, `type`, `ref` and any attribute (not `onClick`: use `onAction`).', 'UI SDK\'nın Button\'ına, oradan da `<button>`\'a aktarılır: `disabled`, `focusableWhenDisabled`, `type`, `ref` ve her öznitelik (`onClick` değil: `onAction` kullan).') },
        ],
      },
      h('Accessibility', 'Erişilebilirlik'),
      {
        type: 'list',
        items: [
          t('A real `<button>`; Enter and Space run the action.', 'Gerçek bir `<button>`; Enter ve Space eylemi çalıştırır.'),
          t('Pending sets `aria-busy`, and pending or done sets `aria-disabled` instead of `disabled`, so focus stays on the button.', 'Bekleme `aria-busy` koyar; bekleme ya da bitmiş durum `disabled` yerine `aria-disabled` koyar, böylece odak butonda kalır.'),
          t('While it is pending or done a press does nothing: `onAction` does not run again and, with `type="submit"`, its form is not sent again.', 'Beklerken ya da bittiğinde basmak hiçbir şey yapmaz: `onAction` yeniden çalışmaz, `type="submit"` ise formu yeniden gönderilmez.'),
          t('A `role="status"` region announces the pending, success and error labels.', 'Bir `role="status"` bölgesi bekleme, başarı ve hata etiketlerini duyurur.'),
          t('With reduced motion the droplet and labels switch without animation, and `sweep` plays nothing: the page just turns.', 'Hareketi azalt açıksa damla ve etiketler animasyonsuz değişir, `sweep` de hiçbir şey oynatmaz: sayfa yalnızca döner.'),
        ],
      },
    ],
  },
  {
    slug: 'tabs',
    group: 'components',
    title: t('Tabs', 'Tabs'),
    name: 'GlassTabs',
    description: t('A segmented control whose selection travels as a glass lens.', 'Seçimi bir cam mercek olarak yolculuk eden bölümlü seçici.'),
    verb: t('Travel', 'Kay'),
    signature: t('The selection travels as a lens that magnifies what it passes.', 'Seçim, geçtiğini büyüten bir mercek olarak yolculuk eder.'),
    hero: 'glass-tabs-basic',
    blocks: [
      {
        type: 'when',
        use: [
          t('Switching a view or a range in place: Day / Week / Month, List / Grid.', 'Yerinde görünüm ya da aralık değiştirmek: Gün / Hafta / Ay, Liste / Izgara.'),
          t('Two to five short options.', 'İki ile beş arası kısa seçenek.'),
        ],
        avoid: [
          t('Navigating between pages: use links.', 'Sayfalar arası gezinme: bağlantı kullan.'),
          t('Long lists of options: use a select.', 'Uzun seçenek listeleri: select kullan.'),
        ],
      },
      { type: 'install', item: 'tabs' },
      {
        type: 'note',
        text: t(
          'The behaviour (one tab stop, arrow keys, a hidden radio per option for forms) comes from UI SDK\'s segmented control, so Tabs needs `@ui-sdk/core` and `@ui-sdk/react`. The install command adds them at the exact version this was built on: UI SDK is in beta and its API may still change.',
          'Davranış (tek sekme durağı, ok tuşları, formlar için her seçeneğe gizli bir radio) UI SDK\'nın segmented control\'ünden gelir; bu yüzden Tabs `@ui-sdk/core` ve `@ui-sdk/react` paketlerine ihtiyaç duyar. Kurulum komutu onları, bileşenin yazıldığı tam sürümle ekler: UI SDK beta aşamasında ve API\'si hâlâ değişebilir.',
        ),
      },
      h('Usage', 'Kullanım'),
      {
        type: 'code',
        title: 'app.tsx',
        code: `import { GlassTabs } from '@/components/liquid-glass'

const [view, setView] = useState('week')

<GlassTabs
  aria-label="Range"
  value={view}
  onValueChange={setView}
  options={[
    { value: 'day', label: 'Day' },
    { value: 'week', label: 'Week' },
  ]}
/>`,
      },
      h('Examples', 'Örnekler'),
      { type: 'demo', id: 'glass-tabs-icons', title: t('With icons', 'İkonlarla') },
      { type: 'demo', id: 'glass-tabs-vertical', title: t('Vertical', 'Dikey') },
      {
        type: 'p',
        text: t(
          '`orientation="vertical"` stacks the segments and turns the lens to drag up and down (`ArrowUp` / `ArrowDown` move between them). `GlassLens` also follows `aria-orientation="vertical"` or a vertical column of options on its own.',
          '`orientation="vertical"` bölümleri üst üste dizer ve merceği yukarı aşağı sürüklenecek biçimde döndürür (`ArrowUp` / `ArrowDown` aralarında gezer). `GlassLens` kendi başına `aria-orientation="vertical"` ya da dikey dizilmiş seçenekleri de izler.',
        ),
      },
      {
        type: 'p',
        text: t(
          'When the selection changes, the highlight leaves its option, becomes clear glass that bends the labels it passes, and settles as a flat pill again. Press and hold, and the glass opens where the press lands: on the selected option the lens opens in place; on another, glass grows out of the press while the highlight fades, and settles there when you let go. Drag it and release to choose.',
          'Seçim değişince vurgu seçeneğinden ayrılır, geçtiği etiketleri büken berrak bir cama dönüşür ve yine düz bir hap olarak oturur. Basılı tutunca cam bastığın yerde açılır: seçili seçenekte mercek yerinde açılır; başka bir seçenekte cam bastığın noktadan büyürken vurgu solar, bırakınca cam oraya oturur. Sürükleyip bırakarak da seçersin.',
        ),
      },
      h('Your own markup', 'Kendi işaretlemen'),
      {
        type: 'p',
        text: t(
          'Already have tabs (Radix Tabs, your own radio group)? Put the lens on them with `GlassLens`, which ships with GlassTabs:',
          'Zaten sekmelerin mi var (Radix Tabs, kendi radyo grubun)? Merceği GlassTabs ile birlikte gelen `GlassLens` ile onlara koy:',
        ),
      },
      {
        type: 'list',
        items: [
          t('The container is `relative isolate` and `<GlassLens value={value} />` is its first child.', 'Kap `relative isolate` olur ve `<GlassLens value={value} />` ilk çocuğudur.'),
          t('Options carry `role="radio"` or `role="tab"` (Radix Tabs works as is)', 'Seçenekler `role="radio"` ya da `role="tab"` taşır (Radix Tabs olduğu gibi çalışır)'),
          t(
            'The selected option contains the resting highlight, marked `data-glass-highlight`. Its background colour is the lens colour and its corners are the lens corners: `rounded-full` travels as a pill, `rounded-lg` as a rounded rectangle.',
            'Seçili seçenek, `data-glass-highlight` ile işaretli duran vurguyu içerir. Arka plan rengi merceğin rengi, köşeleri merceğin köşeleridir: `rounded-full` hap olarak, `rounded-lg` köşeleri yuvarlatılmış dikdörtgen olarak kayar.',
          ),
          t('Hide the highlight while the lens moves: `[[data-glass-moving]_&]:opacity-0`.', 'Mercek hareket ederken vurguyu gizle: `[[data-glass-moving]_&]:opacity-0`.'),
          t(
            'Under the lens a label reads in the selected colour, cut to the shape of the glass; give the selected label its unselected colour while the lens is away from it with `[[data-glass-traveling]_&]:…`, and leave colour transitions off the labels.',
            'Merceğin altındaki etiket, camın biçimine kesilmiş olarak seçili renkte okunur; mercek ondan uzaktayken seçili etikete `[[data-glass-traveling]_&]:…` ile seçili olmayan rengini ver, etiketlere renk geçişi koyma.',
          ),
        ],
      },
      {
        type: 'p',
        text: t(
          'Where the page has text behind the track, the track covers it and the labels turn a shade stronger, so the options read. A `bg-*` class of your own on the track turns that off.',
          'Rayın arkasında sayfanın yazısı varsa ray onu örter, etiketler bir ton koyulaşır; böylece seçenekler okunur. Raya kendi `bg-*` sınıfını verirsen bu kapanır.',
        ),
      },
      h('API reference', 'API referansı'),
      {
        type: 'props',
        rows: [
          { name: 'options', type: '{ value, label, icon?, aria-label? }[]', description: t('The segments.', 'Bölümler.') },
          { name: 'value', type: 'string | null', description: t('Selected value (controlled).', 'Seçili değer (kontrollü).') },
          { name: 'onValueChange', type: '(value) => void', description: t('Called with the new value.', 'Yeni değerle çağrılır.') },
          { name: 'aria-label', type: 'string', description: t('Required: names the group for screen readers.', 'Zorunlu: grubu ekran okuyuculara adlandırır.') },
          { name: 'name', type: 'string', description: t('Submits the selected value under this name with the form around it.', 'Seçili değeri, çevresindeki formla bu adla gönderir.') },
          { name: 'size', type: "'sm' | 'md' | 'lg'", default: "'md'", description: t('Segment height 28, 32 or 40 px.', 'Bölüm yüksekliği 28, 32 ya da 40 px.') },
          { name: 'surface', type: "'hybrid' | 'liquid' | 'frosted'", default: "'hybrid'", description: t('Which glass: `hybrid`, frosted with a bright rim, the clear `liquid` or the milky `frosted`; `hybrid` and `frosted` make the track glass too. Without it, the nearest `GlassSurfaceProvider` decides, else `hybrid`, or `liquid` where you colour it with your own classes.', 'Hangi cam: parlak kenarlı buzlu `hybrid`, berrak `liquid` ya da sütlü `frosted`; `hybrid` ve `frosted` rayı da cam yapar. Verilmezse en yakın `GlassSurfaceProvider`, o da yoksa `hybrid`; kendi sınıflarınla renklendirirsen `liquid`.') },
          { name: 'orientation', type: "'horizontal' | 'vertical'", default: "'horizontal'", description: t('Side by side or stacked.', 'Yan yana ya da üst üste.') },
          { name: 'highlightClassName', type: 'string', default: "'bg-white dark:bg-neutral-700'", description: t('Classes of the resting pill; its background is the lens colour.', 'Duran hapın sınıfları; arka planı merceğin rengidir.') },
          { name: 'GlassLens value', type: 'string | number | null', description: t('Your own markup: the selected value; any change moves the lens.', 'Kendi işaretlemen: seçili değer; her değişiklik merceği taşır.') },
          { name: 'GlassLens orientation', type: "'horizontal' | 'vertical'", description: t("Drag axis. Omit to follow `aria-orientation` or the options' layout.", 'Sürükleme ekseni. Verilmezse `aria-orientation` ya da seçeneklerin düzenini izler.') },
          { name: 'GlassLens disabled', type: 'boolean', default: 'false', description: t('No lens; the highlight simply jumps.', 'Mercek yok; vurgu doğrudan yer değiştirir.') },
        ],
      },
      h('Accessibility', 'Erişilebilirlik'),
      {
        type: 'list',
        items: [
          t('Radiogroup pattern: one tab stop, arrow keys move the selection.', 'Radiogroup kalıbı: tek sekme durağı, ok tuşları seçimi taşır.'),
          t('Icon-only options take an `aria-label` each.', 'Yalnız ikonlu seçenekler kendi `aria-label`\'ını alır.'),
          t('With reduced motion the pill simply jumps.', 'Hareketi azalt açıksa hap doğrudan yer değiştirir.'),
        ],
      },
    ],
  },
  {
    slug: 'tab-bar',
    group: 'components',
    title: t('Tab Bar', 'Tab Bar'),
    name: 'GlassTabBar',
    description: t('A floating bar of glass for the main sections of an app.', 'Bir uygulamanın ana bölümleri için yüzen bir cam çubuk.'),
    verb: t('Navigate', 'Gezin'),
    signature: t('Drag the selection past either end and the bar stretches after you, then springs back.', 'Seçimi iki uçtan birinin ötesine sürükle: çubuk peşinden esner, sonra geri yaylanır.'),
    hero: 'glass-tab-bar-basic',
    blocks: [
      {
        type: 'when',
        use: [
          t('The main sections of an app, always in reach: Home, Library, Saved, Profile.', 'Bir uygulamanın hep el altında duran ana bölümleri: Ana Sayfa, Kitaplık, Kaydedilenler, Profil.'),
          t('Two to five sections, each with an icon and one short word.', 'İki ile beş arası bölüm, her biri bir ikon ve tek kısa sözcükle.'),
        ],
        avoid: [
          t('Switching a view or a range inside one section: use `GlassTabs`.', 'Tek bir bölümün içinde görünüm ya da aralık değiştirmek: `GlassTabs` kullan.'),
          t('Actions such as New or Share: use `GlassButtonGroup`.', 'Yeni ya da Paylaş gibi eylemler: `GlassButtonGroup` kullan.'),
        ],
      },
      { type: 'install', item: 'tab-bar' },
      {
        type: 'note',
        text: t(
          'The behaviour (one tab stop, arrow keys, each tab tied to its panel) comes from UI SDK\'s Tabs, so Tab Bar needs `@ui-sdk/core` and `@ui-sdk/react`. The install command adds them at the exact version this was built on: UI SDK is in beta and its API may still change.',
          'Davranış (tek sekme durağı, ok tuşları, her sekmenin kendi paneline bağlı olması) UI SDK\'nın Tabs\'ından gelir; bu yüzden Tab Bar `@ui-sdk/core` ve `@ui-sdk/react` paketlerine ihtiyaç duyar. Kurulum komutu onları, bileşenin yazıldığı tam sürümle ekler: UI SDK beta aşamasında ve API\'si hâlâ değişebilir.',
        ),
      },
      h('Usage', 'Kullanım'),
      {
        type: 'code',
        title: 'app.tsx',
        code: `import { GlassTabBar, GlassTabBarPanel } from '@/components/liquid-glass/glass-tab-bar'

const [tab, setTab] = useState('home')

<GlassTabBar
  aria-label="Sections"
  value={tab}
  onValueChange={setTab}
  items={[
    { value: 'home', label: 'Home', icon: <HomeIcon /> },
    { value: 'saved', label: 'Saved', icon: <HeartIcon /> },
  ]}
  className="fixed bottom-6 left-1/2 -translate-x-1/2"
>
  <GlassTabBarPanel value="home">…</GlassTabBarPanel>
  <GlassTabBarPanel value="saved">…</GlassTabBarPanel>
</GlassTabBar>`,
      },
      h('Motion', 'Hareket'),
      {
        type: 'p',
        text: t(
          'Press a tab and the selection comes to it and lifts into a lens that magnifies the icon and its word in the selected colour. Drag, and the lens follows, longer and thinner while it speeds up; let go, and it lands on the tab under the pointer. The bar swells a little under the press and lights up from where it landed, as a button does but more softly. Dragged past an end it stretches after the pointer, ever more slowly, and springs back when you let go. The arrow keys slide the selection without lifting it.',
          'Bir sekmeye bas: seçim ona gelir ve ikonu ile sözcüğünü seçili renkte büyüten bir merceğe dönüşerek kalkar. Sürükleyince mercek peşinden gelir, hızlanırken uzayıp incelir; bırakınca işaretçinin altındaki sekmeye oturur. Çubuk basışın altında hafifçe şişer ve basılan yerden, bir buton gibi ama daha hafif ışıklanır. Bir ucun ötesine sürüklenince işaretçinin peşinden gitgide yavaşlayarak esner, bırakınca geri yaylanır. Ok tuşları seçimi kaldırmadan kaydırır.',
        ),
      },
      {
        type: 'p',
        text: t(
          'The motion, its numbers and the way the lens bends the bar are those of the tab bar in moerat\'s Liquid Glass (`unzoid/liquid-glass` on GitHub, MIT), taken from its source, and so is the light of its `frosted` lens. The bar\'s glass and the `liquid` lens are this kit\'s own.',
          'Hareket, sayıları ve merceğin çubuğu kırma biçimi moerat\'ın Liquid Glass\'ındaki tab bar\'a ait (GitHub\'da `unzoid/liquid-glass`, MIT); kaynağından alındı; `frosted` merceğinin ışığı da öyle. Çubuğun camı ve `liquid` mercek bu kitin kendisinin.',
        ),
      },
      h('The lens', 'Mercek'),
      {
        type: 'p',
        text: t(
          'The lens has two glasses. `frosted`, the default, is lit from above like the bar, with a fine line and a soft shadow round it. `lens="liquid"` is the kit\'s own clear glass, with a bright rim. A bar with `surface="liquid"` lifts the `liquid` lens unless you say otherwise.',
          'Merceğin iki camı var. Varsayılan `frosted`, çubuk gibi yukarıdan ışık alır; çevresinde ince bir çizgi ve yumuşak bir gölge vardır. `lens="liquid"` kitin kendi berrak camıdır, kenarı parlaktır. `surface="liquid"` verilen çubuk, sen başka bir şey demedikçe `liquid` merceği kaldırır.',
        ),
      },
      { type: 'demo', id: 'glass-tab-bar-lens', title: t('Two lenses', 'İki mercek') },
      h('Placing it', 'Yerleştirmek'),
      {
        type: 'p',
        text: t(
          'The panels come before the bar in the page, and `className` places the bar: pinned to the bottom of the window, or `absolute` in a frame of your own. Each tab asks for 86 px and they share less evenly, so five fill a phone. Leave the last row of a panel room to scroll clear of the bar.',
          'Paneller sayfada çubuktan önce gelir, çubuğu `className` yerleştirir: pencerenin altına sabit ya da kendi çerçevenin içinde `absolute`. Her sekme 86 px ister, yer azsa eşit paylaşırlar; beş sekme bir telefonu doldurur. Bir panelin son satırına, çubuğun üstüne çıkana dek kayacak yer bırak.',
        ),
      },
      h('API reference', 'API referansı'),
      {
        type: 'props',
        rows: [
          { name: 'items', type: '{ value, label, icon, disabled? }[]', description: t('The sections, in order. Icons are drawn at 28 px.', 'Bölümler, sırasıyla. İkonlar 28 px çizilir.') },
          { name: 'value', type: 'string', description: t('Selected section (controlled).', 'Seçili bölüm (kontrollü).') },
          { name: 'defaultValue', type: 'string', default: 'items[0].value', description: t('Where to start when the bar keeps its own value.', 'Değeri çubuk kendi tutuyorsa nereden başlayacağı.') },
          { name: 'onValueChange', type: '(value) => void', description: t('Called with the new value, when the press is let go.', 'Basış bırakılınca yeni değerle çağrılır.') },
          { name: 'aria-label', type: 'string', description: t('Required: names the bar for screen readers.', 'Zorunlu: çubuğu ekran okuyuculara adlandırır.') },
          { name: 'surface', type: "'hybrid' | 'liquid' | 'frosted'", default: "'hybrid'", description: t('Which glass: `hybrid`, frosted with a bright rim, the clear `liquid` or the milky `frosted`. Without it, the nearest `GlassSurfaceProvider` decides, else `hybrid`, or `liquid` where you give `tint`, `blur` or `optics`.', 'Hangi cam: parlak kenarlı buzlu `hybrid`, berrak `liquid` ya da sütlü `frosted`. Verilmezse en yakın `GlassSurfaceProvider`, o da yoksa `hybrid`; `tint`, `blur` ya da `optics` verirsen `liquid`.') },
          { name: 'lens', type: "'frosted' | 'liquid'", default: "'frosted'", description: t('The glass of the lens the selection lifts into. On a `liquid` bar the default is `liquid`.', 'Seçimin dönüştüğü merceğin camı. `liquid` bir çubukta varsayılan `liquid`\'dir.') },
          { name: 'tint', type: 'number', default: '0.6', description: t('How much of the glass\'s own colour covers what is behind the bar (0–1). With neither this nor `blur`, a bar over text covers 0.85 and blurs by 3 px, as Card does.', 'Camın kendi renginin çubuğun arkasını ne kadar örttüğü (0–1). Ne bu ne `blur` verilirse, yazının üstündeki çubuk Card gibi 0.85 örter ve 3 px bulanıklaştırır.') },
          { name: 'blur', type: 'number', default: '0', description: t('How much the bar frosts what is behind it, in px.', 'Çubuğun arkasını ne kadar buzladığı, px.') },
          { name: 'live', type: 'boolean', default: 'false', description: t('Read the page on every frame, for something that moves behind the bar by itself.', 'Çubuğun arkasında kendi kendine hareket eden bir şey varsa sayfayı her karede okur.') },
          { name: 'optics', type: 'GlassOptics', description: t('Fine-tuning of the bar\'s glass.', 'Çubuğun camı için ince ayar.') },
          { name: 'className / style', type: 'string / CSSProperties', description: t('Places and sizes the bar. `--tab-bar-accent` is the selected tab\'s colour (default: a deep blue, light on a dark page, that reads on the glass).', 'Çubuğu yerleştirir ve boyutlandırır. `--tab-bar-accent` seçili sekmenin rengidir (varsayılan: camın üstünde okunan koyu bir mavi, koyu sayfada açık mavi).') },
          { name: 'GlassTabBarPanel value', type: 'string', description: t('The section this content belongs to.', 'Bu içeriğin ait olduğu bölüm.') },
          { name: 'GlassTabBarPanel keepMounted', type: 'boolean', default: 'true', description: t('Keeps the section\'s state while another is shown.', 'Başka bir bölüm gösterilirken bölümün durumunu korur.') },
        ],
      },
      h('Accessibility', 'Erişilebilirlik'),
      {
        type: 'list',
        items: [
          t('Tabs pattern: one tab stop, the arrow keys, Home and End move the selection, and each tab names its panel.', 'Tabs kalıbı: tek sekme durağı; ok tuşları, Home ve End seçimi taşır; her sekme panelini adlandırır.'),
          t('Every tab has a visible word; its icon is hidden from screen readers.', 'Her sekmenin görünen bir sözcüğü var; ikonu ekran okuyuculardan gizlidir.'),
          t('With reduced motion, or without WebGL2, the selection simply jumps.', 'Hareketi azalt açıksa ya da WebGL2 yoksa seçim doğrudan yer değiştirir.'),
        ],
      },
    ],
  },
  {
    slug: 'badge',
    group: 'components',
    title: t('Badge', 'Badge'),
    name: 'GlassBadge',
    description: t('A small glass badge with its text flowing through the lens.', 'İçinden yazısı akan küçük bir cam rozet.'),
    verb: t('Flow', 'Ak'),
    signature: t('Text flows through the glass; the rim bends each letter.', 'Yazı camın içinden akar; kenar her harfi büker.'),
    hero: 'glass-badge-basic',
    blocks: [
      {
        type: 'when',
        use: [t('One short word on a card or a tab: New, Beta, Live.', 'Bir kartta ya da sekmede tek kısa kelime: Yeni, Beta, Canlı.')],
        avoid: [
          t('Counts or status that must be read at a glance: the text is moving.', 'Bir bakışta okunması gereken sayı ya da durum: yazı hareket ediyor.'),
          t('Several on one screen: the motion competes.', 'Bir ekranda birkaç tane: hareketler yarışır.'),
        ],
      },
      { type: 'install', item: 'badge' },
      h('Usage', 'Kullanım'),
      {
        type: 'code',
        title: 'app.tsx',
        code: `import { GlassBadge } from '@/components/liquid-glass'

<div className="relative">
  <Card />
  <GlassBadge className="absolute -top-2 -right-2">New</GlassBadge>
</div>`,
      },
      h('Behaviour', 'Davranış'),
      {
        type: 'p',
        text: t(
          'The text is drawn beneath the glass, so the rim bends the letters as they pass. Whatever sits behind the badge shows through, softly blurred. Hovering the badge\'s positioned parent speeds the flow up. Colour it with `bg-*` and `text-*`. With `tint` at 0.6 or below the glass counts as clear, and its rim mirrors the colours around it.',
          'Yazı camın altında çizilir; kenar, geçen harfleri büker. Rozetin arkasındaki her şey yumuşakça bulanık görünür. Rozetin konumlu atasının üstüne gelince akış hızlanır. `bg-*` ve `text-*` ile renklendir. `tint` 0.6 ya da altındayken cam şeffaf sayılır ve kenarı çevresindeki renkleri yansıtır.',
        ),
      },
      h('Examples', 'Örnekler'),
      { type: 'demo', id: 'glass-badge-colors', title: t('Your colours', 'Kendi renklerin') },
      {
        type: 'p',
        text: t(
          'The badge takes its colour from its own classes: `bg-*` is the glass, `text-*` the text that flows through it, and `dotColor` the square between repeats. Hover speeds up only the badge whose positioned parent is under the pointer.',
          'Rozet rengini kendi sınıflarından alır: `bg-*` camın, `text-*` içinden akan yazının, `dotColor` ise tekrarlar arasındaki karenin rengidir. İmleç hangi konumlu atanın üstündeyse yalnız onun rozeti hızlanır.',
        ),
      },
      { type: 'demo', id: 'glass-badge-palette', title: t('A palette', 'Bir palet') },
      {
        type: 'p',
        text: t(
          'Any `bg-*` works as the glass. Pair it with a `text-*` that reads on it (dark text on amber, white on the rest) and a `dotColor` a shade away from the text. They sit side by side here only to compare: in a product, keep to one badge per view.',
          'Her `bg-*` cam rengi olur. Yanına üstünde okunan bir `text-*` (amberde koyu, diğerlerinde beyaz yazı) ve yazıdan bir ton farklı bir `dotColor` koy. Burada yalnız karşılaştırmak için yan yanalar: üründe ekran başına tek rozet kullan.',
        ),
      },
      { type: 'demo', id: 'glass-badge-product', title: t('On a product, for a sale', 'Bir ürünün üstünde, indirim için') },
      {
        type: 'p',
        text: t(
          'A rose badge hangs off the corner of the cover. Half of it is over the yellow and half over the page, so the glass shows both.',
          'Gül rengi bir rozet kapağın köşesinden taşar. Yarısı sarının, yarısı sayfanın üstündedir; cam ikisini de gösterir.',
        ),
      },
      { type: 'demo', id: 'glass-badge-dock', title: t('On a dock item', 'Bir dock öğesinin üstünde') },
      {
        type: 'p',
        text: t(
          'Put the badge inside the button and give the button `relative`: the orange badge then speeds up when that item is hovered, not the whole dock.',
          'Rozeti düğmenin içine koy ve düğmeye `relative` ver: turuncu rozet o zaman bütün dock\'ta değil, yalnız o öğenin üstüne gelince hızlanır.',
        ),
      },
      { type: 'demo', id: 'glass-badge-tint', title: t('Clearer glass over colour', 'Rengin üstünde daha berrak cam') },
      {
        type: 'p',
        text: t(
          '`tint` is how much of the badge colour covers what is behind it. At the default `0.82` the badge reads as a solid colour; lower it over a colourful backdrop and the backdrop shows in the glass, softly blurred. `speed` is the pace at rest, in loops per second. The badge is 64 px wide by default: widen it with a `w-*` class for a longer word.',
          '`tint`, rozet renginin arkasında kalanı ne kadar örttüğüdür. Varsayılan `0.82` değerinde rozet düz bir renk gibi okunur; renkli bir zeminde düşürürsen zemin camın içinde yumuşakça bulanık görünür. `speed`, dururkenki hızdır (saniyedeki tur sayısı). Rozet varsayılan olarak 64 px genişliğindedir: daha uzun bir kelime için `w-*` sınıfıyla genişlet.',
        ),
      },
      { type: 'demo', id: 'glass-badge-inline', title: t('Inline, next to a label', 'Satır içinde, bir etiketin yanında') },
      {
        type: 'p',
        text: t(
          'Without a position class the badge sits in the line like any inline element. Give the row `relative` so the hover that speeds the text up belongs to that row.',
          'Konum sınıfı vermezsen rozet, satır içi herhangi bir öğe gibi satırda durur. Yazıyı hızlandıran hover o satıra ait olsun diye satıra `relative` ver.',
        ),
      },
      h('API reference', 'API referansı'),
      {
        type: 'props',
        rows: [
          { name: 'children', type: 'string', description: t('The text: one short word.', 'Yazı: tek kısa kelime.') },
          { name: 'dotColor', type: 'string', default: 'currentColor', description: t('Separator colour between repeats.', 'Tekrarlar arasındaki ayracın rengi.') },
          { name: 'speed', type: 'number', default: '0.4', description: t('Loops per second at rest.', 'Dururken saniyedeki tur sayısı.') },
          { name: 'tint', type: 'number', default: '0.82', description: t('Opacity of the badge colour over the backdrop.', 'Rozet renginin arka plan üzerindeki opaklığı.') },
          { name: 'className', type: 'string', description: t('Position and colour (`bg-*`, `text-*`).', 'Konum ve renk (`bg-*`, `text-*`).') },
        ],
      },
      h('Accessibility', 'Erişilebilirlik'),
      {
        type: 'list',
        items: [
          t('The text is announced once, not as a loop.', 'Yazı döngü olarak değil, bir kez okunur.'),
          t('With reduced motion the text stands still, centred.', 'Hareketi azalt açıksa yazı ortada durur.'),
        ],
      },
    ],
  },
  {
    slug: 'slide-to-confirm',
    group: 'components',
    title: t('Slide to Confirm', 'Slide to Confirm'),
    name: 'GlassSlideToConfirm',
    description: t(
      'A slide-to-confirm track. Drag its glass thumb to the end to run one deliberate action; let go early and it springs back.',
      'Kaydırarak onaylama rayı. Cam topuzu sona kadar sürükleyince tek bir bilinçli eylem çalışır; erken bırakırsan geri yaylanır.',
    ),
    verb: t('Drag', 'Sürükle'),
    signature: t('Drag the glass thumb to the end to confirm.', 'Cam topuzu sona kadar sürükle, onaylansın.'),
    hero: 'glass-slide-to-confirm-mirror',
    blocks: [
      {
        type: 'when',
        use: [
          t('A routine action a stray tap must not trigger: send money, pay, unlock, start a shift.', 'Yanlışlıkla dokunuşun tetiklememesi gereken sıradan bir eylem: para gönder, öde, kilidi aç, vardiyayı başlat.'),
          t('Phone-first surfaces, where a deliberate horizontal gesture replaces a confirm dialog.', 'Bilinçli bir yatay hareketin onay penceresinin yerini aldığı, önce telefon için tasarlanan yüzeyler.'),
        ],
        avoid: [
          t('Easily undone actions: use GlassButton.', 'Kolayca geri alınan eylemler: GlassButton kullan.'),
          t('An async action a single press may start: use GlassActionButton.', 'Tek basışla başlayabilecek asenkron bir eylem: GlassActionButton kullan.'),
          t('Consequences people must read first: use a dialog.', 'Önce okunması gereken sonuçlar: bir onay penceresi kullan.'),
        ],
      },
      { type: 'install', item: 'slide-to-confirm' },
      {
        type: 'p',
        text: t(
          'The behaviour (the native range input that takes the focus, the arrow keys, a screen reader\'s own gestures, ARIA) comes from UI SDK\'s Slider, so Slide to Confirm needs `@ui-sdk/core` and `@ui-sdk/react`. The install command adds them at the exact version this was built on: UI SDK is in beta and its API may still change.',
          'Davranış (odağı alan yerel range input, ok tuşları, ekran okuyucunun kendi hareketleri, ARIA) UI SDK\'nın Slider\'ından gelir; bu yüzden Slide to Confirm `@ui-sdk/core` ve `@ui-sdk/react` paketlerine ihtiyaç duyar. Kurulum komutu onları, bileşenin yazıldığı tam sürümle ekler: UI SDK beta aşamasında ve API\'si hâlâ değişebilir.',
        ),
      },
      h('Usage', 'Kullanım'),
      {
        type: 'code',
        title: 'app.tsx',
        code: `import { GlassSlideToConfirm } from '@/components/liquid-glass'

<GlassSlideToConfirm
  pendingLabel="Sending"
  successLabel="Sent"
  errorLabel="Not sent, slide to retry"
  onConfirm={send} // return the promise
>
  Slide to send $240
</GlassSlideToConfirm>`,
      },
      h('The flow', 'Akış'),
      {
        type: 'list',
        items: [
          t('**Idle.** The thumb rests at the start as clear glass; the instruction is written in the track, dim, and a band of light keeps crossing it (`shimmer`).', '**Boşta.** Topuz başta berrak cam olarak durur; yönerge rayın içinde soluk yazar ve üzerinden sürekli bir ışık bandı geçer (`shimmer`).'),
          t('**Drag.** The thumb turns to clear glass and bends the fill and the label it passes; its chevron stays in place, in the fill\'s text colour. It stays round while held, and speed stretches it along its travel. The fill trails a moment behind, joined to the thumb by a bridge that thins as they pull apart, and the track and the fill swell around the thumb like a membrane. Pushed against the start the wall gives a little, and the thumb stays round there.', '**Sürükle.** Topuz berrak cama dönüşür, geçtiği dolguyu ve etiketi büker; oku yerinde kalır ve dolgunun yazı rengini alır. Tutulurken yuvarlak kalır, hız onu gittiği yönde uzatır. Dolgu bir an geriden gelir; topuza, aralarındaki mesafe açıldıkça incelen bir köprüyle bağlıdır. Ray ve dolgu da topuzun çevresinde bir zar gibi şişer. Başa doğru itilince duvar biraz esner; topuz orada da yuvarlak kalır.'),
          t('**Let go early.** Below `threshold` the thumb springs back; the fill\'s tail follows and is absorbed after it.', '**Erken bırak.** `threshold` altında topuz geri yaylanır; dolgunun kuyruğu arkasından gelir ve emilir.'),
          t('**The end.** A thumb carried to the end confirms there, without waiting for the finger to lift.', '**Son.** Sona kadar götürülen topuz orada onaylanır; parmağın kalkmasını beklemez.'),
          t('**Pending.** Past the threshold the thumb lands at the end, the track draws in to a ring around it and `pendingLabel` appears beside it while a spinner takes the chevron\'s place, until the promise from `onConfirm` settles.', '**Bekleme.** Eşiği geçince topuz sona oturur, ray onun çevresinde bir halkaya çekilir ve `pendingLabel` yanında belirir, okun yerini bir döner simge alır; `onConfirm`\'in döndürdüğü söz sonuçlanana dek.'),
          t('**Success.** The white glass takes the fill\'s colour and the chevron\'s stroke bends into a check, beside `successLabel`; the thumb swells and settles as the check appears. It stays confirmed, unless you set `resetAfter`: then the track opens first, `successLabel` leaving with its edge, and the thumb flies home after it, squashing a little as it lands against the start.', '**Başarı.** Beyaz cam dolgunun rengine bürünür, okun çizgisi `successLabel`\'ın yanında bir onay işaretine bükülür; işaret belirirken topuz büyüyüp yerine oturur. `resetAfter` vermezsen onaylı kalır; verirsen önce ray açılır ve `successLabel` onun kenarıyla birlikte çekilir, topuz ardından hızla başa döner ve başa çarparken hafifçe ezilir.'),
          t('**Error.** If `onConfirm` throws, the track opens again, the thumb returns and `errorLabel` replaces the instruction until the next slide.', '**Hata.** `onConfirm` hata fırlatırsa ray yeniden açılır, topuz geri döner ve `errorLabel` bir sonraki sürüklemeye dek yönergenin yerini alır.'),
        ],
      },
      h('Examples', 'Örnekler'),
      { type: 'demo', id: 'glass-slide-to-confirm-compact', title: t('A fill, and an action that takes a moment', 'Dolgulu ray ve biraz süren bir eylem') },
      {
        type: 'p',
        text: t(
          '`fill={false}` leaves the track bare: the thumb pulls no fill behind it and bends the label alone, its icon dark on a light page and white on a dark one; `fillClassName` then colours only the success. `mirror` lets the held thumb\'s rim mirror the page around the track, so a colourful neighbour (the orange button in the preview at the top of this page) lights the rim that faces it, and the icon inside glows. Both are off unless you ask: the thumb mirrors only while it is clear, never at rest.',
          '`fill={false}` rayı dolgusuz bırakır: topuz arkasından dolgu çekmez, yalnızca etiketi büker; ikonu açık sayfada koyu, koyu sayfada beyazdır. `fillClassName` o zaman yalnızca başarı rengini belirler. `mirror`, tutulan topuzun kenarının rayın çevresindeki sayfayı yansıtmasını sağlar; renkli bir komşu (sayfanın başındaki önizlemede turuncu buton) kendisine bakan kenarı aydınlatır, içindeki ikon da ışıldar. İkisi de sen istemedikçe kapalıdır: topuz yalnızca berrakken yansıtır, dururken asla.',
        ),
      },
      {
        type: 'p',
        text: t(
          'Colour the fill with `fillClassName`: its `bg-*` is the fill, its `text-*` is the label written on it, and the thumb\'s icon while the glass is clear. At rest the thumb is clear glass, its icon dark on a light page and white on a dark one; while the action runs it is white (a flat white disc without WebGL2). The control fills its container, so set the width on a parent or with `className`.',
          'Dolguyu `fillClassName` ile renklendir: `bg-*` dolgunun rengi, `text-*` ise üstüne yazılan etiketin ve cam berrakken topuzdaki ikonun rengidir. Topuz dururken berrak camdır, ikonu açık sayfada koyu, koyu sayfada beyazdır; eylem çalışırken beyaz cam olur (WebGL2 yoksa düz beyaz bir disk). Bileşen kabını doldurur; genişliği bir üst öğede ya da `className` ile ver.',
        ),
      },
      h('API reference', 'API referansı'),
      {
        type: 'props',
        rows: [
          { name: 'children', type: 'string', description: t('The instruction in the track, and the slider\'s accessible name.', 'Raydaki yönerge; kaydırıcının erişilebilir adı da budur.') },
          { name: 'onConfirm', type: '() => unknown', description: t('Required. Runs once the thumb reaches the end; return a promise to stay pending until it settles.', 'Zorunlu. Topuz sona varınca bir kez çalışır; sonuçlanana dek beklemede kalmak için bir söz (promise) döndür.') },
          { name: 'onConfirmError', type: '(error) => void', description: t('Called when `onConfirm` throws; the thumb springs back.', '`onConfirm` hata fırlatınca çağrılır; topuz geri yaylanır.') },
          { name: 'pendingLabel', type: 'string', description: t('Written beside the spinner while `onConfirm` runs.', '`onConfirm` çalışırken döner simgenin yanında yazar.') },
          { name: 'successLabel', type: 'string', description: t('Written beside the check after it succeeds.', 'Başarıdan sonra onay işaretinin yanında yazar.') },
          { name: 'errorLabel', type: 'string', description: t('Replaces the instruction after a failure, until the next slide.', 'Hatadan sonra, bir sonraki sürüklemeye dek yönergenin yerini alır.') },
          { name: 'threshold', type: 'number', default: '0.9', description: t('Share of the track the thumb must pass before letting go confirms. The end itself confirms without letting go.', 'Bırakınca onaylanması için topuzun geçmesi gereken ray payı. Sonun kendisi, bırakmayı beklemeden onaylar.') },
          { name: 'resetAfter', type: 'number', default: '0', description: t('Milliseconds after a success before the track opens again. `0` stays confirmed.', 'Başarıdan sonra rayın yeniden açılmasından önceki milisaniye. `0` onaylı kalır.') },
          { name: 'hint', type: 'boolean', default: 'true', description: t('Nudges the thumb every few seconds until it has been touched. Off with reduced motion.', 'Dokunulana dek topuzu birkaç saniyede bir hafifçe iter. Hareketi azalt açıksa kapalıdır.') },
          { name: 'shimmer', type: 'boolean', default: 'true', description: t('The label is dim and a band of light crosses it, at rest and while the thumb is dragged. `false` leaves the label plain. Off with reduced motion.', 'Etiket soluk durur ve üzerinden bir ışık bandı geçer; dururken de, topuz sürüklenirken de. `false` etiketi düz bırakır. Hareketi azalt açıksa kapalıdır.') },
          { name: 'icon', type: 'ReactNode', default: 'chevron', description: t('The thumb\'s idle icon.', 'Topuzun boştaki ikonu.') },
          { name: 'size', type: "'sm' | 'md' | 'lg' | 'xl'", default: "'md'", description: t('Track height 40, 48, 56 or 96 px.', 'Ray yüksekliği 40, 48, 56 ya da 96 px.') },
          { name: 'fillClassName', type: 'string', default: "'bg-[#3291FF] text-white'", description: t('Classes of the fill: its colour and the colour of the text on it.', 'Dolgunun sınıfları: rengi ve üstündeki yazının rengi.') },
          { name: 'fill', type: 'boolean', default: 'true', description: t('`false` leaves the track bare: no fill behind the thumb; `fillClassName` colours the success alone.', '`false` rayı dolgusuz bırakır: topuzun arkasında dolgu olmaz; `fillClassName` yalnızca başarıyı renklendirir.') },
          { name: 'mirror', type: 'boolean', default: 'false', description: t('The held thumb\'s rim mirrors the page around the track: a colourful neighbour lights the rim that faces it, and the icon glows.', 'Tutulan topuzun kenarı rayın çevresindeki sayfayı yansıtır: renkli bir komşu kendisine bakan kenarı aydınlatır, ikon da ışıldar.') },
          { name: 'disabled', type: 'boolean', default: 'false', description: t('Dims the control and ignores pointer and keyboard.', 'Bileşeni soluklaştırır; imleç ve klavyeyi yok sayar.') },
          { name: 'className', type: 'string', description: t('Width and position of the track.', 'Rayın genişliği ve konumu.') },
        ],
      },
      h('Accessibility', 'Erişilebilirlik'),
      {
        type: 'list',
        items: [
          t('A native range input named by the instruction, over the whole track: a phone\'s screen reader finds it anywhere on it and moves it with its own gestures. Its value is where the slide was sent: a step, the end, or back at the start.', 'Adını yönergeden alan, rayın tamamını kaplayan yerel bir range input: telefonun ekran okuyucusu onu rayın her yerinde bulur ve kendi hareketleriyle oynatır. Değeri kaydırmanın gönderildiği yerdir: bir adım, son ya da yeniden baş.'),
          t('Arrow keys move the thumb in tenths, Page Up and Page Down in fifths, Home returns it and End confirms. Holding Space or Enter glides it to the end; letting go early springs it back.', 'Ok tuşları topuzu onda bir, Page Up ve Page Down beşte bir oynatır; Home geri döndürür, End onaylar. Space ya da Enter basılı tutulunca topuz sona süzülür; erken bırakılırsa geri yaylanır.'),
          t('A `role="status"` region announces the pending, success and error labels. While pending or confirmed the slider keeps the focus and is `aria-readonly`.', 'Bir `role="status"` bölgesi bekleme, başarı ve hata etiketlerini duyurur. Beklemede ya da onaylıyken kaydırıcı odağı korur ve `aria-readonly` olur.'),
          t('Success is never colour alone: the chevron becomes a check and the label is written beside it.', 'Başarı yalnız renkle anlatılmaz: ok onay işaretine dönüşür ve etiket yanına yazılır.'),
          t('Vertical page scroll still works over the control on touch. With reduced motion each state shows at once.', 'Dokunmatik ekranda bileşenin üstünde dikey kaydırma çalışmaya devam eder. Hareketi azalt açıksa her durum anında gösterilir.'),
        ],
      },
    ],
  },
  {
    slug: 'card',
    group: 'components',
    title: t('Card', 'Card'),
    name: 'GlassCard',
    description: t(
      'A card made of glass, frosted or clear. Your content sits on it, and the glass answers what lies behind so the text stays readable.',
      'Buzlu ya da berrak camdan bir kart. İçeriğin üstünde durur; cam arkasındakine göre kendini ayarlar, yazı okunur kalır.',
    ),
    verb: t('Hold', 'Tut'),
    signature: t('Holds your content; its rim bends what slides behind.', 'İçeriğini tutar; kenarı arkasından kayanı büker.'),
    hero: 'glass-card-basic',
    blocks: [
      h('Playground', 'Dene'),
      { type: 'playground' },
      {
        type: 'when',
        use: [
          t('A small surface of content over colour, imagery or motion: a widget, a now-playing card, a summary.', 'Renk, görsel ya da hareket üstünde küçük bir içerik yüzeyi: bir widget, çalan parça kartı, bir özet.'),
          t('One or two cards, where what is behind them is part of the design.', 'Arkalarında kalanın tasarımın parçası olduğu bir ya da iki kart.'),
        ],
        avoid: [
          t('Long text and forms: the backdrop shows through. Use a plain card.', 'Uzun metin ve formlar: arka plan görünür. Sade bir kart kullan.'),
          t('A card on a flat background: there is nothing to bend.', 'Düz bir zemindeki kart: bükülecek bir şey yok.'),
          t('One clickable action: use GlassButton.', 'Tıklanan tek bir eylem: GlassButton kullan.'),
        ],
      },
      { type: 'install', item: 'card' },
      h('Usage', 'Kullanım'),
      {
        type: 'code',
        title: 'app.tsx',
        code: `import { GlassCard } from '@/components/liquid-glass'

<GlassCard className="w-64 p-5">
  <p className="font-semibold">Wednesday</p>
  <p className="text-sm opacity-60">Design review · 10:00</p>
</GlassCard>

// Something moves behind it: repaint what it bends every frame.
<GlassCard live className="size-44 p-4">…</GlassCard>

// Clear glass: sharp, bent at the rim.
<GlassCard surface="clear" className="w-64 p-5">…</GlassCard>

// Frostier, and coloured. The colour's opacity is its strength.
<GlassCard tintAmount="tinted" tintColor="#0088ff40" className="w-64 p-5">…</GlassCard>`,
      },
      h('Examples', 'Örnekler'),
      { type: 'demo', id: 'glass-card-widgets', title: t('Widgets over a wallpaper', 'Bir duvar kâğıdının üstünde widget\'lar') },
      {
        type: 'p',
        text: t(
          'Over a still backdrop, like the wallpaper here, the card needs no `live`. Like every glass in the kit it repaints only when something changes, and draws nothing at rest. Turn `live` on only when content moves behind the card, as with the rows of colour above: the card then draws every frame while it is on screen.',
          'Buradaki duvar kâğıdı gibi durağan bir zeminin üstünde kartın `live`a ihtiyacı yok. Setteki her cam gibi yalnız bir şey değişince yeniden boyanır, dururken hiçbir şey çizmez. `live`ı yalnız kartın arkasında bir şey hareket ediyorsa aç (yukarıdaki renk sıraları gibi): kart o zaman ekranda kaldığı sürece her kare çizer.',
        ),
      },
      {
        type: 'p',
        text: t(
          'By default the card is `frosted`: what lies behind it is blurred and drawn towards white, or towards black on a dark page. `tintAmount` gives more or less of that. `surface="clear"` has no frost at all: the page shows sharp, bends at the rim and parts into its colours there. Both answer what is behind them. Over text, frosted glass evens out and casts a deeper shadow; clear glass darkens and blurs a little over bright or busy content, and the card\'s text turns light or dark to match (`data-glass-tone`). `adaptive={false}` turns that off. `tintColor` colours either glass, as strongly as the colour is opaque. The two materials, their numbers and the way they adapt are ported from the open-source `unzoid/liquid-glass` (MIT). `surface="liquid"` is the kit\'s own card, with `tint`, `blur` and `optics` to tune it. The card stays still under the pointer: it holds content, it does not swell. Size and padding come from your classes, and the glass takes the card\'s corners: `rounded-[28px]` by default, any `rounded-*` class to change them. For an opaque card, use `material="tinted"` with a `bg-*` class.',
          'Kart varsayılan olarak `frosted`: arkasındaki bulanıklaşır ve beyaza, koyu sayfada siyaha doğru çekilir. `tintAmount` bunu artırır ya da azaltır. `surface="clear"` hiç buz taşımaz: sayfa keskin görünür, kenarda bükülür ve orada renklerine ayrılır. İkisi de arkasındakine göre kendini ayarlar. Buzlu cam yazının üstünde düzleşir ve gölgesi derinleşir; berrak cam parlak ya da kalabalık içeriğin üstünde biraz koyulaşıp bulanıklaşır, kartın yazısı da buna uyup açık ya da koyu olur (`data-glass-tone`). `adaptive={false}` bunu kapatır. `tintColor` iki camı da renklendirir; renk ne kadar opaksa o kadar güçlü. İki malzeme, sayıları ve uyum biçimleri açık kaynak `unzoid/liquid-glass` projesinden (MIT) taşındı. `surface="liquid"` kitin kendi kartıdır; `tint`, `blur` ve `optics` ile ayarlanır. Kart imlecin altında sabit kalır: içerik tutar, şişmez. Boyut ve iç boşluk senin sınıflarından gelir; cam kartın köşelerini alır: varsayılan `rounded-[28px]`, değiştirmek için herhangi bir `rounded-*` sınıfı. Opak bir kart için `material="tinted"` ile bir `bg-*` sınıfı kullan.',
        ),
      },
      h('API reference', 'API referansı'),
      {
        type: 'props',
        rows: [
          { name: 'children', type: 'ReactNode', description: t('The card\'s content.', 'Kartın içeriği.') },
          { name: 'material', type: "'clear' | 'tinted'", default: "'clear'", description: t('Clear bends what is behind; tinted uses the background colour.', 'Clear arkasında kalanı büker; tinted arka plan rengini kullanır.') },
          { name: 'surface', type: "'frosted' | 'clear' | 'liquid' | 'hybrid'", default: "'frosted'", description: t('Which glass: milky `frosted`; `clear`, sharp and bent at the rim; the kit\'s own `liquid`; or `hybrid`, frosted with a bright rim. Without it, the nearest `GlassSurfaceProvider` decides, else `frosted`, or `liquid` where you give `tint`, `blur` or `optics`.', 'Hangi cam: sütlü `frosted`; keskin ve kenarında bükülen `clear`; kitin kendi camı `liquid`; ya da parlak kenarlı buzlu `hybrid`. Verilmezse en yakın `GlassSurfaceProvider`, o da yoksa `frosted`; `tint`, `blur` ya da `optics` verirsen `liquid`.') },
          { name: 'tintAmount', type: "'clear' | 'default' | 'tinted' | number", default: "'default'", description: t('`frosted` only: how much of the material there is, from 0 (`clear`) to 1 (`tinted`).', 'Yalnız `frosted`: malzemenin ne kadar yoğun olduğu, 0 (`clear`) ile 1 (`tinted`) arası.') },
          { name: 'tintColor', type: 'string', description: t('`frosted` and `clear`: colours the glass. Any CSS colour; its opacity is the strength (`#0088ff40` a little, `#0088ffb3` a lot).', '`frosted` ve `clear`: camı renklendirir. Herhangi bir CSS rengi; opaklığı gücüdür (`#0088ff40` az, `#0088ffb3` çok).') },
          { name: 'adaptive', type: 'boolean', default: 'true', description: t('`frosted` and `clear`: the glass answers what is behind it, so your text stays readable.', '`frosted` ve `clear`: cam arkasındakine göre kendini ayarlar, yazın okunur kalır.') },
          { name: 'tint', type: 'number', default: '0.85 / 0.62', description: t('`liquid` only: how much tint covers the backdrop (0–1): white on a light page (0.85), a dark grey on a dark one (0.62). Yours applies to both.', 'Yalnız `liquid`: renk tonunun arkayı ne kadar örttüğü (0–1): açık sayfada beyaz (0.85), koyu sayfada koyu gri (0.62). Verdiğin değer ikisine de uygulanır.') },
          { name: 'blur', type: 'number', default: '3', description: t('`liquid` only: how much the backdrop is frosted, in px like CSS `blur()`. `0` shows it sharp.', 'Yalnız `liquid`: arkanın ne kadar buzlandığı, CSS `blur()` gibi px. `0` keskin gösterir.') },
          { name: 'live', type: 'boolean', default: 'false', description: t('Repaint the backdrop every frame, for content that moves behind the card.', 'Kartın arkasında hareket eden içerik için arkayı her karede yeniden boya.') },
          { name: 'className', type: 'string', description: t('Size, padding, corners (`rounded-*`) and, for tinted glass, colour (`bg-*`).', 'Boyut, iç boşluk, köşeler (`rounded-*`) ve renkli camda renk (`bg-*`).') },
          { name: '…rest', type: 'div attributes', description: t('Passed to the `<div>` (`role`, `aria-label`, `onClick`…).', '`<div>`\'e aktarılır (`role`, `aria-label`, `onClick`…).') },
        ],
      },
      h('Accessibility', 'Erişilebilirlik'),
      {
        type: 'list',
        items: [
          t('A plain `<div>`: when the card stands for one thing, name it (`role="group"` with an `aria-label`).', 'Sade bir `<div>`: kart tek bir şeyi temsil ediyorsa adlandır (`role="group"` ve bir `aria-label`).'),
          t('The glass canvas is `aria-hidden`; only your content is read.', 'Cam tuvali `aria-hidden`; yalnız senin içeriğin okunur.'),
          t('Content that moves behind it should respect reduced motion: the rows above stop.', 'Arkasında hareket eden içerik hareketi azalt tercihine uymalı: yukarıdaki sıralar durur.'),
        ],
      },
    ],
  },
  {
    slug: 'slider',
    group: 'components',
    title: t('Slider', 'Slider'),
    name: 'RangeSlider',
    description: t(
      'A range slider with a glass thumb: a small pill at rest that opens into a wide lens while you hold it.',
      'Cam tutamaklı aralık kaydırıcısı: dururken küçük bir hap, basılı tutunca geniş bir merceğe açılır.',
    ),
    verb: t('Slide', 'Kaydır'),
    signature: t('The thumb opens into a wide lens that bends the track and stretches as it moves.', 'Tutamak, rayı büken ve hareket ederken esneyen geniş bir merceğe açılır.'),
    hero: 'range-slider',
    blocks: [
      {
        type: 'when',
        use: [
          t('Picking a value on a continuous range: volume, brightness, opacity.', 'Sürekli bir aralıkta değer seçmek: ses, parlaklık, opaklık.'),
        ],
        avoid: [
          t('Exact numbers the user must type: use a number input.', 'Kullanıcının yazması gereken kesin sayılar: sayı girişi kullan.'),
          t('Confirming one action: that is Slide to Confirm.', 'Tek bir eylemi onaylamak: o iş Slide to Confirm\'in.'),
        ],
      },
      { type: 'install', item: 'slider' },
      {
        type: 'note',
        text: t(
          'Slider, Switch and Checkbox are drawn by their own renderer, in plain WebGL2 with no graphics library, and take their behaviour (keyboard, the label, the input a form reads) from UI SDK: `@ui-sdk/core` and `@ui-sdk/react`. The install command adds both; UI SDK is in beta, so it is added at the exact version this was built on.',
          'Slider, Switch ve Checkbox kendi çizicileriyle, grafik kütüphanesi olmadan düz WebGL2 ile çizilir; davranışlarını (klavye, etiket, formun okuduğu girdi) UI SDK\'dan alır: `@ui-sdk/core` ve `@ui-sdk/react`. Kurulum komutu ikisini de ekler; UI SDK beta aşamasında olduğu için bileşenin yazıldığı tam sürümle eklenir.',
        ),
      },
      h('Usage', 'Kullanım'),
      {
        type: 'code',
        title: 'app.tsx',
        code: `import { RangeSlider } from '@/components/liquid-glass/controls/RangeSlider'

const [volume, setVolume] = useState(60)

<RangeSlider label="Volume" value={volume} onChange={setVolume} />`,
      },
      {
        type: 'p',
        text: t(
          'Drag the glass, or press the track to bring it there. While held, the pill swells into a clear lens that bends the track and the fill beneath it, and squashes and stretches with its speed; released, it springs back to the small pill.',
          'Camı sürükle ya da raya basıp oraya getir. Basılı tutulduğunda hap, altındaki rayı ve dolguyu büken berrak bir merceğe şişer, hızına göre basılıp esner; bırakınca yay gibi küçük hapa döner.',
        ),
      },
      h('Examples', 'Örnekler'),
      { type: 'demo', id: 'range-slider-colors', title: t('Colours', 'Renkler') },
      {
        type: 'p',
        text: t(
          '`color` is the filled part of the track; without it the slider is the kit\'s blue. The thumb stays white at rest and clear glass while held.',
          '`color` rayın dolu kısmıdır; verilmezse kaydırıcı kitin mavisidir. Tutamak dururken beyaz, basılıyken berrak cam kalır.',
        ),
      },
      h('API reference', 'API referansı'),
      {
        type: 'props',
        rows: [
          { name: 'value', type: 'number', default: '50', description: t('Current value.', 'Geçerli değer.') },
          { name: 'onChange', type: '(value: number) => void', description: t('Called with the new value.', 'Yeni değerle çağrılır.') },
          { name: 'min / max / step', type: 'number', default: '0 / 100 / 1', description: t('The range and its step.', 'Aralık ve adımı.') },
          { name: 'label', type: 'string', default: "'Volume'", description: t('Label above the track; an empty string hides it.', 'Rayın üstündeki etiket; boş dize gizler.') },
          { name: 'name', type: 'string', description: t('Submits the value under this name with the form around it.', 'Değeri, çevresindeki formla bu adla gönderir.') },
          { name: 'showValue', type: 'boolean', default: 'true', description: t('Shows the value next to the label. Its digits roll to the new value on drums (GlassCounter, in `glass-counter.tsx`), the way the value went.', 'Değeri etiketin yanında gösterir. Basamakları yeni değere tambur üzerinde, değerin gittiği yöne dönerek geçer (GlassCounter, `glass-counter.tsx`).') },
          { name: 'size', type: "'sm' | 'md' | 'lg' | 'xl'", default: "'md'", description: t('Track height 8, 12, 18 or 26 px; the glass scales with it.', 'Ray yüksekliği 8, 12, 18 ya da 26 px; cam onunla ölçeklenir.') },
          { name: 'startIcon / endIcon', type: "IconName | 'none'", default: "'none'", description: t('Icons at either end of the track.', 'Rayın iki ucundaki ikonlar.') },
          { name: 'color', type: 'string', default: "'#3291FF'", description: t('The filled part of the track: a hex, `rgb()` or named colour, not a CSS variable.', 'Rayın dolu kısmı: hex, `rgb()` ya da adlandırılmış bir renk; CSS değişkeni olmaz.') },
          { name: 'theme', type: "'light' | 'dark'", description: t('Overrides the page theme for this slider.', 'Bu kaydırıcı için sayfa temasını ezer.') },
          { name: 'restFrost', type: 'number', default: '1', description: t('The thumb at rest: 1 = a white pill, 0 = clear glass. Held, it is always clear glass.', 'Dururken tutamak: 1 = beyaz hap, 0 = berrak cam. Basılıyken hep berrak cam.') },
          { name: 'lensScale', type: 'number', default: '1', description: t('Size of the lens while held: 1 is the full lens, down to 0.57, where it is no taller than the thumb at rest. Its optics shrink with it.', 'Basılıyken merceğin boyutu: 1 tam mercek; 0,57\'ye kadar iner, orada duran tutamaktan daha yüksek olmaz. Optikleri de onunla küçülür.') },
          { name: 'refraction', type: 'number', default: '37', description: t('How far the lens bends what lies beneath.', 'Merceğin altındakini ne kadar büktüğü.') },
          { name: 'dispersion / rimIntensity / magnification', type: 'number', default: '0.12 / 0.55 / 0', description: t('Colour fringing, rim light and zoom of the lens.', 'Merceğin renk saçılması, kenar ışığı ve büyütmesi.') },
          { name: 'motionStretch / motionSmoothing', type: 'number', default: '3 / 30', description: t('Squash and stretch with speed; how tightly the glass follows.', 'Hıza göre basılıp esneme; camın ne kadar sıkı izlediği.') },
          { name: 'pressSpeed / pressBounce', type: 'number', default: '16 / 0.4', description: t('The spring that opens and closes the lens.', 'Merceği açıp kapatan yay.') },
        ],
      },
      h('Accessibility', 'Erişilebilirlik'),
      {
        type: 'list',
        items: [
          t('A native range input does the work: arrow keys, Home, End and Page Up / Down, and screen readers announce the value.', 'İşi yerel bir range girişi yapar: ok tuşları, Home, End ve Page Up / Down; ekran okuyucular değeri okur.'),
          t('The `label` names the input.', '`label` girişi adlandırır.'),
          t('With reduced motion the glass follows without springs.', 'Hareketi azalt açıksa cam yaysız izler.'),
          t('Without WebGL2 it is a plain track with a white thumb.', 'WebGL2 yoksa beyaz tutamaklı düz bir raydır.'),
        ],
      },
    ],
  },
  {
    slug: 'switch',
    group: 'components',
    title: t('Switch', 'Switch'),
    name: 'Switch',
    description: t(
      'An on/off toggle whose knob swells into a clear lens while it crosses the track.',
      'Topuzu rayı geçerken berrak bir merceğe şişen aç/kapa anahtarı.',
    ),
    verb: t('Flip', 'Çevir'),
    signature: t('The knob swells into clear glass as it crosses, then settles white.', 'Topuz geçerken berrak cama şişer, sonra beyaz olarak oturur.'),
    hero: 'switch',
    blocks: [
      {
        type: 'when',
        use: [t('A setting that takes effect at once: Wi-Fi, notifications, dark mode.', 'Hemen etkili olan bir ayar: Wi-Fi, bildirimler, koyu mod.')],
        avoid: [
          t('A choice that is saved later with a form: use Checkbox.', 'Sonradan formla kaydedilen bir seçim: Checkbox kullan.'),
          t('More than two states: use Tabs.', 'İkiden fazla durum: Tabs kullan.'),
        ],
      },
      { type: 'install', item: 'switch' },
      h('Usage', 'Kullanım'),
      {
        type: 'code',
        title: 'app.tsx',
        code: `import { Switch } from '@/components/liquid-glass/controls/Switch'

const [on, setOn] = useState(false)

<Switch label="Notifications" description="Banners and sounds" checked={on} onChange={setOn} />`,
      },
      {
        type: 'p',
        text: t(
          'Tap to flip, or hold the knob and drag it across. Needs UI SDK, like Slider.',
          'Dokununca çevrilir; ya da topuzu tutup karşıya sürükle. Slider gibi UI SDK gerektirir.',
        ),
      },
      h('Examples', 'Örnekler'),
      { type: 'demo', id: 'switch-colors', title: t('Colours', 'Renkler') },
      {
        type: 'p',
        text: t(
          '`color` is the track while on; without it the switch is the kit\'s blue. The knob stays white. Without `onChange` a switch keeps its own state, starting from `checked`.',
          '`color` açıkken rayın rengidir; verilmezse anahtar kitin mavisidir. Topuz beyaz kalır. `onChange` vermezsen anahtar, `checked` ile başlayıp kendi durumunu tutar.',
        ),
      },
      h('API reference', 'API referansı'),
      {
        type: 'props',
        rows: [
          { name: 'checked', type: 'boolean', default: 'false', description: t('On or off.', 'Açık ya da kapalı.') },
          { name: 'onChange', type: '(checked: boolean) => void', description: t('Called with the new state.', 'Yeni durumla çağrılır.') },
          { name: 'label', type: 'string', default: "'Notifications'", description: t('Text beside the switch; an empty string leaves the switch alone.', 'Anahtarın yanındaki metin; boş dize yalnız anahtarı bırakır.') },
          { name: 'description', type: 'string', description: t('A second, quieter line under the label.', 'Etiketin altında ikinci, daha sessiz bir satır.') },
          { name: 'name', type: 'string', description: t('Submits with the form around it under this name.', 'Çevresindeki formla bu adla gönderilir.') },
          { name: 'labelSide', type: "'left' | 'right'", default: "'right'", description: t('Which side the label sits on.', 'Etiketin hangi yanda durduğu.') },
          { name: 'size', type: "'sm' | 'md' | 'lg'", default: "'md'", description: t('Track height 22, 28 or 36 px.', 'Ray yüksekliği 22, 28 ya da 36 px.') },
          { name: 'color', type: 'string', default: "'#3291FF'", description: t('The track while on: a hex, `rgb()` or named colour, not a CSS variable.', 'Açıkken rayın rengi: hex, `rgb()` ya da adlandırılmış bir renk; CSS değişkeni olmaz.') },
          { name: 'theme', type: "'light' | 'dark'", description: t('Overrides the page theme for this switch.', 'Bu anahtar için sayfa temasını ezer.') },
          { name: 'disabled', type: 'boolean', default: 'false', description: t('Dimmed and not interactive.', 'Soluk ve etkileşimsiz.') },
          { name: 'lensScale', type: 'number', default: '1.55', description: t('Size of the travelling lens relative to the resting knob.', 'Yolculuk eden merceğin duran topuza göre boyutu.') },
          { name: 'refraction / knobBounce', type: 'number', default: '26 / 0.3', description: t('How far the lens bends the track; how much the knob overshoots.', 'Merceğin rayı ne kadar büktüğü; topuzun ne kadar taştığı.') },
        ],
      },
      h('Accessibility', 'Erişilebilirlik'),
      {
        type: 'list',
        items: [
          t('A `<button role="switch">` with `aria-checked`: Space and Enter flip it.', '`aria-checked` taşıyan bir `<button role="switch">`: Space ve Enter çevirir.'),
          t('The `label` is a real `<label>` tied to the button.', '`label`, butona bağlı gerçek bir `<label>` öğesidir.'),
          t('With reduced motion the knob simply jumps.', 'Hareketi azalt açıksa topuz doğrudan yer değiştirir.'),
          t('Without WebGL2 it is a plain track with a white knob.', 'WebGL2 yoksa beyaz topuzlu düz bir raydır.'),
        ],
      },
    ],
  },
  {
    slug: 'checkbox',
    group: 'components',
    title: t('Checkbox', 'Checkbox'),
    name: 'Checkbox',
    description: t(
      'A checkbox under a cap of clear glass: the box and its mark are always seen through the lens.',
      'Berrak bir cam kapağın altındaki onay kutusu: kutu ve işareti hep merceğin içinden görünür.',
    ),
    verb: t('Tick', 'İşaretle'),
    signature: t('Always glass: the mark draws itself beneath a clear cap that swells when pressed.', 'Hep cam: işaret, basınca şişen berrak bir kapağın altında kendini çizer.'),
    hero: 'checkbox',
    blocks: [
      {
        type: 'when',
        use: [
          t('Choosing any number of items in a list or a form.', 'Bir listede ya da formda istediğin kadar öğe seçmek.'),
          t('Agreeing to something that is submitted later.', 'Sonradan gönderilecek bir şeyi onaylamak.'),
        ],
        avoid: [
          t('A setting that takes effect at once: use Switch.', 'Hemen etkili olan bir ayar: Switch kullan.'),
          t('One choice out of several: use Tabs.', 'Birkaç seçenekten biri: Tabs kullan.'),
        ],
      },
      { type: 'install', item: 'checkbox' },
      h('Usage', 'Kullanım'),
      {
        type: 'code',
        title: 'app.tsx',
        code: `import { Checkbox } from '@/components/liquid-glass/controls/Checkbox'

const [remember, setRemember] = useState(true)

<Checkbox label="Remember this device" checked={remember} onChange={setRemember} />`,
      },
      {
        type: 'p',
        text: t(
          'The glass cap is there at rest, not only while pressed. Needs UI SDK, like Slider.',
          'Cam kapak yalnız basılıyken değil, dururken de oradadır. Slider gibi UI SDK gerektirir.',
        ),
      },
      h('Examples', 'Örnekler'),
      { type: 'demo', id: 'checkbox-colors', title: t('Colours', 'Renkler') },
      {
        type: 'p',
        text: t(
          '`color` is the box while checked; without it the checkbox is the kit\'s blue. The mark stays white.',
          '`color` işaretliyken kutunun rengidir; verilmezse onay kutusu kitin mavisidir. İşaret beyaz kalır.',
        ),
      },
      h('API reference', 'API referansı'),
      {
        type: 'props',
        rows: [
          { name: 'checked', type: 'boolean', default: 'true', description: t('Checked or not.', 'İşaretli ya da değil.') },
          { name: 'onChange', type: '(checked: boolean) => void', description: t('Called with the new state.', 'Yeni durumla çağrılır.') },
          { name: 'label', type: 'string', default: "'Remember this device'", description: t('Text beside the box; an empty string leaves the box alone.', 'Kutunun yanındaki metin; boş dize yalnız kutuyu bırakır.') },
          { name: 'description', type: 'string', description: t('A second, quieter line under the label.', 'Etiketin altında ikinci, daha sessiz bir satır.') },
          { name: 'name', type: 'string', description: t('Submits with the form around it under this name.', 'Çevresindeki formla bu adla gönderilir.') },
          { name: 'shape', type: "'rounded' | 'circle'", default: "'rounded'", description: t('A rounded square or a circle.', 'Köşeleri yuvarlak kare ya da daire.') },
          { name: 'size', type: "'sm' | 'md' | 'lg'", default: "'md'", description: t('Box size 18, 22 or 28 px.', 'Kutu boyutu 18, 22 ya da 28 px.') },
          { name: 'color', type: 'string', default: "'#3291FF'", description: t('The box while checked: a hex, `rgb()` or named colour, not a CSS variable.', 'İşaretliyken kutunun rengi: hex, `rgb()` ya da adlandırılmış bir renk; CSS değişkeni olmaz.') },
          { name: 'theme', type: "'light' | 'dark'", description: t('Overrides the page theme for this checkbox.', 'Bu onay kutusu için sayfa temasını ezer.') },
          { name: 'disabled', type: 'boolean', default: 'false', description: t('Dimmed and not interactive.', 'Soluk ve etkileşimsiz.') },
          { name: 'swell', type: 'number', default: '1.18', description: t('How much the cap grows while pressed.', 'Kapağın basılıyken ne kadar büyüdüğü.') },
        ],
      },
      h('Accessibility', 'Erişilebilirlik'),
      {
        type: 'list',
        items: [
          t('A `<button role="checkbox">` with `aria-checked`: Space toggles it.', '`aria-checked` taşıyan bir `<button role="checkbox">`: Space ile işaretlenir.'),
          t('The `label` is a real `<label>` tied to the button.', '`label`, butona bağlı gerçek bir `<label>` öğesidir.'),
          t('With reduced motion the mark and the cap change without springs.', 'Hareketi azalt açıksa işaret ve kapak yaysız değişir.'),
          t('Without WebGL2 it is a plain box with its mark.', 'WebGL2 yoksa işaretiyle düz bir kutudur.'),
        ],
      },
    ],
  },
  {
    slug: 'select',
    tempo: true,
    group: 'components',
    title: t('Select', 'Select'),
    name: 'GlassSelect',
    description: t(
      'A select whose list swells out of its button as one body of glass, holds on by a neck that stretches and snaps, and closes by the same motion played backwards.',
      'Listesi butonundan tek bir cam gövde olarak şişen, esneyip kopan bir boyunla ona tutunan ve aynı hareketin tersiyle kapanan seçim kutusu.',
    ),
    verb: t('Stretch', 'Esne'),
    signature: t('The list and its button are one liquid: a neck stretches between them, thins and snaps.', 'Liste ile butonu tek bir sıvıdır: aralarında bir boyun esner, incelir ve kopar.'),
    hero: 'glass-select-basic',
    blocks: [
      {
        type: 'when',
        use: [
          t('Picking one option from a short list that should stay out of the way until asked for.', 'İstenene kadar gözden uzak durması gereken kısa bir listeden tek seçenek seçmek.'),
          t('A long list, with `search` and `group`: it is found by typing and scanned by its headings.', '`search` ve `group` ile uzun bir liste: yazarak bulunur, başlıklarıyla taranır.'),
          t('A form field: the value is submitted under `name`.', 'Bir form alanı: değer `name` ile gönderilir.'),
        ],
        avoid: [
          t('Two to five options that fit on one line: use Tabs.', 'Tek satıra sığan iki ila beş seçenek: Tabs kullan.'),
          t('An on/off setting: use Switch.', 'Aç/kapa bir ayar: Switch kullan.'),
          t('Several of these on one screen: one stretching list is a moment, a form full of them is noise.', 'Aynı ekranda birkaç tane: esneyen tek bir liste bir andır, onlarla dolu bir form gürültüdür.'),
        ],
      },
      { type: 'install', item: 'select' },
      {
        type: 'note',
        text: t(
          'The behaviour (keyboard, typeahead, focus, positioning, ARIA) comes from UI SDK, so Select needs `@ui-sdk/core` and `@ui-sdk/react`. The install command adds them at the exact version this was built on: UI SDK is in beta and its API may still change.',
          'Davranış (klavye, harfle arama, odak, konumlandırma, ARIA) UI SDK\'dan gelir; bu yüzden Select `@ui-sdk/core` ve `@ui-sdk/react` paketlerine ihtiyaç duyar. Kurulum komutu onları, bileşenin yazıldığı tam sürümle ekler: UI SDK beta aşamasında ve API\'si hâlâ değişebilir.',
        ),
      },
      h('Usage', 'Kullanım'),
      {
        type: 'code',
        title: 'app.tsx',
        code: `import { GlassSelect } from '@/components/liquid-glass/glass-select'

const [speed, setSpeed] = useState<string | null>(null)

<GlassSelect
  label="Delivery"
  placeholder="Choose a speed"
  value={speed}
  onValueChange={setSpeed}
  options={[
    { value: 'standard', label: 'Standard' },
    { value: 'express', label: 'Express' },
    { value: 'pickup', label: 'Pickup', disabled: true },
  ]}
/>`,
      },
      {
        type: 'p',
        text: t(
          'Opening, the list swells out of the whole button, the neck between them stretches and snaps, both halves take the jolt and the options arrive one after another. Closing is the opening played backwards, frame for frame; reopen it on the way and it carries on from there. The button wears Button\'s glass, with its light and shadow. Once the neck lets go, the list settles into a frosted glass of its own in Card\'s frame: light along its rim, a thin dark line outside it, and a soft shadow that lifts it off the page. The glass is clear, so it needs something behind it to bend.',
          'Açılırken liste butonun tamamından şişer, aralarındaki boyun esneyip kopar, iki parça da sarsılır ve seçenekler birer birer gelir. Kapanış, açılışın kare kare tersidir; yoldayken yeniden açarsan kaldığı yerden devam eder. Buton, ışığı ve gölgesiyle Button\'ın camını taşır. Boyun koptuğunda liste, Card\'ın çerçevesini taşıyan kendi buzlu camına oturur: kenarında ışık, dışında ince koyu bir çizgi vardır, yumuşak bir gölge onu sayfadan ayırır. Cam berraktır, bu yüzden bükecek bir arka plana ihtiyaç duyar.',
        ),
      },
      h('A long list', 'Uzun bir liste'),
      {
        type: 'p',
        text: t(
          'Give the options a `group` and they stand under its name; keep the options of one group next to each other. `search` puts a field over the list, and its text is the field\'s placeholder and its name. Typing narrows the list by an option\'s label or its group\'s name; case and accents are compared by the rules of the browser\'s language. The letters that match stand out, a group with nothing left goes, and `empty` is what shows when nothing matches. The two work apart as well.',
          'Seçeneklere `group` ver, adının altında dururlar; bir grubun seçeneklerini yan yana tut. `search` listenin üstüne bir alan koyar; metni alanın hem yer tutucusu hem adıdır. Yazmak listeyi seçeneğin etiketine ya da grubunun adına göre daraltır; büyük küçük harf ve aksan, tarayıcının dilinin kurallarıyla karşılaştırılır. Eşleşen harfler öne çıkar, içinde bir şey kalmayan grup gider, hiçbir şey eşleşmezse `empty` görünür. İkisi ayrı ayrı da çalışır.',
        ),
      },
      { type: 'demo', id: 'glass-select-search', title: t('Search and groups', 'Arama ve gruplar') },
      h('Your own popup', 'Kendi açılır yüzeyin'),
      {
        type: 'p',
        text: t(
          'The stretch is not tied to a select. `GlassPopup`, which ships with it, puts the same motion on any control and the surface it opens (a menu, a popover):',
          'Esneme yalnızca seçim kutusuna bağlı değil. Onunla birlikte gelen `GlassPopup`, aynı hareketi herhangi bir kontrole ve açtığı yüzeye (menü, popover) koyar:',
        ),
      },
      {
        type: 'code',
        title: 'menu.tsx',
        code: `import { GlassPopupAnchor, GlassPopupSurface, useGlassPopup } from '@/components/liquid-glass'

const popup = useGlassPopup()

<MenuTrigger data-glass-host className="rounded-full px-5 h-12 bg-white/60 dark:bg-white/10">
  <GlassPopupAnchor popup={popup} />
  Options
</MenuTrigger>
<MenuContent data-glass-popup data-glass-skip sideOffset={12} className="rounded-3xl p-1.5">
  <GlassPopupSurface popup={popup} />
  <div role="menu">
    <MenuItem style={{ '--glass-i': 0 }}>Rename</MenuItem>
    <MenuItem style={{ '--glass-i': 1 }}>Duplicate</MenuItem>
  </div>
</MenuContent>`,
      },
      {
        type: 'list',
        items: [
          t('`GlassPopupAnchor` is the first child of the control (marked `data-glass-host`); `GlassPopupSurface` is the first child of the content (marked `data-glass-popup`).', '`GlassPopupAnchor` kontrolün (`data-glass-host` ile işaretli) ilk çocuğudur; `GlassPopupSurface` içeriğin (`data-glass-popup` ile işaretli) ilk çocuğudur.'),
          t('The content carries `data-open` while open and `data-ending-style` while it closes, and stays mounted until its animations finish: UI SDK\'s popups do this.', 'İçerik açıkken `data-open`, kapanırken `data-ending-style` taşır ve animasyonları bitene kadar DOM\'da kalır: UI SDK\'nın açılır yüzeyleri böyle çalışır.'),
          t('Items are `role="option"`, `role="menuitem"` or `data-glass-item`; `--glass-i` is each one\'s place in the queue.', 'Öğeler `role="option"`, `role="menuitem"` ya da `data-glass-item` taşır; `--glass-i` her birinin sıradaki yeridir.'),
          t('The surface takes its corners from the content\'s own `rounded-*` class; leave about 12 px between it and the control for the neck.', 'Yüzey köşelerini içeriğin kendi `rounded-*` sınıfından alır; boyun için kontrolle arasında yaklaşık 12 px bırak.'),
        ],
      },
            { type: 'note', text: t('Speed: the preview above has a Default / Quick switch. Quick plays Emil Kowalski\'s timings; the default is the speed the glass was made with. Set it on one component with `tempo`, or for the whole page once with `setGlassTempo(\'quick\')`; the prop wins over the page. Nothing extra to install.', 'Hız: yukarıdaki önizlemede Varsayılan / Hızlı seçimi var. Hızlı, Emil Kowalski\'nin sürelerini oynar; varsayılan, camın yapıldığı hızdır. Tek bir bileşende `tempo` ile ya da bütün sayfa için bir kez `setGlassTempo(\'quick\')` ile ayarla; prop sayfadakini geçer. Ek bir kurulum gerekmez.') },
      h('API reference', 'API referansı'),
      {
        type: 'props',
        rows: [
          { name: 'tempo', type: "'default' | 'quick'", default: "'default'", description: t('On `GlassSelect`: `quick`: it opens in 250 ms and closes in 200 (Emil Kowalski\'s timings), the same motion played faster. Left out: the page\'s tempo (`setGlassTempo`), else `default`, the speed it was made with.', '`GlassSelect` üzerinde: `quick`: 250 ms\'de açılır, 200 ms\'de kapanır (Emil Kowalski\'nin süreleri); aynı hareket, daha hızlı oynar. Verilmezse sayfanın hızı (`setGlassTempo`), o da yoksa `default`, yapıldığı hız.') },
          { name: 'surface', type: "'hybrid' | 'liquid' | 'frosted'", default: "'hybrid'", description: t('On `GlassSelect`: which glass: `hybrid`, frosted with a bright rim, the clear `liquid` or the milky `frosted` for the control; what opens is always frosted. Without it, the nearest `GlassSurfaceProvider` decides, else `hybrid`.', '`GlassSelect` üzerinde: hangi cam: parlak kenarlı buzlu `hybrid`, berrak `liquid` ya da sütlü `frosted` (denetimin camı; açılan yüzey hep buzlu). Verilmezse en yakın `GlassSurfaceProvider`, o da yoksa `hybrid`.') },
          { name: 'label', type: 'ReactNode', description: t('The field\'s label, tied to the button.', 'Alanın butona bağlı etiketi.') },
          { name: 'options', type: '{ value: string; label: ReactNode; disabled?: boolean; group?: string }[]', description: t('The choices, in order. Those with the same `group`, next to each other, stand under its name.', 'Seçenekler, sırasıyla. Aynı `group` değerini taşıyan, yan yana duranlar onun adının altında toplanır.') },
          { name: 'search', type: 'string', description: t('Puts a search field over the list; the text is its placeholder and its name.', 'Listenin üstüne bir arama alanı koyar; metin alanın yer tutucusu ve adıdır.') },
          { name: 'empty', type: 'ReactNode', default: "'No results'", description: t('Shown when nothing matches the search.', 'Aramayla hiçbir şey eşleşmediğinde görünür.') },
          { name: 'value', type: 'string | null', description: t('The selected value (controlled). `null` = nothing selected.', 'Seçili değer (kontrollü). `null` = seçim yok.') },
          { name: 'defaultValue', type: 'string | null', description: t('The starting value when the select keeps its own state.', 'Seçim kutusu kendi durumunu tutarken başlangıç değeri.') },
          { name: 'onValueChange', type: '(value: string | null) => void', description: t('Called with the new value.', 'Yeni değerle çağrılır.') },
          { name: 'placeholder', type: 'string', description: t('Shown on the button while nothing is selected.', 'Hiçbir şey seçili değilken butonda görünür.') },
          { name: 'name', type: 'string', description: t('Submits the value with a form under this name.', 'Değeri formla bu adla gönderir.') },
          { name: 'disabled', type: 'boolean', default: 'false', description: t('Dimmed and not interactive.', 'Soluk ve etkileşimsiz.') },
          { name: 'className', type: 'string', description: t('Classes for the field (label and button); it is 16rem wide by default.', 'Alan (etiket ve buton) için sınıflar; varsayılan genişlik 16rem.') },
          { name: 'useGlassPopup({ matchWidth })', type: 'boolean', default: 'false', description: t('Your own popup: keep the surface exactly as wide as its control.', 'Kendi açılır yüzeyin: yüzeyi kontrolüyle tam aynı genişlikte tutar.') },
        ],
      },
      h('Accessibility', 'Erişilebilirlik'),
      {
        type: 'list',
        items: [
          t('A `combobox` button that opens a `listbox` (the WAI-ARIA select pattern), labelled by `label`.', '`listbox` açan bir `combobox` butonu (WAI-ARIA seçim kalıbı); adını `label`dan alır.'),
          t('Arrow keys, Home and End move through the options, typing a letter jumps to a match, Enter selects, Escape closes and returns focus to the button. Disabled options are skipped.', 'Ok tuşları, Home ve End seçenekler arasında gezer; bir harf yazmak eşleşene atlar, Enter seçer, Escape kapatıp odağı butona döndürür. Devre dışı seçenekler atlanır.'),
          t('With reduced motion the list opens and closes at once, with no stretch or jolt.', 'Hareketi azalt açıksa liste esneme ve sarsıntı olmadan anında açılıp kapanır.'),
          t('Without WebGL2 it is a plain frosted list.', 'WebGL2 yoksa düz, buzlu bir listedir.'),
        ],
      },
    ],
  },
  {
    slug: 'button-group',
    tempo: true,
    group: 'components',
    title: t('Button Group', 'Button Group'),
    name: 'GlassButtonGroup',
    description: t(
      'Related actions in one body of glass. The buttons share a single lens: point at any of them and the whole body swells.',
      'Tek bir cam gövdede ilişkili eylemler. Butonlar tek bir merceği paylaşır: herhangi birinin üstüne gel, bütün gövde şişer.',
    ),
    verb: t('Share', 'Paylaş'),
    signature: t('Several buttons, one body of glass.', 'Birkaç buton, tek bir cam gövde.'),
    hero: 'glass-button-group-basic',
    blocks: [
      {
        type: 'when',
        use: [
          t('Two to five actions on the same thing: a message toolbar, map controls, a split button.', 'Aynı şey üzerinde iki ila beş eylem: bir ileti araç çubuğu, harita kontrolleri, bölünmüş buton.'),
          t('A main action with its options next to it, divided by a separator.', 'Yanında seçenekleriyle bir ana eylem; aralarında bir ayraç.'),
        ],
        avoid: [
          t('Choosing between options, where one stays selected: use Tabs.', 'Birinin seçili kaldığı seçenekler arasında seçim: Tabs kullan.'),
          t('A single action: use Button.', 'Tek bir eylem: Button kullan.'),
          t('Unrelated actions: one body says they belong together.', 'İlişkisiz eylemler: tek gövde, birbirlerine ait olduklarını söyler.'),
        ],
      },
      { type: 'install', item: 'button-group' },
      {
        type: 'note',
        text: t(
          'The group is a toolbar, and its behaviour (one tab stop, the arrow keys between its items, disabled items that stay reachable, ARIA) comes from UI SDK, so Button Group needs `@ui-sdk/core` and `@ui-sdk/react`. The install command adds them at the exact version this was built on: UI SDK is in beta and its API may still change.',
          'Grup bir araç çubuğudur ve davranışı (tek Tab durağı, öğeler arasında ok tuşları, erişilebilir kalan devre dışı öğeler, ARIA) UI SDK\'dan gelir; bu yüzden Button Group `@ui-sdk/core` ve `@ui-sdk/react` paketlerine ihtiyaç duyar. Kurulum komutu onları, bileşenin yazıldığı tam sürümle ekler: UI SDK beta aşamasında ve API\'si hâlâ değişebilir.',
        ),
      },
      h('Usage', 'Kullanım'),
      {
        type: 'code',
        title: 'app.tsx',
        code: `import {
  GlassButtonGroup,
  GlassButtonGroupItem,
  GlassButtonGroupSeparator,
  GlassButtonGroupText,
} from '@/components/liquid-glass'

<GlassButtonGroup aria-label="Message">
  <GlassButtonGroupItem onClick={archive}>Archive</GlassButtonGroupItem>
  <GlassButtonGroupItem onClick={report}>Report</GlassButtonGroupItem>
  <GlassButtonGroupSeparator />
  <GlassButtonGroupItem aria-label="More"><Ellipsis /></GlassButtonGroupItem>
</GlassButtonGroup>`,
      },
      {
        type: 'p',
        text: t(
          'The group is the glass, and the glass is Button\'s, with its light and shadow. It is clear glass, which bends the page behind it, unless you colour it. Its items are plain buttons lying in it, with no glass of their own. Do not put a Button inside: a lens within a lens bends nothing. The items get no background of their own under the pointer: the glass answers for the whole group.',
          'Cam, grubun kendisidir ve ışığı ve gölgesiyle Button\'ın camıdır. Sen boyamadıkça arkasındaki sayfayı büken berrak camdır (`clear`). Öğeleri onun içinde duran, kendi camı olmayan sade butonlardır. İçine Button koyma: mercek içindeki mercek hiçbir şeyi bükmez. Öğeler imleç altında kendi arka planlarını almaz: grubun tamamı adına cam karşılık verir.',
        ),
      },
      h('Together and apart', 'Birlikte ve ayrı'),
      {
        type: 'p',
        text: t(
          'Nest groups to keep some actions in one body and others on their own. The outer group draws no glass: it only lays the inner ones out with space between them, and a group with a single item is a button standing apart.',
          'Bazı eylemleri tek gövdede, bazılarını ayrı tutmak için grupları iç içe koy. Dıştaki grup cam çizmez: içtekileri aralarında boşlukla dizer; tek öğeli bir grup da ayrı duran bir butondur.',
        ),
      },
      {
        type: 'code',
        title: 'toolbar.tsx',
        code: `<GlassButtonGroup aria-label="Message">
  <GlassButtonGroup>
    <GlassButtonGroupItem aria-label="Back" className="px-0"><ArrowLeft /></GlassButtonGroupItem>
  </GlassButtonGroup>
  <GlassButtonGroup>
    <GlassButtonGroupItem>Archive</GlassButtonGroupItem>
    <GlassButtonGroupItem>Report</GlassButtonGroupItem>
  </GlassButtonGroup>
</GlassButtonGroup>`,
      },
      h('An icon that shows its word', 'Yazısını gösteren ikon'),
      {
        type: 'p',
        text: t(
          'Give an icon item its word with `reveal`: under the pointer, or with the keyboard\'s focus on it, the word comes in beside the icon and goes again after. Under a finger it comes in too, and stays a moment after the finger has lifted. The icon stays where it is; the body grows to make room for the word, in 320 ms that begin as gently as they end, and the bodies beside it move over, their glass with them. The word is the item\'s `aria-label` too, so it needs no other. The item is square at rest by itself: leave `px-0` out. `--glass-open: 1` on the item keeps the word shown, so a breakpoint class such as `sm:[--glass-open:1]` gives a label where there is room and an icon that shows its word where there is not. In the example above Back and Snooze are always icons, and Archive and Report are on a phone. The change is `GlassReveal` of `glass-layer.tsx` with `keep`; without it the word takes the icon\'s place, as in the header of a Toast list. Use it, with `GLASS_REVEAL` for the timing and `followGlass` for the glass beside it, for a button of your own.',
          'Bir ikon öğesine yazısını `reveal` ile ver: imleç altında ya da klavye odağı üstündeyken yazı ikonun yanına gelir, sonra yine gider. Parmak altında da gelir ve parmak kalktıktan sonra bir an kalır. İkon yerinde kalır; gövde yazıya yer açmak için büyür: yumuşak başlayıp yumuşak biten 320 ms içinde. Yanındaki gövdeler kenara çekilir, camları da onlarla gider. Yazı aynı zamanda öğenin `aria-label`\'ıdır, başka bir ad gerekmez. Öğe dururken kendiliğinden karedir: `px-0` ekleme. Öğedeki `--glass-open: 1` yazıyı açık tutar; `sm:[--glass-open:1]` gibi bir kırılım sınıfı, yer olan yerde etiket, olmayan yerde yazısını gösteren bir ikon verir. Yukarıdaki örnekte Back ve Snooze her zaman ikondur, Archive ve Report ise telefonda. Geçiş, `glass-layer.tsx` içindeki `GlassReveal`\'ın `keep` ile kullanımıdır; `keep` olmadan yazı ikonun yerini alır, bir Toast listesinin başlığındaki gibi. Kendi butonun için onu, süresi için `GLASS_REVEAL` ve yanındaki cam için `followGlass` ile birlikte kullan.',
        ),
      },
      {
        type: 'code',
        title: 'toolbar.tsx',
        code: `<GlassButtonGroup aria-label="Message">
  <GlassButtonGroup>
    <GlassButtonGroupItem reveal="Back" onClick={back}><ArrowLeft /></GlassButtonGroupItem>
  </GlassButtonGroup>
  <GlassButtonGroup>
    <GlassButtonGroupItem>Archive</GlassButtonGroupItem>
    <GlassButtonGroupItem>Report</GlassButtonGroupItem>
  </GlassButtonGroup>
</GlassButtonGroup>`,
      },
      h('With a menu', 'Menüyle'),
      {
        type: 'p',
        text: t(
          'For the actions that do not fit, wrap one group in a Menu and put its trigger on the three dots with `asChild`: the group\'s glass grows into the menu and the dots go, and it runs back the same way. The example above does it. A Dropdown Menu works the same way. See Menu and Dropdown Menu.',
          'Sığmayan eylemler için bir grubu Menu ile sar ve tetikleyicisini `asChild` ile üç noktaya koy: grubun camı menüye doğru büyür, noktalar gider; kapanırken aynı yoldan geri döner. Yukarıdaki örnek bunu yapıyor. Dropdown Menu de aynı şekilde çalışır. Menu ve Dropdown Menu sayfalarına bak.',
        ),
      },
      h('Examples', 'Örnekler'),
      { type: 'demo', id: 'glass-button-group-split', title: t('Split, text and sizes', 'Bölünmüş buton, metin ve boyutlar') },
      {
        type: 'p',
        text: t(
          'Colour the glass with a normal class on the group, such as `bg-blue-600 text-white`; without one it is clear glass that bends the page, and `material="tinted"` makes it white. A separator between a main action and a small second item makes a split button. `GlassButtonGroupText` is text that is not a button: a unit, a branch name, a count.',
          'Camı gruba verdiğin `bg-blue-600 text-white` gibi sıradan bir sınıfla boya; vermezsen sayfayı büken berrak camdır, `material="tinted"` onu beyaz yapar. Ana eylem ile küçük ikinci öğe arasındaki ayraç bölünmüş bir buton yapar. `GlassButtonGroupText` buton olmayan metindir: bir birim, bir dal adı, bir sayı.',
        ),
      },
      { type: 'demo', id: 'glass-button-group-vertical', title: t('Vertical', 'Dikey') },
      {
        type: 'p',
        text: t(
          '`orientation="vertical"` stacks the items; the separators turn with them and the body takes corners that sit concentric with its items. For icon-only items, add `px-0` to keep them square and give each an `aria-label`.',
          '`orientation="vertical"` öğeleri üst üste dizer; ayraçlar onlarla birlikte döner, gövde de öğeleriyle eş merkezli köşeler alır. Yalnız ikonlu öğelerde kare kalmaları için `px-0` ekle ve her birine `aria-label` ver.',
        ),
      },
            { type: 'note', text: t('Speed: the preview above has a Default / Quick switch. Quick plays Emil Kowalski\'s timings; the default is the speed the glass was made with. Set it on one component with `tempo`, or for the whole page once with `setGlassTempo(\'quick\')`; the prop wins over the page. Nothing extra to install.', 'Hız: yukarıdaki önizlemede Varsayılan / Hızlı seçimi var. Hızlı, Emil Kowalski\'nin sürelerini oynar; varsayılan, camın yapıldığı hızdır. Tek bir bileşende `tempo` ile ya da bütün sayfa için bir kez `setGlassTempo(\'quick\')` ile ayarla; prop sayfadakini geçer. Ek bir kurulum gerekmez.') },
      h('API reference', 'API referansı'),
      {
        type: 'props',
        rows: [
          { name: 'tempo', type: "'default' | 'quick'", default: "'default'", description: t('On `GlassButtonGroup`: `quick`: the label changes in 250 ms instead of about 400 (Emil Kowalski\'s timings). Left out: the page\'s tempo (`setGlassTempo`), else `default`, the speed it was made with.', '`GlassButtonGroup` üzerinde: `quick`: etiket yaklaşık 400 ms yerine 250 ms\'de değişir (Emil Kowalski\'nin süreleri). Verilmezse sayfanın hızı (`setGlassTempo`), o da yoksa `default`, yapıldığı hız.') },
          { name: 'orientation', type: "'horizontal' | 'vertical'", default: "'horizontal'", description: t('Side by side or stacked.', 'Yan yana ya da üst üste.') },
          { name: 'size', type: "'sm' | 'md' | 'lg'", default: "'md'", description: t('Height of a horizontal group: 32, 40 or 48 px. The items follow.', 'Yatay grubun yüksekliği: 32, 40 ya da 48 px. Öğeler buna uyar.') },
          { name: 'material', type: "'clear' | 'tinted'", default: "'clear'", description: t('Clear bends the page. A `bg-*` class of your own makes it `tinted`, in that colour; `tinted` without one is white.', 'Clear sayfayı büker. Kendi `bg-*` sınıfını verirsen `tinted` olur ve o rengi alır; sınıf vermeden `tinted` beyazdır.') },
          { name: 'surface', type: "'hybrid' | 'liquid' | 'frosted'", default: "'hybrid'", description: t('Which glass: `hybrid`, frosted with a bright rim, the clear `liquid` or the milky `frosted`; clear glass only. Without it, the nearest `GlassSurfaceProvider` decides, else `hybrid`, or `liquid` where you give a `tint`.', 'Hangi cam: parlak kenarlı buzlu `hybrid`, berrak `liquid` ya da sütlü `frosted`; yalnız clear cam. Verilmezse en yakın `GlassSurfaceProvider`, o da yoksa `hybrid`; `tint` verirsen `liquid`.') },
          { name: 'tint', type: 'number', default: '0.6', description: t('Clear glass only: how much tint covers the backdrop (0–1).', 'Yalnız clear: renk tonunun arkayı ne kadar örttüğü (0–1).') },
          { name: 'disabled', type: 'boolean', default: 'false', description: t('Stops every item from being used. They stay reachable with the arrow keys, so the group keeps its tab stop.', 'Bütün öğeleri kullanılamaz yapar. Ok tuşlarıyla erişilebilir kalırlar; grup Tab durağını korur.') },
          { name: 'loop', type: 'boolean', default: 'true', description: t('Whether the arrow keys wrap from the last item to the first. Set it on the outermost group.', 'Ok tuşlarının son öğeden ilkine dönüp dönmediği. En dıştaki gruba verilir.') },
          { name: '…rest', type: 'div attributes', description: t('Passed to the group (`aria-label`, `className`…).', 'Gruba aktarılır (`aria-label`, `className`…).') },
          { name: 'GlassButtonGroupItem asChild', type: 'boolean', default: 'false', description: t('Render the item on its single child element (a router `<Link>`, which stays a link) instead of a `<button>`. Otherwise it takes button attributes (`onClick`, `disabled`…); a disabled item stays reachable with the arrow keys and does nothing when pressed.', 'Öğeyi `<button>` yerine tek çocuk öğesinde çizer (router `<Link>`; bağlantı olarak kalır). Aksi halde buton özniteliklerini alır (`onClick`, `disabled`…); devre dışı bir öğe ok tuşlarıyla erişilebilir kalır, basılınca bir şey yapmaz.') },
          { name: 'GlassButtonGroupItem reveal', type: 'string', description: t('The word of an item that is an icon: under the pointer or the keyboard\'s focus it comes in beside the icon, and goes again after; under a finger it stays a moment. It is the item\'s `aria-label` too, unless you give one. `--glass-open: 1` on the item keeps the word shown (`sm:[--glass-open:1]`). Not with `asChild`.', 'İkon olan bir öğenin yazısı: imleç altında ya da klavye odağında ikonun yanına gelir, sonra yine gider; parmak altında bir an kalır. Sen başka bir tane vermedikçe öğenin `aria-label`\'ı da odur. Öğedeki `--glass-open: 1` yazıyı açık tutar (`sm:[--glass-open:1]`). `asChild` ile kullanılmaz.') },
          { name: 'GlassButtonGroupSeparator', type: 'className', description: t('A hairline between two items. It turns with the group.', 'İki öğe arasında ince bir çizgi. Grupla birlikte döner.') },
          { name: 'GlassButtonGroupText', type: 'span attributes', description: t('Text that is not a button.', 'Buton olmayan metin.') },
        ],
      },
      h('Accessibility', 'Erişilebilirlik'),
      {
        type: 'list',
        items: [
          t('The group has `role="toolbar"`: name it with `aria-label` or `aria-labelledby`. A group nested in it is a `group` of the same toolbar.', 'Grup `role="toolbar"` taşır: `aria-label` ya da `aria-labelledby` ile adlandır. İçine konan bir grup aynı araç çubuğunun bir `group`\'udur.'),
          t('Tab stops in the group once, on the item focused last. The arrow keys move between the items (up and down in a vertical group), Home and End go to the first and the last, and Tab leaves.', 'Tab grupta bir kez durur: en son odaklanan öğede. Ok tuşları öğeler arasında gezer (dikey grupta yukarı ve aşağı), Home ve End ilk ve son öğeye gider, Tab gruptan çıkar.'),
          t('Every item is a real `<button>`: Enter and Space press it. A disabled item keeps its place among the arrow keys with `aria-disabled`, so a screen reader still finds it.', 'Her öğe gerçek bir `<button>`: Enter ve Space basar. Devre dışı bir öğe `aria-disabled` ile ok tuşlarının yolunda kalır; ekran okuyucu onu yine bulur.'),
          t('Icon-only items need an `aria-label`. Separators are `role="separator"`.', 'Yalnız ikonlu öğeler `aria-label` ister. Ayraçlar `role="separator"` taşır.'),
          t('Without WebGL2 it keeps its plain CSS colour.', 'WebGL2 yoksa düz CSS rengini korur.'),
        ],
      },
    ],
  },
  {
    slug: 'dropdown-menu',
    tempo: true,
    group: 'components',
    title: t('Dropdown Menu', 'Dropdown Menu'),
    name: 'GlassDropdownMenu',
    description: t(
      'A menu of actions that swells out of the control that opens it as one body of glass: a button of its own, or a whole Button Group.',
      'Kendisini açan kontrolden tek bir cam gövde olarak şişen eylem menüsü: kendi butonundan ya da bütün bir Button Group\'tan.',
    ),
    verb: t('Open', 'Aç'),
    signature: t('Actions pour out of the control that opens them, a whole button group included.', 'Eylemler, onları açan kontrolden dökülür; bütün bir buton grubundan bile.'),
    hero: 'glass-dropdown-menu-basic',
    blocks: [
      {
        type: 'when',
        use: [
          t('A handful of actions on one thing, kept out of the way until asked for: Rename, Duplicate, Delete.', 'Tek bir şey üzerinde, istenene kadar gözden uzak duran birkaç eylem: Yeniden adlandır, Çoğalt, Sil.'),
          t('The overflow of a Button Group: the three dots at its end.', 'Bir Button Group\'un taşan eylemleri: sonundaki üç nokta.'),
        ],
        avoid: [
          t('Picking a value that stays selected: use Select.', 'Seçili kalan bir değer seçmek: Select kullan.'),
          t('Two or three actions that fit on screen: show them in a Button Group.', 'Ekrana sığan iki üç eylem: onları bir Button Group içinde göster.'),
          t('Several of these on one screen: one stretching list is a moment, many are noise.', 'Aynı ekranda birkaç tane: esneyen tek bir liste bir andır, çoğu gürültüdür.'),
        ],
      },
      { type: 'install', item: 'dropdown-menu' },
      {
        type: 'note',
        text: t(
          'The behaviour (keyboard, typeahead, focus, positioning, ARIA) comes from UI SDK, so Dropdown Menu needs `@ui-sdk/core` and `@ui-sdk/react`. The install command adds them at the exact version this was built on: UI SDK is in beta and its API may still change.',
          'Davranış (klavye, harfle arama, odak, konumlandırma, ARIA) UI SDK\'dan gelir; bu yüzden Dropdown Menu `@ui-sdk/core` ve `@ui-sdk/react` paketlerine ihtiyaç duyar. Kurulum komutu onları, bileşenin yazıldığı tam sürümle ekler: UI SDK beta aşamasında ve API\'si hâlâ değişebilir.',
        ),
      },
      h('Usage', 'Kullanım'),
      {
        type: 'code',
        title: 'app.tsx',
        code: `import {
  GlassDropdownMenu,
  GlassDropdownMenuContent,
  GlassDropdownMenuItem,
  GlassDropdownMenuSeparator,
  GlassDropdownMenuTrigger,
} from '@/components/liquid-glass/glass-dropdown-menu'

<GlassDropdownMenu over="center">
  <GlassDropdownMenuTrigger>Options</GlassDropdownMenuTrigger>
  <GlassDropdownMenuContent>
    <GlassDropdownMenuItem onSelect={rename}>Rename</GlassDropdownMenuItem>
    <GlassDropdownMenuItem onSelect={duplicate}>Duplicate</GlassDropdownMenuItem>
    <GlassDropdownMenuSeparator />
    <GlassDropdownMenuItem destructive onSelect={remove}>Delete</GlassDropdownMenuItem>
  </GlassDropdownMenuContent>
</GlassDropdownMenu>`,
      },
      {
        type: 'p',
        text: t(
          'With `over="center"` on `GlassDropdownMenu`, the button itself unfolds into the menu, which settles around it with the button in its middle: Popover\'s opening. `over="edge"` grows it from the button\'s own edge instead, and `from="bottom"` brings it up from below where it comes down from above by default. Closing folds it back into the button. The menu stays where it is instead of flipping, so keep the button away from the top and bottom of the screen. The trigger wears Button\'s clear glass, so it needs something behind it to bend.',
          '`GlassDropdownMenu` üzerinde `over="center"` ile butonun kendisi menüye dönüşür ve menü, buton ortasında kalacak şekilde çevresine oturur: Popover\'ın açılışı. `over="edge"` onu butonun kendi kenarından büyütür; `from="bottom"` ise varsayılan olarak yukarıdan inen menüyü aşağıdan getirir. Kapanışta yeniden butona katlanır. Menü yön değiştirmeden yerinde kalır; bu yüzden butonu ekranın üst ve alt kenarından uzak tut. Tetikleyici Button\'ın berrak camını taşır, bu yüzden bükecek bir arka plana ihtiyaç duyar.',
        ),
      },
      h('Opening on a neck', 'Boyunla açılış'),
      {
        type: 'p',
        text: t(
          'Leave `over` out for Select\'s motion: the list swells out of the whole trigger, the neck between them stretches and snaps, and the items arrive one after another; closing plays it backwards. It flips when there is no room.',
          '`over` vermezsen Select\'in hareketi oynar: liste tetikleyicinin tamamından şişer, aralarındaki boyun esneyip kopar ve öğeler birer birer gelir; kapanış bunu tersine oynatır. Yer yoksa öbür tarafa döner.',
        ),
      },
      { type: 'demo', id: 'glass-dropdown-menu-stretch', title: t('A list that stretches out of its button', 'Butonundan esneyerek çıkan liste') },
      h('Out of a Button Group', 'Bir Button Group\'tan'),
      {
        type: 'p',
        text: t(
          'Wrap one group and the content in the menu, and put the trigger on one of the group\'s items with `asChild`. The whole group is then the anchor: the menu comes out of its body and takes its colour, white included. Wrap only the group that opens the menu.',
          'Tek bir grubu ve içeriği menüyle sar, tetikleyiciyi de `asChild` ile grubun öğelerinden birine koy. Böylece çapa grubun tamamı olur: menü onun gövdesinden çıkar ve rengini alır, beyaz dahil. Yalnızca menüyü açan grubu sar.',
        ),
      },
      {
        type: 'code',
        title: 'toolbar.tsx',
        code: `<GlassDropdownMenu over="center">
  <GlassButtonGroup>
    <GlassDropdownMenuTrigger asChild>
      <GlassButtonGroupItem aria-label="More" className="px-0"><Ellipsis /></GlassButtonGroupItem>
    </GlassDropdownMenuTrigger>
  </GlassButtonGroup>
  <GlassDropdownMenuContent>
    <GlassDropdownMenuItem>Mark as read</GlassDropdownMenuItem>
    <GlassDropdownMenuItem destructive>Delete</GlassDropdownMenuItem>
  </GlassDropdownMenuContent>
</GlassDropdownMenu>`,
      },
      { type: 'demo', id: 'glass-dropdown-menu-group', title: t('The three dots of a toolbar', 'Bir araç çubuğunun üç noktası') },
            { type: 'note', text: t('Speed: the preview above has a Default / Quick switch. Quick plays Emil Kowalski\'s timings; the default is the speed the glass was made with. Set it on one component with `tempo`, or for the whole page once with `setGlassTempo(\'quick\')`; the prop wins over the page. Nothing extra to install.', 'Hız: yukarıdaki önizlemede Varsayılan / Hızlı seçimi var. Hızlı, Emil Kowalski\'nin sürelerini oynar; varsayılan, camın yapıldığı hızdır. Tek bir bileşende `tempo` ile ya da bütün sayfa için bir kez `setGlassTempo(\'quick\')` ile ayarla; prop sayfadakini geçer. Ek bir kurulum gerekmez.') },
      h('API reference', 'API referansı'),
      {
        type: 'props',
        rows: [
          { name: 'tempo', type: "'default' | 'quick'", default: "'default'", description: t('On `GlassDropdownMenu`: `quick`: it opens in 250 ms and closes in 200 (Emil Kowalski\'s timings), the same motion played faster. Left out: the page\'s tempo (`setGlassTempo`), else `default`, the speed it was made with.', '`GlassDropdownMenu` üzerinde: `quick`: 250 ms\'de açılır, 200 ms\'de kapanır (Emil Kowalski\'nin süreleri); aynı hareket, daha hızlı oynar. Verilmezse sayfanın hızı (`setGlassTempo`), o da yoksa `default`, yapıldığı hız.') },
          { name: 'surface', type: "'hybrid' | 'liquid' | 'frosted'", default: "'hybrid'", description: t('On `GlassDropdownMenu`: which glass: `hybrid`, frosted with a bright rim, the clear `liquid` or the milky `frosted` for the control; what opens is always frosted. Without it, the nearest `GlassSurfaceProvider` decides, else `hybrid`.', '`GlassDropdownMenu` üzerinde: hangi cam: parlak kenarlı buzlu `hybrid`, berrak `liquid` ya da sütlü `frosted` (denetimin camı; açılan yüzey hep buzlu). Verilmezse en yakın `GlassSurfaceProvider`, o da yoksa `hybrid`.') },
          { name: 'open / defaultOpen / onOpenChange', type: 'boolean / boolean / (open: boolean) => void', description: t('On `GlassDropdownMenu`: control the menu yourself, or let it keep its own state.', '`GlassDropdownMenu` üzerinde: menüyü kendin yönet ya da kendi durumunu tutsun.') },
          { name: 'over', type: "'center' | 'edge'", description: t('On `GlassDropdownMenu`: the button unfolds into the menu. `center`: the menu settles around it. `edge`: it grows from the button\'s own edge, away from it. Left out, the list swells out of the control on a neck.', '`GlassDropdownMenu` üzerinde: buton menüye dönüşür. `center`: menü çevresine oturur. `edge`: butonun kendi kenarından, ondan uzağa doğru büyür. Verilmezse liste kontrolden bir boyunla şişerek çıkar.') },
          { name: 'from', type: "'top' | 'bottom'", default: "'top'", description: t('On `GlassDropdownMenu`, with `over`: which way the menu comes into place. `top`: the button is thrown down and the menu comes down from above. `bottom`: the other way up.', '`GlassDropdownMenu` üzerinde, `over` ile: menünün yerine hangi yönden geldiği. `top`: buton aşağı savrulur, menü yukarıdan iner. `bottom`: tam tersi.') },
          { name: 'GlassDropdownMenuTrigger asChild', type: 'boolean', default: 'false', description: t('Put the trigger on its single child (a `GlassButtonGroupItem`) instead of a glass button of its own.', 'Tetikleyiciyi kendi cam butonu yerine tek çocuğuna (bir `GlassButtonGroupItem`) koyar.') },
          { name: 'GlassDropdownMenuContent side / align', type: "'top' | 'bottom' / 'start' | 'center' | 'end'", default: "'bottom' / 'center'", description: t('Where the list opens against the trigger: below and centred by default. It flips when there is no room.', 'Listenin tetikleyiciye göre nerede açıldığı: varsayılan olarak altta ve ortalı. Yer yoksa öbür tarafa döner.') },
          { name: 'GlassDropdownMenuContent sideOffset', type: 'number', default: '12', description: t('The gap between the control and the list, where the neck stretches. With `over="center"`, passing it places the menu yourself.', 'Kontrol ile liste arasındaki, boynun esnediği boşluk. `over="center"` ile verilirse menüyü kendin konumlandırırsın.') },
          { name: 'GlassDropdownMenuItem onSelect', type: '() => void', description: t('Runs when the item is pressed; the menu then closes (`closeOnSelect={false}` keeps it open).', 'Öğeye basılınca çalışır; ardından menü kapanır (`closeOnSelect={false}` açık tutar).') },
          { name: 'GlassDropdownMenuItem destructive', type: 'boolean', default: 'false', description: t('Paints the item red, for Delete.', 'Öğeyi kırmızıya boyar; Sil için.') },
          { name: 'GlassDropdownMenuItem disabled', type: 'boolean', default: 'false', description: t('Dimmed and skipped by the keyboard.', 'Soluk; klavye onu atlar.') },
          { name: 'GlassDropdownMenuSeparator', type: 'className', description: t('A hairline between items.', 'Öğeler arasında ince bir çizgi.') },
        ],
      },
      h('Accessibility', 'Erişilebilirlik'),
      {
        type: 'list',
        items: [
          t('A button with `aria-haspopup` that opens a `menu` of `menuitem`s (the WAI-ARIA menu button pattern).', '`menuitem` öğelerinden oluşan bir `menu` açan, `aria-haspopup` taşıyan bir buton (WAI-ARIA menü butonu kalıbı).'),
          t('Arrow keys, Home and End move through the items, typing a letter jumps to a match, Enter runs the item, Escape closes and returns focus to the trigger.', 'Ok tuşları, Home ve End öğeler arasında gezer; bir harf yazmak eşleşene atlar, Enter öğeyi çalıştırır, Escape kapatıp odağı tetikleyiciye döndürür.'),
          t('An icon-only trigger needs an `aria-label`.', 'Yalnız ikonlu tetikleyici `aria-label` ister.'),
          t('With reduced motion the list opens and closes at once. Without WebGL2 it is a plain frosted list.', 'Hareketi azalt açıksa liste anında açılıp kapanır. WebGL2 yoksa düz, buzlu bir listedir.'),
        ],
      },
    ],
  },
  {
    slug: 'popover',
    tempo: true,
    group: 'components',
    title: t('Popover', 'Popover'),
    name: 'GlassPopover',
    description: t(
      'A small surface its button unfolds into, right where the button is: the button lets go of its label, its glass grows over it into the popover and settles, and closing folds it back.',
      'Butonun bulunduğu yerde yayılarak dönüştüğü küçük yüzey: buton etiketini bırakır, camı kendi üstünde büyüyüp popover\'a oturur; kapanış onu geri toplar.',
    ),
    verb: t('Unfold', 'Yayıl'),
    signature: t('The button unfolds into a small surface, right where it is.', 'Buton, bulunduğu yerde küçük bir yüzeye yayılır.'),
    hero: 'glass-popover-basic',
    blocks: [
      {
        type: 'when',
        use: [
          t('A little more about one control, or a few choices for it, without leaving the page: a reminder time, a colour, a short field.', 'Sayfadan ayrılmadan tek bir kontrol hakkında biraz daha fazlası ya da onun için birkaç seçenek: hatırlatma zamanı, renk, kısa bir alan.'),
          t('Content that belongs to the button and should come out of it and go back into it.', 'Butona ait olan, ondan çıkıp ona dönmesi gereken içerik.'),
        ],
        avoid: [
          t('A plain list of actions: use Dropdown Menu. Picking a value for a form: use Select.', 'Düz bir eylem listesi: Dropdown Menu kullan. Bir form için değer seçmek: Select kullan.'),
          t('A hint shown on hover: the button is hidden while the popover is out, so it must be pressed.', 'Üstüne gelince görünen bir ipucu: popover dışarıdayken buton gizlenir, bu yüzden basılması gerekir.'),
        ],
      },
      { type: 'install', item: 'popover' },
      {
        type: 'note',
        text: t(
          'The behaviour (the top layer, positioning, focus, Escape, the outside press, ARIA) comes from UI SDK, so Popover needs `@ui-sdk/core` and `@ui-sdk/react`. The install command adds them at the exact version this was built on: UI SDK is in beta and its API may still change.',
          'Davranış (üst katman, konumlandırma, odak, Escape, dışarı basma, ARIA) UI SDK\'dan gelir; bu yüzden Popover `@ui-sdk/core` ve `@ui-sdk/react` paketlerine ihtiyaç duyar. Kurulum komutu onları, bileşenin yazıldığı tam sürümle ekler: UI SDK beta aşamasında ve API\'si hâlâ değişebilir.',
        ),
      },
      h('Usage', 'Kullanım'),
      {
        type: 'code',
        title: 'app.tsx',
        code: `import {
  GlassPopover,
  GlassPopoverClose,
  GlassPopoverContent,
  GlassPopoverTitle,
  GlassPopoverTrigger,
} from '@/components/liquid-glass/glass-popover'

<GlassPopover>
  <GlassPopoverTrigger>Remind me</GlassPopoverTrigger>
  <GlassPopoverContent>
    <GlassPopoverTitle>Remind me</GlassPopoverTitle>
    <GlassPopoverClose onClick={() => remind('hour')}>In an hour</GlassPopoverClose>
    <GlassPopoverClose onClick={() => remind('tomorrow')}>Tomorrow morning</GlassPopoverClose>
  </GlassPopoverContent>
</GlassPopover>`,
      },
      {
        type: 'p',
        text: t(
          'The popover settles around the button, the button in its middle (`over="edge"` grows it from the button\'s own edge instead, downwards unless `side` says otherwise). Around the button it stays where it is instead of flipping, so keep the button away from the top and bottom of the screen. Opening, the label goes and a surface comes out of the button, in its own frosted glass from the first frame; its own weight throws it a little way and it comes up into place from below (`from="top"` on `GlassPopover`: down from above), it lands a little past its size and settles, and its corners come last. The content is inside from the start, moves with the glass on both sides, and fades up and sharpens as the glass arrives. The press\'s light grows with it and reaches the content, and the shadow goes along. Closing is a calmer motion of its own: the content fades first, the surface slides back into the button and slows as it lands, and the button swells a little as it takes it while its label comes back letter by letter. A press on a Close part lights the surface where it lands, and that light goes into the button with it and fades there. While it is out the button is hidden, so it closes by a press outside, Escape or a Close part.',
          'Popover, buton ortasında kalacak şekilde çevresine oturur (`over="edge"` onu butonun kendi kenarından, `side` aksini söylemedikçe aşağı doğru büyütür). Çevresine oturduğunda yön değiştirmeden yerinde kalır; bu yüzden butonu ekranın üst ve alt kenarından uzak tut. Açılırken etiket kaybolur ve butondan, ilk kareden beri kendi buzlu camını taşıyan bir yüzey çıkar; kendi ağırlığı onu hafifçe savurur ve yerine aşağıdan çıkar (`GlassPopover` üzerinde `from="top"`: yukarıdan iner), boyunu biraz aşıp yerine oturur, köşeleri en son gelir. İçerik baştan beri içeridedir, camla iki yönde birlikte hareket eder ve cam yerine vardıkça belirip netleşir. Basışın ışığı onunla büyür ve içeriğe de ulaşır, gölge de onunla gider. Kapanış kendi başına, daha sakin bir harekettir: önce içerik solar, yüzey butona geri girer ve yaklaşırken yavaşlar, buton da onu alırken hafifçe şişer ve yazısı harf harf geri gelir. Bir Close parçasına basmak yüzeyi basılan yerden aydınlatır; bu ışık yüzeyle birlikte butona girer ve orada söner. Dışarıdayken buton gizlidir; bu yüzden dışarı basarak, Escape ile ya da bir Close parçasıyla kapanır.',
        ),
      },
      h('Your own surface', 'Kendi yüzeyin'),
      {
        type: 'p',
        text: t(
          'The motion is `GlassPopup`\'s second way out, and it is not tied to a popover. For a surface of your own, `useGlassPopup({ opening: \'morph\' })` turns any control into what it opens (a menu, say); the surface should lie over its control, so give its content a negative `sideOffset`, the control\'s height:',
          'Bu hareket `GlassPopup`\'ın ikinci açılışıdır ve yalnızca popover\'a bağlı değildir. Kendi yüzeyin için `useGlassPopup({ opening: \'morph\' })`, herhangi bir kontrolü açtığı şeye (örneğin bir menüye) dönüştürür; yüzey kontrolünün üstüne oturmalıdır, bu yüzden içeriğe kontrolün yüksekliği kadar negatif `sideOffset` ver:',
        ),
      },
      {
        type: 'code',
        title: 'menu.tsx',
        code: `import { GlassPopupAnchor, GlassPopupSurface, useGlassPopup } from '@/components/liquid-glass'

const popup = useGlassPopup({ opening: 'morph' })

<MenuTrigger data-glass-host className="rounded-full px-5 h-12 bg-white/60 dark:bg-white/10">
  <GlassPopupAnchor popup={popup} />
  <span>Actions</span>
</MenuTrigger>
<MenuContent data-glass-popup data-glass-skip sideOffset={-48} className="rounded-3xl p-1.5">
  <GlassPopupSurface popup={popup} />
  <div data-glass-list>
    <MenuItem>Rename</MenuItem>
    <MenuItem>Duplicate</MenuItem>
  </div>
</MenuContent>`,
      },
      {
        type: 'list',
        items: [
          t('What rides the glass is the element marked `data-glass-list` (or `role="menu"` / `role="listbox"`) inside the content: wrap your content in one.', 'Camla birlikte taşınan şey, içeriğin içindeki `data-glass-list` (ya da `role="menu"` / `role="listbox"`) işaretli öğedir: içeriğini bir tanesine sar.'),
          t('The control keeps its place while the surface is out, with its label hidden: it is the surface now.', 'Yüzey dışarıdayken kontrol yerini korur, etiketi gizlenir: artık yüzeyin kendisidir.'),
          t('The surface takes its corners from the content\'s own `rounded-*` class.', 'Yüzey köşelerini içeriğin kendi `rounded-*` sınıfından alır.'),
        ],
      },
            { type: 'note', text: t('Speed: the preview above has a Default / Quick switch. Quick plays Emil Kowalski\'s timings; the default is the speed the glass was made with. Set it on one component with `tempo`, or for the whole page once with `setGlassTempo(\'quick\')`; the prop wins over the page. Nothing extra to install.', 'Hız: yukarıdaki önizlemede Varsayılan / Hızlı seçimi var. Hızlı, Emil Kowalski\'nin sürelerini oynar; varsayılan, camın yapıldığı hızdır. Tek bir bileşende `tempo` ile ya da bütün sayfa için bir kez `setGlassTempo(\'quick\')` ile ayarla; prop sayfadakini geçer. Ek bir kurulum gerekmez.') },
      h('API reference', 'API referansı'),
      {
        type: 'props',
        rows: [
          { name: 'tempo', type: "'default' | 'quick'", default: "'default'", description: t('On `GlassPopover`: `quick`: it opens in 250 ms and closes in 200 (Emil Kowalski\'s timings), the same motion played faster. Left out: the page\'s tempo (`setGlassTempo`), else `default`, the speed it was made with.', '`GlassPopover` üzerinde: `quick`: 250 ms\'de açılır, 200 ms\'de kapanır (Emil Kowalski\'nin süreleri); aynı hareket, daha hızlı oynar. Verilmezse sayfanın hızı (`setGlassTempo`), o da yoksa `default`, yapıldığı hız.') },
          { name: 'surface', type: "'hybrid' | 'liquid' | 'frosted'", default: "'hybrid'", description: t('On `GlassPopover`: which glass: `hybrid`, frosted with a bright rim, the clear `liquid` or the milky `frosted` for the control; what opens is always frosted. Without it, the nearest `GlassSurfaceProvider` decides, else `hybrid`.', '`GlassPopover` üzerinde: hangi cam: parlak kenarlı buzlu `hybrid`, berrak `liquid` ya da sütlü `frosted` (denetimin camı; açılan yüzey hep buzlu). Verilmezse en yakın `GlassSurfaceProvider`, o da yoksa `hybrid`.') },
          { name: 'open / defaultOpen / onOpenChange', type: 'boolean / boolean / (open: boolean) => void', description: t('On `GlassPopover`: control the popover yourself, or let it keep its own state.', '`GlassPopover` üzerinde: popover\'ı kendin yönet ya da kendi durumunu tutsun.') },
          { name: 'modal', type: "boolean | 'trap-focus'", default: 'false', description: t('`false` leaves the page usable, and focus leaving the popover closes it; `true` makes the page inert.', '`false` sayfayı kullanılabilir bırakır, odak popover\'dan çıkınca kapanır; `true` sayfayı etkisiz kılar.') },
          { name: 'GlassPopoverTrigger className', type: 'string', description: t('Classes for the button: 3rem tall with Button\'s glass by default. Any height works: the popover follows it.', 'Buton için sınıflar: varsayılan olarak 3rem yüksekliğinde ve Button\'ın camını taşır. Her yükseklik olur: popover onu izler.') },
          { name: 'from', type: "'bottom' | 'top'", default: "'bottom'", description: t('On `GlassPopover`: which way the popover comes into place. `bottom`: the button is thrown up and the popover comes up from below. `top`: the button is thrown down and it comes down from above.', '`GlassPopover` üzerinde: popover\'ın yerine hangi yönden geldiği. `bottom`: buton yukarı savrulur, popover aşağıdan çıkar. `top`: buton aşağı savrulur, popover yukarıdan iner.') },
          { name: 'GlassPopoverContent over', type: "'center' | 'edge'", default: "'center'", description: t('Where it lies over the button: around it, the button in its middle, or from the button\'s own edge.', 'Butonun üstünde nereye oturduğu: buton ortasında kalacak şekilde çevresine ya da butonun kendi kenarından.') },
          { name: 'GlassPopoverContent side / align', type: "'top' | 'bottom' / 'start' | 'center' | 'end'", default: "'bottom' / 'center'", description: t('`side`, with `over="edge"`: which way it grows from the button (down or up); it flips when there is no room. `align`: how it lines up with the button.', '`side`, `over="edge"` ile: butondan hangi yöne büyüdüğü (aşağı ya da yukarı); yer yoksa ters döner. `align`: butonla nasıl hizalandığı.') },
          { name: 'GlassPopoverContent sideOffset', type: 'number', description: t('Place it yourself. Left out, the popover lies over the button as `over` says.', 'Yerini kendin belirle. Verilmezse popover, `over` ne diyorsa butonun üstüne öyle oturur.') },
          { name: 'GlassPopoverContent className', type: 'string', description: t('Classes for the popover: `w-72`, `rounded-[26px]`, `p-4` by default.', 'Popover için sınıflar: varsayılan olarak `w-72`, `rounded-[26px]`, `p-4`.') },
          { name: 'GlassPopoverTitle / GlassPopoverDescription', type: 'className', description: t('Name the popover and say what it is for.', 'Popover\'ı adlandırır ve ne için olduğunu söyler.') },
          { name: 'GlassPopoverClose variant', type: "'quiet' | 'solid'", default: "'quiet'", description: t('A soft button in the popover\'s own tone, or the main action. It closes the popover; `onClick` runs as it does.', 'Popover\'ın kendi tonunda yumuşak bir buton ya da ana eylem. Popover\'ı kapatır; `onClick` o sırada çalışır.') },
        ],
      },
      h('Accessibility', 'Erişilebilirlik'),
      {
        type: 'list',
        items: [
          t('A button with `aria-expanded` that opens a `dialog` named by its title.', 'Adını başlığından alan bir `dialog` açan, `aria-expanded` taşıyan bir buton.'),
          t('Focus moves into the popover as it opens. Escape, a press outside, focus leaving and every Close part close it, and focus returns to the button.', 'Açılırken odak popover\'a geçer. Escape, dışarı basma, odağın çıkması ve her Close parçası onu kapatır; odak butona döner.'),
          t('An icon-only button needs an `aria-label`.', 'Yalnız ikonlu buton `aria-label` ister.'),
          t('With reduced motion the popover opens and closes at once. Without WebGL2 it is a plain frosted panel.', 'Hareketi azalt açıksa popover anında açılıp kapanır. WebGL2 yoksa düz, buzlu bir paneldir.'),
        ],
      },
    ],
  },
  {
    slug: 'menu',
    tempo: true,
    group: 'components',
    title: t('Menu', 'Menu'),
    name: 'GlassMenu',
    description: t(
      'A menu its button grows into: the button\'s own glass is thrown towards where the menu lies, below, above or beside it, swells into it and settles, and shrinks back into the button to close. With submenus, checkbox and radio items, groups and shortcuts.',
      'Butonunun büyüyerek dönüştüğü menü: butonun kendi camı menünün durduğu yere, alta, üste ya da yana doğru fırlar, şişerek menüye dönüşüp oturur; kapanırken butona geri küçülür. Alt menüler, onay ve seçim öğeleri, gruplar ve kısayollarla.',
    ),
    verb: t('Grow', 'Büyü'),
    signature: t('The button\'s glass grows into a full menu, on whichever side the menu lies.', 'Butonun camı, menü hangi yanda duruyorsa oraya doğru büyüyüp tam bir menüye dönüşür.'),
    hero: 'glass-menu-basic',
    blocks: [
      {
        type: 'when',
        use: [
          t('A menu with structure: options that stay checked, one choice among a few, groups with a label, a submenu.', 'Yapısı olan bir menü: işaretli kalan seçenekler, birkaç seçenekten biri, etiketli gruplar, bir alt menü.'),
          t('A menu that must open to one side: above a bottom bar, beside a sidebar row.', 'Belli bir yana açılması gereken menü: alttaki bir çubuğun üstüne, kenar çubuğundaki bir satırın yanına.'),
          t('The three dots of a card or a row: a small round button that becomes its menu.', 'Bir kartın ya da satırın üç noktası: menüsüne dönüşen küçük, yuvarlak bir buton.'),
        ],
        avoid: [
          t('A few plain actions out of a button or a Button Group: use Dropdown Menu.', 'Bir butondan ya da Button Group\'tan çıkan birkaç yalın eylem: Dropdown Menu kullan.'),
          t('Picking a value that stays shown on the control: use Select.', 'Kontrolün üstünde görünür kalan bir değer seçmek: Select kullan.'),
          t('A short form or a note about one control: use Popover.', 'Tek bir kontrolle ilgili kısa bir form ya da not: Popover kullan.'),
        ],
      },
      { type: 'install', item: 'menu' },
      {
        type: 'note',
        text: t(
          'The behaviour (keyboard, typeahead, focus, submenus, positioning, ARIA) comes from UI SDK, so Menu needs `@ui-sdk/core` and `@ui-sdk/react`. The install command adds them at the exact version this was built on: UI SDK is in beta and its API may still change.',
          'Davranış (klavye, harfle arama, odak, alt menüler, konumlandırma, ARIA) UI SDK\'dan gelir; bu yüzden Menu `@ui-sdk/core` ve `@ui-sdk/react` paketlerine ihtiyaç duyar. Kurulum komutu onları, bileşenin yazıldığı tam sürümle ekler: UI SDK beta aşamasında ve API\'si hâlâ değişebilir.',
        ),
      },
      h('Usage', 'Kullanım'),
      {
        type: 'code',
        title: 'app.tsx',
        code: `import {
  GlassMenu,
  GlassMenuContent,
  GlassMenuItem,
  GlassMenuSeparator,
  GlassMenuTrigger,
} from '@/components/liquid-glass/glass-menu'

<GlassMenu>
  <GlassMenuTrigger aria-label="More" className="w-12 px-0"><Ellipsis /></GlassMenuTrigger>
  <GlassMenuContent align="end">
    <GlassMenuItem onSelect={save}>Save to library</GlassMenuItem>
    <GlassMenuItem onSelect={share}>Share</GlassMenuItem>
    <GlassMenuSeparator />
    <GlassMenuItem destructive onSelect={remove}>Delete</GlassMenuItem>
  </GlassMenuContent>
</GlassMenu>`,
      },
      {
        type: 'p',
        text: t(
          'The button\'s glass is the menu. Pressed, its outline is thrown towards the menu as a pill and swells into it: the edge that faces the menu runs ahead on a spring of its own and the size follows on another, so the edge by the button is carried along behind the body, the glass lands a little past the menu and comes back to it, and only then takes the menu\'s own corners. The button\'s label goes at once, and the items come into focus under the glass a little larger than they are and settle to their size. The opening was measured frame by frame on a recording of a native context menu and is played over this menu\'s own time (`MENU` in `engine.ts`). While the menu is out the button is not there: it has become the menu. Closing, the glass shrinks back into the button, box to box, and a close turned round half way carries on from where it is, at the speed it has. The trigger wears Button\'s clear glass, so it needs something behind it to bend.',
          'Butonun camı menünün kendisidir. Basılınca dış hattı bir hap olarak menüye doğru fırlar ve şişerek ona dönüşür: menüye bakan kenar kendi yayıyla önden gider, boyut başka bir yayla onu izler; böylece butondaki kenar gövdenin peşinden sürüklenir, cam menüyü biraz aşıp geri gelir ve ancak o zaman menünün kendi köşelerini alır. Butonun etiketi hemen gider; öğeler camın altında, olduklarından biraz büyük netleşir ve kendi boyutlarına oturur. Açılış, yerel bir bağlam menüsünün kaydında kare kare ölçüldü ve bu menünün kendi süresine yayıldı (`engine.ts` içindeki `MENU`). Menü açıkken buton orada değildir: menüye dönüşmüştür. Kapanırken cam kutudan kutuya butona geri küçülür; yarı yolda geri çevrilen bir kapanış, bulunduğu yerden ve o anki hızıyla devam eder. Tetikleyici Button\'ın berrak camını taşır, bu yüzden bükecek bir arka plana ihtiyaç duyar.',
        ),
      },
      h('On any side', 'Her yana'),
      {
        type: 'p',
        text: t(
          '`side` on `GlassMenuContent` says where the menu lies (`bottom`, `top`, `left`, `right`) and `align` how it lines up with the button (`start`, `center`, `end`). The glass finds its own way there, and the menu flips to the other side when there is no room.',
          '`GlassMenuContent` üzerindeki `side` menünün nerede durduğunu (`bottom`, `top`, `left`, `right`), `align` ise butonla nasıl hizalandığını (`start`, `center`, `end`) söyler. Cam oraya kendi yolunu bulur; yer yoksa menü öbür tarafa döner.',
        ),
      },
      { type: 'demo', id: 'glass-menu-sides', title: t('Four buttons, four sides', 'Dört buton, dört yan') },
      h('Options, groups and shortcuts', 'Seçenekler, gruplar ve kısayollar'),
      {
        type: 'p',
        text: t(
          '`GlassMenuCheckboxItem` is an option that stays on or off, and `GlassMenuRadioItem`s in a `GlassMenuRadioGroup` share one value. Both keep the menu open, so several can be set in one visit. `GlassMenuGroup` with a `GlassMenuLabel` names a set of items. An item with a `shortcut` shows its keys through `GlassMenuShortcut`.',
          '`GlassMenuCheckboxItem` açık ya da kapalı kalan bir seçenektir; bir `GlassMenuRadioGroup` içindeki `GlassMenuRadioItem` öğeleri tek bir değeri paylaşır. İkisi de menüyü açık tutar; böylece tek seferde birkaçı ayarlanabilir. `GlassMenuLabel` taşıyan bir `GlassMenuGroup` bir öğe kümesine ad verir. `shortcut` verilen öğe, tuşlarını `GlassMenuShortcut` ile gösterir.',
        ),
      },
      { type: 'demo', id: 'glass-menu-options', title: t('A view menu', 'Bir görünüm menüsü') },
      h('Submenus', 'Alt menüler'),
      {
        type: 'p',
        text: t(
          'Put a `GlassMenuSub` among the items, with a `GlassMenuSubTrigger` and a `GlassMenuSubContent` inside. The row opens its submenu on hover, on a press and with the arrow key; the submenu is a card of the same glass that fades in beside its row. The menu at the top of the page has one.',
          'Öğelerin arasına, içinde bir `GlassMenuSubTrigger` ve bir `GlassMenuSubContent` olan bir `GlassMenuSub` koy. Satır, alt menüsünü üzerine gelince, basınca ve ok tuşuyla açar; alt menü, satırının yanında belirerek açılan aynı camdan bir karttır. Sayfanın başındaki menüde bir tane var.',
        ),
      },
      {
        type: 'code',
        title: 'submenu.tsx',
        code: `<GlassMenuContent>
  <GlassMenuItem>Share</GlassMenuItem>
  <GlassMenuSub>
    <GlassMenuSubTrigger>Move to</GlassMenuSubTrigger>
    <GlassMenuSubContent>
      <GlassMenuItem>Favourites</GlassMenuItem>
      <GlassMenuItem>Archive</GlassMenuItem>
    </GlassMenuSubContent>
  </GlassMenuSub>
</GlassMenuContent>`,
      },
      h('Out of a button group', 'Bir buton grubundan'),
      {
        type: 'p',
        text: t(
          'Wrap a GlassButtonGroup and the content in the menu, and put the trigger on one of the group\'s items with `asChild`. The whole group\'s glass is then the one that grows into the menu, and the menu takes its colour.',
          'Bir GlassButtonGroup\'u ve içeriği menüyle sar, tetikleyiciyi `asChild` ile grubun öğelerinden birine koy. Böylece menüye doğru büyüyen cam, bütün grubun camı olur ve menü onun rengini alır.',
        ),
      },
      {
        type: 'code',
        title: 'toolbar.tsx',
        code: `<GlassMenu>
  <GlassButtonGroup>
    <GlassMenuTrigger asChild>
      <GlassButtonGroupItem aria-label="More" className="px-0"><Ellipsis /></GlassButtonGroupItem>
    </GlassMenuTrigger>
  </GlassButtonGroup>
  <GlassMenuContent align="end">
    <GlassMenuItem>Mark as read</GlassMenuItem>
    <GlassMenuItem destructive>Delete</GlassMenuItem>
  </GlassMenuContent>
</GlassMenu>`,
      },
      { type: 'demo', id: 'glass-button-group-basic', title: t('The three dots of a toolbar', 'Bir araç çubuğunun üç noktası') },
      h('The motion on your own popup', 'Hareketi kendi açılır yüzeyinde kullanmak'),
      {
        type: 'p',
        text: t(
          'Menu is built on `GlassPopup`: `useGlassPopup({ opening: \'grow\' })` gives any control that opens a surface the same motion, with `GlassPopupAnchor` as the control\'s first child and `GlassPopupSurface` as the content\'s. Wrap the content\'s children in an element with `data-glass-list`. The numbers (the spring, which side leads, when the label goes and the content shows) are `MENU` in `engine.ts`.',
          'Menu, `GlassPopup` üzerine kuruludur: `useGlassPopup({ opening: \'grow\' })`, bir yüzey açan her kontrole aynı hareketi verir; `GlassPopupAnchor` kontrolün, `GlassPopupSurface` içeriğin ilk çocuğu olur. İçeriğin çocuklarını `data-glass-list` taşıyan bir öğeyle sar. Sayılar (yay, hangi kenarın önden gittiği, etiketin ne zaman gidip içeriğin ne zaman göründüğü) `engine.ts` içindeki `MENU` sabitindedir.',
        ),
      },
            { type: 'note', text: t('Speed: the preview above has a Default / Quick switch. Quick plays Emil Kowalski\'s timings; the default is the speed the glass was made with. Set it on one component with `tempo`, or for the whole page once with `setGlassTempo(\'quick\')`; the prop wins over the page. Nothing extra to install.', 'Hız: yukarıdaki önizlemede Varsayılan / Hızlı seçimi var. Hızlı, Emil Kowalski\'nin sürelerini oynar; varsayılan, camın yapıldığı hızdır. Tek bir bileşende `tempo` ile ya da bütün sayfa için bir kez `setGlassTempo(\'quick\')` ile ayarla; prop sayfadakini geçer. Ek bir kurulum gerekmez.') },
      h('API reference', 'API referansı'),
      {
        type: 'props',
        rows: [
          { name: 'tempo', type: "'default' | 'quick'", default: "'default'", description: t('On `GlassMenu`: `quick`: it opens in 250 ms and closes in 200 (Emil Kowalski\'s timings), the same motion played faster. Left out: the page\'s tempo (`setGlassTempo`), else `default`, the speed it was made with.', '`GlassMenu` üzerinde: `quick`: 250 ms\'de açılır, 200 ms\'de kapanır (Emil Kowalski\'nin süreleri); aynı hareket, daha hızlı oynar. Verilmezse sayfanın hızı (`setGlassTempo`), o da yoksa `default`, yapıldığı hız.') },
          { name: 'surface', type: "'hybrid' | 'liquid' | 'frosted'", default: "'hybrid'", description: t('On `GlassMenu`: which glass: `hybrid`, frosted with a bright rim, the clear `liquid` or the milky `frosted` for the control; what opens is always frosted. Without it, the nearest `GlassSurfaceProvider` decides, else `hybrid`.', '`GlassMenu` üzerinde: hangi cam: parlak kenarlı buzlu `hybrid`, berrak `liquid` ya da sütlü `frosted` (denetimin camı; açılan yüzey hep buzlu). Verilmezse en yakın `GlassSurfaceProvider`, o da yoksa `hybrid`.') },
          { name: 'open / defaultOpen / onOpenChange', type: 'boolean / boolean / (open: boolean) => void', description: t('On `GlassMenu`: control the menu yourself, or let it keep its own state.', '`GlassMenu` üzerinde: menüyü kendin yönet ya da kendi durumunu tutsun.') },
          { name: 'GlassMenuTrigger className', type: 'string', description: t('The button is a pill 48px tall. `w-12 px-0` makes it round for a single icon (give it an `aria-label`).', 'Buton 48px yüksekliğinde bir haptır. `w-12 px-0` onu tek bir ikon için yuvarlak yapar (`aria-label` ver).') },
          { name: 'GlassMenuTrigger asChild', type: 'boolean', default: 'false', description: t('Put the trigger on its single child (a `GlassButtonGroupItem`) instead of a glass button of its own: the group\'s glass grows into the menu.', 'Tetikleyiciyi kendi cam butonu yerine tek çocuğuna (bir `GlassButtonGroupItem`) koyar: menüye doğru büyüyen, grubun camı olur.') },
          { name: 'GlassMenuContent side', type: "'bottom' | 'top' | 'left' | 'right'", default: "'bottom'", description: t('Where the menu lies against its button. It flips when there is no room.', 'Menünün butona göre nerede durduğu. Yer yoksa öbür tarafa döner.') },
          { name: 'GlassMenuContent align', type: "'start' | 'center' | 'end'", default: "'start'", description: t('How the menu lines up with the button along that side.', 'Menünün o kenar boyunca butonla nasıl hizalandığı.') },
          { name: 'GlassMenuContent sideOffset', type: 'number', default: '8', description: t('The gap between the button and the menu, in px.', 'Buton ile menü arasındaki boşluk, px olarak.') },
          { name: 'GlassMenuItem onSelect', type: '() => void', description: t('Runs when the item is pressed; the menu then closes (`closeOnSelect={false}` keeps it open).', 'Öğeye basılınca çalışır; ardından menü kapanır (`closeOnSelect={false}` açık tutar).') },
          { name: 'GlassMenuItem destructive / disabled', type: 'boolean', default: 'false', description: t('`destructive` paints the item red, for Delete. `disabled` dims it and the keyboard skips it.', '`destructive` öğeyi kırmızıya boyar; Sil için. `disabled` onu soluklaştırır, klavye de atlar.') },
          { name: 'GlassMenuItem shortcut', type: 'string', description: t('The item\'s keys, as `Mod+R`. Put a `GlassMenuShortcut` inside the item to show them.', 'Öğenin tuşları, `Mod+R` biçiminde. Göstermek için öğenin içine bir `GlassMenuShortcut` koy.') },
          { name: 'GlassMenuCheckboxItem value', type: 'string', description: t('Names the option (required).', 'Seçeneğe ad verir (zorunlu).') },
          { name: 'GlassMenuCheckboxItem checked / defaultChecked / onCheckedChange', type: 'boolean / boolean / (checked: boolean) => void', description: t('The option\'s state, yours or its own. A check shows at its end while it is on.', 'Seçeneğin durumu; senin ya da kendi tuttuğu. Açıkken sonunda bir onay işareti görünür.') },
          { name: 'GlassMenuRadioGroup value / defaultValue / onValueChange', type: 'string / string / (value: string) => void', description: t('The one value its `GlassMenuRadioItem`s share; each item carries its own `value`.', 'İçindeki `GlassMenuRadioItem` öğelerinin paylaştığı tek değer; her öğe kendi `value` değerini taşır.') },
          { name: 'GlassMenuGroup / GlassMenuLabel', type: 'children', description: t('A set of items and its quiet heading.', 'Bir öğe kümesi ve onun sakin başlığı.') },
          { name: 'GlassMenuSeparator', type: 'className', description: t('A hairline between items.', 'Öğeler arasında ince bir çizgi.') },
          { name: 'GlassMenuSub / GlassMenuSubTrigger / GlassMenuSubContent', type: 'children', description: t('A submenu, the row that opens it and its card. `GlassMenuSubContent` takes `side`, `align` and `sideOffset` too.', 'Bir alt menü, onu açan satır ve kartı. `GlassMenuSubContent` de `side`, `align` ve `sideOffset` alır.') },
        ],
      },
      h('Accessibility', 'Erişilebilirlik'),
      {
        type: 'list',
        items: [
          t('A button with `aria-haspopup` that opens a `menu` of `menuitem`, `menuitemcheckbox` and `menuitemradio` rows (the WAI-ARIA menu button pattern).', '`menuitem`, `menuitemcheckbox` ve `menuitemradio` satırlarından oluşan bir `menu` açan, `aria-haspopup` taşıyan bir buton (WAI-ARIA menü butonu kalıbı).'),
          t('Arrow keys, Home and End move through the items, typing a letter jumps to a match, Enter or Space runs the item. The right arrow opens a submenu and the left arrow closes it. Escape closes the menu and returns focus to the button.', 'Ok tuşları, Home ve End öğeler arasında gezer; bir harf yazmak eşleşene atlar, Enter ya da Boşluk öğeyi çalıştırır. Sağ ok alt menüyü açar, sol ok kapatır. Escape menüyü kapatıp odağı butona döndürür.'),
          t('The button is hidden while the menu is out, and still there for the keyboard and for screen readers: focus returns to it on close.', 'Menü açıkken buton görünmez, ama klavye ve ekran okuyucular için oradadır: kapanınca odak ona döner.'),
          t('An icon-only button needs an `aria-label`.', 'Yalnız ikonlu buton `aria-label` ister.'),
          t('With reduced motion the menu opens and closes at once. Without WebGL2 it is a plain frosted list.', 'Hareketi azalt açıksa menü anında açılıp kapanır. WebGL2 yoksa düz, buzlu bir listedir.'),
        ],
      },
    ],
  },
  {
    slug: 'search',
    tempo: true,
    group: 'components',
    title: t('Search', 'Search'),
    name: 'GlassSearch',
    description: t(
      'A search field that looks in several layers at once. Left empty, it lets its layers bud off its end as droplets; typed in, they melt back and the field grows down into its results.',
      'Aynı anda birkaç katmanda arayan arama alanı. Boş bırakılınca katmanlarını ucundan damla damla salar; yazınca damlalar geri erir ve alan aşağı doğru sonuçlarına büyür.',
    ),
    verb: t('Find', 'Bul'),
    signature: t('One field, several layers: they bud off as droplets when you wait, and answer together when you type.', 'Tek alan, birkaç katman: bekleyince damla damla ayrılırlar, yazınca birlikte cevap verirler.'),
    hero: 'glass-search-basic',
    blocks: [
      {
        type: 'when',
        use: [
          t('Finding one thing among several kinds of things from a single field: apps, files, people, actions.', 'Tek bir alandan birkaç türün içinde tek bir şeyi bulmak: uygulamalar, dosyalar, kişiler, eylemler.'),
          t('A command palette that lives on the page instead of in a dialog.', 'Bir pencerede değil, sayfanın üstünde duran bir komut paleti.'),
          t('Sources that answer at different speeds: each layer joins the list when it is ready.', 'Farklı hızlarda cevap veren kaynaklar: her katman hazır olduğunda listeye katılır.'),
        ],
        avoid: [
          t('Picking a value for a form: use Select.', 'Bir form için değer seçmek: Select kullan.'),
          t('A handful of known actions: use Menu or Dropdown Menu.', 'Bilinen birkaç eylem: Menu ya da Dropdown Menu kullan.'),
          t('Filtering one list of one kind of thing: a plain input does it. The layers are the point here.', 'Tek türden tek bir listeyi süzmek: düz bir giriş alanı yeter. Buradaki mesele katmanlar.'),
        ],
      },
      { type: 'install', item: 'search' },
      {
        type: 'note',
        text: t(
          'The behaviour (the list, the highlight and arrow keys, Enter, the announcements, ARIA) comes from UI SDK\'s Command, so Search needs `@ui-sdk/core` and `@ui-sdk/react`. The install command adds them at the exact version this was built on: UI SDK is in beta and its API may still change.',
          'Davranış (liste, vurgu ve ok tuşları, Enter, duyurular, ARIA) UI SDK\'nın Command\'ından gelir; bu yüzden Search `@ui-sdk/core` ve `@ui-sdk/react` paketlerine ihtiyaç duyar. Kurulum komutu onları, bileşenin yazıldığı tam sürümle ekler: UI SDK beta aşamasında ve API\'si hâlâ değişebilir.',
        ),
      },
      h('Usage', 'Kullanım'),
      {
        type: 'code',
        title: 'app.tsx',
        code: `import { GlassSearch } from '@/components/liquid-glass/glass-search'

<GlassSearch
  label="Search"
  placeholder="Search"
  className="w-full max-w-md"
  onAction={(item, layer) => open(layer.value, item.value)}
  layers={[
    {
      value: 'apps',
      label: 'Apps',
      icon: <LayoutGrid />,
      items: [
        { value: 'notes', label: 'Notes' },
        { value: 'quran', label: 'Quran' },
      ],
    },
    {
      value: 'people',
      label: 'People',
      icon: <Users />,
      items: [{ value: 'muadh', label: 'Muadh ibn Jabal', description: 'Teacher of Yemen' }],
    },
  ]}
/>`,
      },
      {
        type: 'p',
        text: t(
          'Left empty under focus or the pointer for two seconds, the field pulls its end back and its layers come out of it as one string of droplets: small at first, growing as they spread, the nearest pinching off where it belongs, then each of the others letting go of the next. Their icons ride with them and, in order, fade up, grow from their centre and clear out of a blur as they land. Type, and the droplets melt back in one quick motion, the best match completes what you typed, and the field grows down into its results; empty it and the glass shuts over them from below, softly, on a spring with some weight. It is one body of glass from start to end, shaded for the height it has at rest, with a hairline of dark on its very edge. Its face is frosted and takes only a little of the kit\'s light; its rim keeps the light, which leans towards the pointer as it moves around the field, and its shadow is Card\'s. The glass is clear, so it needs something behind it to bend.',
          'Odak ya da imleç altında iki saniye boş kalınca alan ucunu geri çeker ve katmanları ondan tek bir damla dizisi olarak çıkar: önce küçük, yayıldıkça büyüyen; önce en yakındaki kendi yerinde kopar, sonra diğerleri birbirinden. İkonları onlarla birlikte gider ve yerlerine vardıkça, sırayla, belirir, merkezinden büyür ve bulanıktan netleşir. Yazınca damlalar tek bir hızlı hareketle geri erir, en iyi eşleşme yazdığını tamamlar ve alan aşağı doğru sonuçlarına büyür; boşaltınca cam, ağırlığı olan bir yayla, alttan onların üstüne yumuşakça kapanır. Baştan sona tek bir cam gövdedir ve durduğu hâlin yüksekliğine göre gölgelenir; en dış kenarında çok ince koyu bir çizgi vardır. Yüzeyi buzludur ve kitin ışığından yalnızca biraz alır; kenarı ışığını korur ve imleç alanın etrafında gezdikçe ona doğru yatar; gölgesi Card\'ın gölgesidir. Cam berraktır, bu yüzden bükecek bir arka plana ihtiyaç duyar.',
        ),
      },
      h('Layers', 'Katmanlar'),
      {
        type: 'p',
        text: t(
          'A layer is a kind of thing to look in. Give it `items` when you have them up front: typing ranks them (the start of the label first, then the start of a word, then anywhere, then `keywords`), without case or accents. Give it `search` when the answer takes a while: it is called with what was typed and aborted when that changes, and what it resolves with joins the list when it arrives. Layers that answered line up as chips above the results. Press a droplet or a chip and the field looks in that layer alone; it shows in the field, and Backspace in the empty field lets it go. Up to four layers bud off as droplets, as many as leave the field at least 120px to type in; any others show only as chips.',
          'Katman, içinde aranacak bir türdür. Elindeyse `items` ver: yazdıkça sıralanır (önce etiketin başı, sonra bir kelimenin başı, sonra herhangi bir yeri, sonra `keywords`), büyük-küçük harf ve aksan ayırmadan. Cevap zaman alıyorsa `search` ver: yazılanla çağrılır, yazı değişince iptal edilir ve döndürdüğü sonuçlar geldiklerinde listeye katılır. Cevap veren katmanlar sonuçların üstünde çip olarak dizilir. Bir damlaya ya da çipe basınca alan yalnızca o katmanda arar; katman alanın içinde görünür ve boş alanda Backspace onu bırakır. En fazla dört katman damla olarak ayrılır; alana yazmak için en az 120px bırakacak kadarı. Diğerleri yalnızca çip olarak görünür.',
        ),
      },
      {
        type: 'code',
        title: 'layers.tsx',
        code: `const layers: GlassSearchLayer[] = [
  // Known up front: ranked as you type.
  { value: 'apps', label: 'Apps', icon: <LayoutGrid />, items: apps },
  // Takes a while: joins the list when it resolves.
  {
    value: 'files',
    label: 'Files',
    icon: <Folder />,
    search: async (query, signal) => {
      const response = await fetch(\`/api/files?q=\${encodeURIComponent(query)}\`, { signal })
      return response.json()
    },
  },
]`,
      },
            { type: 'note', text: t('Speed: the preview above has a Default / Quick switch. Quick plays Emil Kowalski\'s timings; the default is the speed the glass was made with. Set it on one component with `tempo`, or for the whole page once with `setGlassTempo(\'quick\')`; the prop wins over the page. Nothing extra to install.', 'Hız: yukarıdaki önizlemede Varsayılan / Hızlı seçimi var. Hızlı, Emil Kowalski\'nin sürelerini oynar; varsayılan, camın yapıldığı hızdır. Tek bir bileşende `tempo` ile ya da bütün sayfa için bir kez `setGlassTempo(\'quick\')` ile ayarla; prop sayfadakini geçer. Ek bir kurulum gerekmez.') },
      h('API reference', 'API referansı'),
      {
        type: 'props',
        rows: [
          { name: 'tempo', type: "'default' | 'quick'", default: "'default'", description: t('On `GlassSearch`: `quick`: it opens in 250 ms and closes in 200 (Emil Kowalski\'s timings), the same motion played faster. Left out: the page\'s tempo (`setGlassTempo`), else `default`, the speed it was made with.', '`GlassSearch` üzerinde: `quick`: 250 ms\'de açılır, 200 ms\'de kapanır (Emil Kowalski\'nin süreleri); aynı hareket, daha hızlı oynar. Verilmezse sayfanın hızı (`setGlassTempo`), o da yoksa `default`, yapıldığı hız.') },
          { name: 'layers', type: 'GlassSearchLayer[]', description: t('What the field looks in, in order: `{ value, label, icon, items?, search? }`.', 'Alanın içinde aradığı katmanlar, sırasıyla: `{ value, label, icon, items?, search? }`.') },
          { name: 'layers[].items', type: '{ value: string; label: string; description?: string; icon?: ReactNode; keywords?: string[]; disabled?: boolean }[]', description: t('Results known up front. Typing ranks them.', 'Baştan bilinen sonuçlar. Yazdıkça sıralanır.') },
          { name: 'layers[].search', type: '(query: string, signal: AbortSignal) => Promise<GlassSearchItem[]>', description: t('Results that take a while. Aborted when the text changes; what it resolves with is ranked, not filtered again.', 'Zaman alan sonuçlar. Yazı değişince iptal edilir; döndürdükleri yeniden süzülmez, yalnızca sıralanır.') },
          { name: 'label', type: 'string', description: t('The field\'s accessible name.', 'Alanın erişilebilir adı.') },
          { name: 'placeholder', type: 'string', description: t('Shown while the field is empty. One too long for the field flows through it without end, as a marquee does.', 'Alan boşken görünür. Alana sığmayacak kadar uzunsa, kayan yazı gibi durmadan içinden akar.') },
          { name: 'onAction', type: '(item, layer) => unknown', description: t('Called when a result is chosen (Enter or a press). Return a promise to keep the result pending. Success clears the field unless you have started another search.', 'Bir sonuç seçildiğinde (Enter ya da basış) çağrılır. Promise döndürürsen sonuç beklemede kalır. İşlem başarıyla tamamlandığında yeni bir aramaya başlamadıysan alan boşalır.') },
          { name: 'onQueryChange', type: '(query: string) => void', description: t('Called with the text as it changes.', 'Yazı değiştikçe onunla çağrılır.') },
          { name: 'defaultLayer', type: 'string | null', default: 'null', description: t('The layer the field looks in alone at first. `null` = every layer.', 'Alanın başta tek başına aradığı katman. `null` = bütün katmanlar.') },
          { name: 'onLayerChange', type: '(layer: string | null) => void', description: t('Called when one layer is chosen or let go.', 'Bir katman seçildiğinde ya da bırakıldığında çağrılır.') },
          { name: 'layersAfter', type: 'number', default: '2000', description: t('How long the empty field waits, under focus or the pointer, before its layers bud off (ms).', 'Boş alanın, odak ya da imleç altında, katmanlarını salmadan önce beklediği süre (ms).') },
          { name: 'arrive', type: 'boolean', default: 'false', description: t('Play the field\'s arrival when it mounts: it comes in a little large, out of a blur. For a field that is summoned, in a dialog or on a shortcut.', 'Alan yerleştiğinde ekrana gelişini oynatır: biraz büyük ve bulanık gelir, yerine oturur. Bir pencerede ya da kısayolla çağrılan alan için.') },
          { name: 'empty', type: 'ReactNode', default: "'No results'", description: t('Shown when nothing matches. Write it in the page\'s language.', 'Hiçbir şey eşleşmediğinde görünür. Sayfanın dilinde yaz.') },
          { name: 'limit', type: 'number', default: '50', description: t('The most results listed at once.', 'Aynı anda listelenen en fazla sonuç.') },
          { name: 'material', type: "'clear' | 'tinted'", default: "'clear'", description: t('Clear glass frosts and bends what is behind; tinted takes the colour of your own `bg-*` class.', 'Berrak cam arkasındakini buzlar ve büker; renkli cam kendi `bg-*` sınıfının rengini alır.') },
          { name: 'surface', type: "'hybrid' | 'liquid' | 'frosted'", default: "'hybrid'", description: t('Which glass: `hybrid`, frosted with a bright rim, the clear `liquid` or the milky `frosted`; clear glass only. Without it, the nearest `GlassSurfaceProvider` decides, else `hybrid`, or `liquid` where you give `tint`, `blur` or `optics`.', 'Hangi cam: parlak kenarlı buzlu `hybrid`, berrak `liquid` ya da sütlü `frosted`; yalnız clear cam. Verilmezse en yakın `GlassSurfaceProvider`, o da yoksa `hybrid`; `tint`, `blur` ya da `optics` verirsen `liquid`.') },
          { name: 'tint', type: 'number', default: '0.74', description: t('Clear glass: how much tint covers the backdrop (0–1).', 'Berrak cam: arka planı ne kadar ton örter (0–1).') },
          { name: 'blur', type: 'number', default: '3.5', description: t('Clear glass: how much the backdrop is frosted, in px.', 'Berrak cam: arka planın ne kadar buzlandığı, px.') },
          { name: 'className', type: 'string', description: t('Sizes the field; it is 20rem wide by default and always 48px tall at rest.', 'Alanı boyutlandırır; varsayılan genişlik 20rem, durduğu hâlde yükseklik hep 48px.') },
        ],
      },
      h('Accessibility', 'Erişilebilirlik'),
      {
        type: 'list',
        items: [
          t('A `combobox` text field that controls a `listbox` (UI SDK\'s Command): focus stays in the field while the arrow keys move the highlight, and result counts are announced after typing pauses.', 'Bir `listbox`\'ı yöneten `combobox` metin alanı (UI SDK\'nın Command\'ı): ok tuşları vurguyu gezdirirken odak alanda kalır, yazma durduğunda sonuç sayısı duyurulur.'),
          t('Enter runs the highlighted result. Tab or the right arrow at the end of the text takes the completion. Escape empties the field, then lets the chosen layer go; Backspace in the empty field does the same.', 'Enter vurgulu sonucu çalıştırır. Tab ya da yazının sonunda sağ ok tamamlamayı alır. Escape alanı boşaltır, sonra seçili katmanı bırakır; boş alanda Backspace de aynısını yapar.'),
          t('Droplets and chips are buttons named by their layer\'s `label`. The droplets leave the tab order while they are melted in.', 'Damlalar ve çipler, adını katmanın `label`\'ından alan butonlardır. Damlalar geri erimişken sekme sırasından çıkar.'),
          t('With reduced motion the droplets and the results appear at once, with no budding or growth.', 'Hareketi azalt açıksa damlalar ve sonuçlar, tomurcuklanma ya da büyüme olmadan anında görünür.'),
          t('Without WebGL2 it is a plain frosted field with round buttons at its end.', 'WebGL2 yoksa ucunda yuvarlak butonlar olan düz, buzlu bir alandır.'),
        ],
      },
    ],
  },
  {
    slug: 'input',
    group: 'components',
    title: t('Input', 'Input'),
    name: 'GlassInput',
    description: t(
      'A text field of frosted glass. Type in it and its clear button pinches off its end as a droplet; clear it and the droplet melts back in. A value that fails its check shakes the field, and its message rises in under it.',
      'Buzlu camdan bir metin alanı. İçine yazınca temizle düğmesi ucundan bir damla olarak kopar; temizleyince damla geri erir. Kontrolden geçemeyen bir değer alanı sallar ve mesajı altında belirir.',
    ),
    verb: t('Type', 'Yaz'),
    signature: t('A field whose clear button is a droplet of it: out while there is text, melted in when there is none.', 'Temizle düğmesi kendi damlası olan bir alan: yazı varken dışarıda, yokken içine erimiş.'),
    hero: 'glass-input-basic',
    blocks: [
      {
        type: 'when',
        use: [
          t('Short text in a form: a name, an email address, a website, a code.', 'Bir formdaki kısa metin: ad, e-posta adresi, web sitesi, bir kod.'),
          t('A value someone types once and gets right: a username, a coupon, a reference number.', 'Birinin bir kez yazıp doğru girmesi gereken bir değer: kullanıcı adı, kupon, referans numarası.'),
          t('Text with fixed words around it (`https://`, `.com`, a unit) that are not part of the value.', 'Etrafında değerin parçası olmayan sabit sözcükler olan metin (`https://`, `.com`, bir birim).'),
        ],
        avoid: [
          t('Looking in several kinds of things at once, with results: use Search.', 'Aynı anda birkaç türde arayıp sonuç göstermek: Search kullan.'),
          t('Choosing from a known list: use Select.', 'Bilinen bir listeden seçmek: Select kullan.'),
          t('Long text over several lines: a textarea.', 'Birkaç satıra yayılan uzun metin: bir textarea.'),
        ],
      },
      { type: 'install', item: 'input' },
      {
        type: 'note',
        text: t(
          'The behaviour (the native field, the form it is in, UI SDK\'s Field and its label and errors, and the reason each change is made) comes from UI SDK\'s Input, so Input needs `@ui-sdk/core` and `@ui-sdk/react`. The install command adds them at the exact version this was built on: UI SDK is in beta and its API may still change.',
          'Davranış (yerel alan, içinde olduğu form, UI SDK\'nın Field\'ı ile etiketi ve hataları, her değişikliğin nedeni) UI SDK\'nın Input\'undan gelir; bu yüzden Input `@ui-sdk/core` ve `@ui-sdk/react` paketlerine ihtiyaç duyar. Kurulum komutu onları, bileşenin yazıldığı tam sürümle ekler: UI SDK beta aşamasında ve API\'si hâlâ değişebilir.',
        ),
      },
      h('Usage', 'Kullanım'),
      {
        type: 'code',
        title: 'app.tsx',
        code: `import { Field, FieldLabel } from '@ui-sdk/react/field'
import { GlassInput, GlassInputError } from '@/components/liquid-glass/glass-input'

<form onSubmit={subscribe}>
  <Field name="email">
    <FieldLabel>Email</FieldLabel>
    <GlassInput type="email" required autoComplete="email" placeholder="you@example.com" clearLabel="Clear email" />
    <GlassInputError match="valueMissing">Enter your email address.</GlassInputError>
    <GlassInputError match="typeMismatch">Enter a valid email address.</GlassInputError>
  </Field>
  <GlassButton type="submit">Subscribe</GlassButton>
</form>`,
      },
      {
        type: 'p',
        text: t(
          'Empty, the field is one body of glass. Type, and its clear button pinches off the field\'s end as a droplet, the body pulling back to make room, and its cross comes in out of a blur once the droplet is out. Press it and the text goes, the caret stays in the field, and the droplet melts back in. The field is a surface: it holds still under the pointer, a press lights it where it lands, and placing the caret melts nothing. Its glass is Search\'s field glass, frosted, with a hairline of dark on its very edge and Card\'s shadow, so a field and a search field side by side are one material. It is clear, so it needs something behind it to bend.',
          'Boşken alan tek bir cam gövdedir. Yazınca temizle düğmesi alanın ucundan bir damla olarak kopar, gövde ona yer açmak için geri çekilir ve damla dışarı çıkınca çarpısı bulanıktan netleşerek gelir. Ona basınca yazı gider, imleç alanda kalır ve damla geri erir. Alan bir yüzeydir: imlecin altında kıpırdamaz, bir basış bastığı yeri aydınlatır ve imleci yerleştirmek hiçbir şeyi eritmez. Camı Search\'ün alan camıdır: buzlu, en dış kenarında çok ince koyu bir çizgi ve Card\'ın gölgesiyle; böylece yan yana bir alan ve bir arama alanı tek bir malzemedir. Cam berraktır, bu yüzden bükecek bir arka plana ihtiyaç duyar.',
        ),
      },
      h('Validation', 'Doğrulama'),
      {
        type: 'p',
        text: t(
          'Submit a form with a value that fails its check (`required`, `type="email"`, `pattern`…) and the field shakes from side to side, two pixels each way in 200 ms (inside a Field the whole Field does, its label with it), while its message rises in under it as a pill: from a little below, a little small and blurred, on a spring that just passes its place. Two seconds later the pill goes up, grows and blurs away; submit again and a new one comes in as the old one leaves. The field also shakes when your code marks it invalid (the Field\'s `invalid`). `GlassInputError` is UI SDK\'s FieldError: put it right after the GlassInput inside the Field, one per message, with the same `match`. It takes no room of its own (the pill floats over what is below it), and the message stays for screen readers after the pill has gone; `hideAfter={0}` keeps the pill too. The shake and the pill are Lué Studio\'s contact form (lue.studio/contact), taken from its code and checked frame by frame against a recording of it.',
          'Kontrolden geçemeyen bir değerle (`required`, `type="email"`, `pattern`…) bir form gönderilince alan iki yana sallanır: her yöne iki piksel, 200 ms\'de (bir Field içindeyse etiketiyle birlikte bütün Field). Aynı anda mesajı alanın altında bir hap olarak belirir: biraz aşağıdan, biraz küçük ve bulanık, yerini az geçen bir yayla gelir. İki saniye sonra hap yukarı çıkar, büyür ve bulanıklaşarak gider; yeniden gönderince eskisi giderken yenisi gelir. Kodun alanı geçersiz işaretlediğinde de (Field\'ın `invalid`\'ı) alan sallanır. `GlassInputError`, UI SDK\'nın FieldError\'ıdır: Field içinde GlassInput\'tan hemen sonra, her mesaj için bir tane ve aynı `match` ile koy. Kendine yer ayırmaz (hap altındakinin üstünde süzülür) ve hap gittikten sonra da mesaj ekran okuyucular için yerinde kalır; `hideAfter={0}` hapı da tutar. Sallanma ve hap, Lué Studio\'nun iletişim formundan (lue.studio/contact) alındı: kodundan okundu ve bir kaydıyla kare kare karşılaştırıldı.',
        ),
      },
      h('API reference', 'API referansı'),
      {
        type: 'props',
        rows: [
          { name: 'size', type: "'sm' | 'md' | 'lg'", default: "'md'", description: t('32, 40 or 48 px tall.', '32, 40 ya da 48 px yükseklik.') },
          { name: 'start', type: 'ReactNode', description: t('Inside the glass, before the text: an icon, or text such as `https://`. Not part of the value.', 'Camın içinde, yazıdan önce: bir ikon ya da `https://` gibi bir metin. Değerin parçası değildir.') },
          { name: 'end', type: 'ReactNode', description: t('Inside the glass, after the text and before the droplet.', 'Camın içinde, yazıdan sonra ve damladan önce.') },
          { name: 'clearable', type: 'boolean', default: 'true', description: t('A clear button that pinches off the field\'s end as a droplet while there is text.', 'Yazı varken alanın ucundan damla olarak kopan bir temizle düğmesi.') },
          { name: 'clearLabel', type: 'string', default: "'Clear'", description: t('The clear button\'s accessible name. Write it in the page\'s language.', 'Temizle düğmesinin erişilebilir adı. Sayfanın dilinde yaz.') },
          { name: 'shake', type: 'boolean', default: 'true', description: t('Shake from side to side when the value fails its check: on a submit, and when the Field marks it invalid. Inside a Field the whole Field shakes, its label and its message too.', 'Değer kontrolden geçemeyince iki yana sallanır: bir gönderimde ve Field onu geçersiz işaretlediğinde. Bir Field içindeyse etiketi ve mesajıyla birlikte bütün Field sallanır.') },
          { name: 'value / defaultValue / onValueChange', type: 'UI SDK Input', description: t('As on UI SDK\'s Input: the value, for a controlled field, or the one it starts with; and the change, with its reason (`input-change`, `clear-press`, `reset`, `imperative`). `details.cancel()` keeps the text as it was.', 'UI SDK\'nın Input\'undaki gibi: kontrollü alan için değer ya da başladığı değer; ve değişiklik, nedeniyle birlikte (`input-change`, `clear-press`, `reset`, `imperative`). `details.cancel()` yazıyı olduğu gibi bırakır.') },
          { name: 'controller', type: 'InputController', description: t('From `createInputController()` of `@ui-sdk/react/input`: reads, writes, clears and focuses the field from anywhere.', '`@ui-sdk/react/input` içindeki `createInputController()` ile: alanı her yerden okur, yazar, temizler ve odaklar.') },
          { name: 'material', type: "'clear' | 'tinted'", default: "'clear'", description: t('Clear glass frosts and bends what is behind; tinted takes the colour of your own `bg-*` class.', 'Berrak cam arkasındakini buzlar ve büker; renkli cam kendi `bg-*` sınıfının rengini alır.') },
          { name: 'surface', type: "'hybrid' | 'liquid' | 'frosted'", default: "'hybrid'", description: t('Which glass: `hybrid`, frosted with a bright rim, the clear `liquid` or the milky `frosted`; clear glass only. Without it, the nearest `GlassSurfaceProvider` decides, else `hybrid`, or `liquid` where you give `tint`, `blur` or `optics`.', 'Hangi cam: parlak kenarlı buzlu `hybrid`, berrak `liquid` ya da sütlü `frosted`; yalnız clear cam. Verilmezse en yakın `GlassSurfaceProvider`, o da yoksa `hybrid`; `tint`, `blur` ya da `optics` verirsen `liquid`.') },
          { name: 'tint', type: 'number', default: '0.74', description: t('Clear glass: how much tint covers the backdrop (0–1).', 'Berrak cam: arka planı ne kadar ton örter (0–1).') },
          { name: 'blur', type: 'number', default: '3.5', description: t('Clear glass: how much the backdrop is frosted, in px.', 'Berrak cam: arka planın ne kadar buzlandığı, px.') },
          { name: 'className', type: 'string', description: t('On the glass: its width (18rem by default) and, for tinted glass, its `bg-*`.', 'Camın üzerinde: genişliği (varsayılan 18rem) ve renkli cam için `bg-*`\'ı.') },
          { name: 'inputClassName', type: 'string', description: t('On the native input inside.', 'İçerideki yerel input üzerinde.') },
          { name: 'GlassInputError match', type: "ValidityKey | boolean", description: t('When the message shows, as on UI SDK\'s FieldError: a validity flag (`\'valueMissing\'`, `\'typeMismatch\'`…), `true` for an error of your own, or left out for any problem.', 'Mesajın ne zaman göründüğü, UI SDK\'nın FieldError\'ındaki gibi: bir geçerlilik bayrağı (`\'valueMissing\'`, `\'typeMismatch\'`…), kendi hatan için `true` ya da her sorun için boş.') },
          { name: 'GlassInputError hideAfter', type: 'number', default: '2000', description: t('How long the pill stays before it goes up and out (ms); `0` keeps it while the value is wrong. The message stays for screen readers either way.', 'Hapın yukarı çıkıp gitmeden önce kaldığı süre (ms); `0`, değer yanlış kaldıkça tutar. Mesaj her iki durumda da ekran okuyucular için yerinde kalır.') },
          { name: 'GlassInputError onShownChange', type: '(shown: boolean) => void', default: '—', description: t('Called with `true` as the pill comes in and `false` as it starts to go, on the same frame. The pill takes no room, so this is how what is below makes room for it: the example moves its button down on a phone.', 'Hap gelirken `true`, gitmeye başlarken `false` ile, aynı karede çağrılır. Hap yer kaplamaz; altındakinin ona yer açması bununla olur: örnek, telefonda butonunu aşağı kaydırır.') },
          { name: '…', type: 'input props', description: t('Every native input prop goes to the input: `type`, `name`, `placeholder`, `autoComplete`, `required`, `pattern`, `disabled`, `readOnly`…', 'Her yerel input prop\'u input\'a gider: `type`, `name`, `placeholder`, `autoComplete`, `required`, `pattern`, `disabled`, `readOnly`…') },
        ],
      },
      h('Accessibility', 'Erişilebilirlik'),
      {
        type: 'list',
        items: [
          t('A native `<input>`: text editing, selection, autocomplete and the form behave as they always do. Name it with a Field\'s label or `aria-label`.', 'Yerel bir `<input>`: yazı düzenleme, seçim, otomatik doldurma ve form her zamanki gibi çalışır. Ona bir Field etiketiyle ya da `aria-label` ile ad ver.'),
          t('The clear button is a button named by `clearLabel`. It is in the tab order only while there is text; pressing it empties the field, reports `clear-press` and puts the caret back.', 'Temizle düğmesi adını `clearLabel`\'dan alan bir butondur. Yalnızca yazı varken sekme sırasındadır; basınca alanı boşaltır, `clear-press` bildirir ve imleci geri koyar.'),
          t('Inside a Field, an invalid value marks the input `aria-invalid` and the Field\'s errors describe it.', 'Bir Field içinde geçersiz bir değer input\'u `aria-invalid` olarak işaretler ve Field\'ın hataları onu açıklar.'),
          t('A failed check marks the input `aria-invalid`, describes it with the message (UI SDK\'s FieldError) and moves the focus to it. The pill is a picture of that message, hidden from screen readers, and the message stays after the pill has gone.', 'Başarısız bir kontrol input\'u `aria-invalid` olarak işaretler, onu mesajla (UI SDK\'nın FieldError\'ı) açıklar ve odağı ona taşır. Hap, o mesajın ekran okuyuculardan gizli bir resmidir; hap gittikten sonra mesaj yerinde kalır.'),
          t('With reduced motion the cross and the pill fade in and out, and the field does not shake; the droplet\'s own motion is the engine\'s, which reduced motion stills.', 'Hareketi azalt açıksa çarpı ve hap yalnızca solarak gelir ve gider, alan sallanmaz; damlanın kendi hareketi motorundur ve hareketi azalt onu durdurur.'),
          t('Without WebGL2 it is a plain frosted field with a clear button at its end.', 'WebGL2 yoksa ucunda temizle düğmesi olan düz, buzlu bir alandır.'),
        ],
      },
    ],
  },
  {
    slug: 'dialog',
    group: 'components',
    title: t('Dialog', 'Dialog'),
    name: 'GlassDialog',
    description: t(
      'A pane of glass that rises over the whole page: the page dims and waits, the pane comes up in the middle of the screen in Card\'s frosted glass, a little past its size, then settled, and keeps the focus until it is closed.',
      'Bütün sayfanın üstüne yükselen bir cam pano: sayfa kararıp bekler, pano ekranın ortasında Card\'ın buzlu camıyla yükselir, boyunu biraz aşıp yerine oturur ve kapanana kadar odağı kendinde tutar.',
    ),
    verb: t('Rise', 'Yüksel'),
    signature: t('A pane of glass rises over the whole page, which dims and waits behind it.', 'Bir cam pano bütün sayfanın üstüne yükselir; sayfa kararır ve arkasında bekler.'),
    hero: 'glass-dialog-basic',
    blocks: [
      {
        type: 'when',
        use: [
          t('A task the rest of the page should wait for: renaming something, a short form, a choice that needs a sentence of context.', 'Sayfanın geri kalanının beklemesi gereken bir iş: bir şeyi yeniden adlandırmak, kısa bir form, bir cümlelik açıklama isteyen bir seçim.'),
          t('Something that can be opened from anywhere: a menu item, a keyboard shortcut, your own code. It belongs to the page, not to one button.', 'Her yerden açılabilen bir şey: bir menü öğesi, bir klavye kısayolu, kendi kodun. Tek bir butona değil, sayfaya aittir.'),
        ],
        avoid: [
          t('A little more about one control: use Popover, which comes out of its button and leaves the page usable.', 'Tek bir kontrol hakkında biraz daha fazlası: butonundan çıkan ve sayfayı kullanılabilir bırakan Popover kullan.'),
          t('A list of actions: use Menu or Dropdown Menu. Picking a value: use Select.', 'Bir eylem listesi: Menu ya da Dropdown Menu kullan. Bir değer seçmek: Select kullan.'),
          t('News that asks nothing of the visitor (saved, copied): do not take the page away for it.', 'Ziyaretçiden bir şey istemeyen haberler (kaydedildi, kopyalandı): bunun için sayfayı elinden alma.'),
          t('Asking before something common that can be undone (moving a file to the trash), or anything as the page loads: ask only before what cannot be taken back.', 'Sık yapılan ve geri alınabilen bir şeyden (bir dosyayı çöpe taşımak) ya da sayfa yüklenirken bir şeyden önce sormak: yalnızca geri alınamayacak olandan önce sor.'),
        ],
      },
      { type: 'install', item: 'dialog' },
      {
        type: 'note',
        text: t(
          'The behaviour (the top layer, the inert page, the focus trap, Escape, the outside press, forms, ARIA) comes from UI SDK, so Dialog needs `@ui-sdk/core` and `@ui-sdk/react`. The install command adds them at the exact version this was built on: UI SDK is in beta and its API may still change.',
          'Davranış (üst katman, etkisiz sayfa, odak tuzağı, Escape, dışarı basma, formlar, ARIA) UI SDK\'dan gelir; bu yüzden Dialog `@ui-sdk/core` ve `@ui-sdk/react` paketlerine ihtiyaç duyar. Kurulum komutu onları, bileşenin yazıldığı tam sürümle ekler: UI SDK beta aşamasında ve API\'si hâlâ değişebilir.',
        ),
      },
      h('Usage', 'Kullanım'),
      {
        type: 'code',
        title: 'app.tsx',
        code: `import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogTitle,
  GlassDialogTrigger,
} from '@/components/liquid-glass/glass-dialog'

<GlassDialog>
  <GlassDialogTrigger>Archive</GlassDialogTrigger>
  <GlassDialogContent>
    <GlassDialogTitle>Archive this board?</GlassDialogTitle>
    <GlassDialogDescription>It leaves the sidebar. You can bring it back from Settings.</GlassDialogDescription>
    <GlassDialogFooter>
      <GlassDialogClose>Cancel</GlassDialogClose>
      <GlassDialogClose variant="solid" onClick={archive}>Archive</GlassDialogClose>
    </GlassDialogFooter>
  </GlassDialogContent>
</GlassDialog>`,
      },
      {
        type: 'p',
        text: t(
          'The page dims and stops answering, and the pane comes up in the middle of the screen: it fades up as it grows from a little under its size, lands a little past it and settles. It wears the glass of every surface that opens over the page (a Popover, a Menu, the list of a Select), tuned so that what is on the pane reads over a page of text: a 60% tint (white, or black on a dark page), a 10 px frost in place of Card\'s 3, and a rim that bends the page it covers, close to the edge. It takes Card\'s `tint`, `blur` and `optics`, and its text follows the tone of the glass. It only fades and grows about its own middle and never slides, so the page the glass shows is the page behind it at every moment. Closing is quicker than opening: the pane sinks a little and goes, and the dim lifts with it. A press on a Close part lights the pane where it lands. The trigger is a GlassButton and takes its props (`material`, `size`, `icon`); `asChild` puts it on an element of your own.',
          'Sayfa kararır ve yanıt vermeyi bırakır, pano ekranın ortasında yükselir: boyunun biraz altından büyürken belirir, boyunu biraz aşar ve yerine oturur. Camı, sayfanın üstüne açılan her yüzeyin (Popover, Menu, Select\'in listesi) camıdır; panonun üstündeki yazı, yazı dolu bir sayfanın üstünde de okunsun diye ayarlandı: %60 ton (beyaz, koyu sayfada siyah), Card\'ın 3 px\'i yerine 10 px buz ve kapladığı sayfayı kenarın hemen yanında büken bir kenar. Card\'ın `tint`, `blur` ve `optics` değerlerini alır, yazısı da camın tonunu izler. Yalnızca belirir ve kendi ortası etrafında büyür, hiç kaymaz; böylece camın gösterdiği sayfa her an arkasındaki sayfadır. Kapanış açılıştan hızlıdır: pano biraz çöküp gider, karartı da onunla kalkar. Bir Close parçasına basmak panoyu basılan yerden aydınlatır. Tetikleyici bir GlassButton\'dır ve onun özelliklerini alır (`material`, `size`, `icon`); `asChild` onu kendi öğene koyar.',
        ),
      },
      h('Inside the pane', 'Panonun içi'),
      {
        type: 'p',
        text: t(
          'The pane is laid out as Apple lays out an alert in its Human Interface Guidelines. The title and the message lead, 22 px in from the edge; the buttons sit closer to it, 14 px, as capsules a finger can find (48 px). One or two buttons share the row in one width, the main action trailing; three, or two whose words do not fit side by side, stack, the main action on top and Cancel at the bottom. Write them in the order of a row, Cancel first: the footer turns them over when it stacks (`stack` stacks them always). The pane\'s corners are the buttons\' corners grown by the space around them (14 + 24 = 38 px), so the two curves run together. An alert is narrower than a dialog: 20rem, the width of an alert on a phone, where a dialog keeps 28rem for a form. `GlassDialogIcon` puts an icon over the title, as a Mac shows the app\'s icon in an alert. The main action is Apple\'s blue and a destructive answer Apple\'s red, each with its dark-mode value. Command-Period closes the pane, as Escape does.',
          'Pano, Apple\'ın İnsan Arayüzü Yönergeleri\'nde bir uyarıyı dizdiği gibi dizilir. Başlık ve mesaj önde gelir, kenardan 22 px içeride; butonlar kenara daha yakındır, 14 px, parmağın bulabileceği kapsüller olarak (48 px). Bir ya da iki buton satırı eşit genişlikte paylaşır, ana eylem sonda; üç buton ya da sözcükleri yan yana sığmayan iki buton alt alta dizilir, ana eylem en üstte, Cancel en altta. Onları bir satırın sırasıyla yaz, önce Cancel: alt alta dizerken footer sırayı kendisi çevirir (`stack` onları her zaman alt alta dizer). Panonun köşeleri, butonların köşelerinin çevrelerindeki boşluk kadar büyümüş hâlidir (14 + 24 = 38 px); böylece iki eğri birlikte akar. Uyarı, dialog\'dan dardır: telefondaki bir uyarının genişliği olan 20rem; dialog ise bir form için 28rem\'i korur. `GlassDialogIcon` başlığın üstüne bir ikon koyar; Mac\'in bir uyarıda uygulamanın ikonunu gösterdiği gibi. Ana eylem Apple\'ın mavisi, yok eden yanıt Apple\'ın kırmızısıdır; her biri koyu temadaki değeriyle. Command-Nokta, Escape gibi panoyu kapatır.',
        ),
      },
      {
        type: 'list',
        items: [
          t('The title says what happened, in two lines at most, never just "Error". A whole sentence ends in its mark ("Empty the trash?"); a fragment takes a capital on each word and no mark ("Rename Board").', 'Başlık ne olduğunu söyler, en fazla iki satırda; asla yalnızca "Hata" değil. Tam bir cümle kendi işaretiyle biter ("Çöp boşaltılsın mı?"); bir parça cümle (İngilizcede her sözcüğü büyük harfle) işaretsiz yazılır ("Panoyu Yeniden Adlandır").'),
          t('The message is there only when it adds something: short, in whole sentences. It does not explain the buttons; their words should.', 'Mesaj yalnızca bir şey kattığında vardır: kısa, tam cümlelerle. Butonları açıklamaz; bunu onların sözcükleri yapmalı.'),
          t('Three answers at most, each a verb or two for what it does ("Empty Trash", "Save"), never "Yes" or "No", and "OK" only when the pane only informs. The way out is always called "Cancel", and it is never the main action.', 'En fazla üç yanıt; her biri ne yaptığını söyleyen bir ya da iki sözcüklük bir fiil ("Çöpü Boşalt", "Kaydet"), asla "Evet" ya da "Hayır"; "Tamam" yalnızca pano sadece bilgi veriyorsa. Çıkış her zaman "Cancel" (İptal) adını taşır ve asla ana eylem olmaz.'),
          t('`variant="destructive"` is for an answer that destroys what the visitor did not set out to destroy ("Don\'t Save" when they only closed a draft). When they chose it (Empty Trash), the answer that confirms it is the main action, `solid`, and Cancel is always there beside a destructive one.', '`variant="destructive"`, ziyaretçinin yok etmeye niyetlenmediği bir şeyi yok eden yanıt içindir (yalnızca bir taslağı kapattığında "Kaydetme"). Bunu kendisi seçtiyse (Çöpü Boşalt), onu onaylayan yanıt ana eylemdir, `solid`; yok eden bir yanıtın yanında da her zaman bir Cancel bulunur.'),
          t('An alert that comes back every time can offer to stop asking: a checkbox ("Don\'t ask again") above the buttons.', 'Her seferinde yeniden çıkan bir uyarı sormayı bırakmayı önerebilir: butonların üstünde bir onay kutusu ("Bir daha sorma").'),
        ],
      },
      { type: 'demo', id: 'glass-dialog-stack', title: t('Three answers, stacked', 'Alt alta üç yanıt') },
      h('Forms', 'Formlar'),
      {
        type: 'p',
        text: t(
          'Put a `<form method="dialog">` in the pane and give the main action `type="submit"`: the form closes the dialog when it is submitted, and only once it is valid, so Enter in a field saves. The submit button\'s `value` comes back as `details.returnValue` in `onOpenChange`. Focus starts in the first field with its text selected; `initialFocus` on the content picks another place. The example at the top of the page is such a form.',
          'Panoya bir `<form method="dialog">` koy ve ana eyleme `type="submit"` ver: form gönderilince, ancak geçerliyse, dialog\'u kapatır; böylece bir alanda Enter kaydeder. Gönder butonunun `value` değeri `onOpenChange` içinde `details.returnValue` olarak döner. Odak ilk alanda, metni seçili olarak başlar; içerikteki `initialFocus` başka bir yer seçer. Sayfanın başındaki örnek böyle bir formdur.',
        ),
      },
      {
        type: 'code',
        title: 'rename.tsx',
        code: `<GlassDialogContent>
  <GlassDialogTitle>Rename Board</GlassDialogTitle>
  <form method="dialog" onSubmit={(event) => rename(new FormData(event.currentTarget))}>
    <input name="name" required defaultValue={name} />
    <GlassDialogFooter>
      <GlassDialogClose>Cancel</GlassDialogClose>
      <GlassDialogClose type="submit" variant="solid">Save</GlassDialogClose>
    </GlassDialogFooter>
  </form>
</GlassDialogContent>`,
      },
      h('Opening it yourself', 'Kendin açmak'),
      {
        type: 'p',
        text: t(
          'A dialog does not need a trigger. Control it with `open` and `onOpenChange`, or create a controller and open it from anywhere: a menu item, a row of a table, your own code. `controller.open()` returns a Promise that resolves when the dialog closes, with the reason and the `returnValue`. Focus goes back to wherever it was before the dialog opened.',
          'Dialog bir tetikleyiciye ihtiyaç duymaz. Onu `open` ve `onOpenChange` ile yönet ya da bir controller oluşturup her yerden aç: bir menü öğesinden, bir tablo satırından, kendi kodundan. `controller.open()`, dialog kapandığında nedeni ve `returnValue` değeriyle çözülen bir Promise döndürür. Odak, dialog açılmadan önce neredeyse oraya döner.',
        ),
      },
      {
        type: 'code',
        title: 'from-a-menu.tsx',
        code: `import { createDialogController, GlassDialog, GlassDialogContent } from '@/components/liquid-glass/glass-dialog'

const [rename] = useState(() => createDialogController())

<GlassMenu>
  <GlassMenuTrigger aria-label="More" className="w-12 px-0"><Ellipsis /></GlassMenuTrigger>
  <GlassMenuContent>
    <GlassMenuItem onSelect={() => rename.open()}>Rename…</GlassMenuItem>
  </GlassMenuContent>
</GlassMenu>

<GlassDialog controller={rename}>
  <GlassDialogContent>…</GlassDialogContent>
</GlassDialog>`,
      },
      h('A question that must be answered', 'Yanıtlanması gereken bir soru'),
      {
        type: 'p',
        text: t(
          '`alert` on `GlassDialog` makes it an alert dialog, for a question the visitor has to answer before anything happens: deleting something, leaving unsaved work. It is the same pane in the same glass. What changes is how it is left: a press outside does not close it, focus starts on the first Close part, so put the answer that loses nothing first, and screen readers hear it as an `alertdialog`. Escape still closes it, as that first answer would. `variant="destructive"` writes the Close part that destroys something in red.',
          '`GlassDialog` üzerindeki `alert` onu bir uyarı dialog\'una çevirir: bir şey olmadan önce ziyaretçinin yanıtlaması gereken bir soru için; bir şeyi silmek, kaydedilmemiş işi bırakmak. Aynı pano, aynı cam. Değişen, ondan nasıl çıkıldığıdır: dışarı basmak onu kapatmaz, odak ilk Close parçasında başlar (bu yüzden hiçbir şey kaybettirmeyen yanıtı başa koy) ve ekran okuyucular onu `alertdialog` olarak duyar. Escape onu yine kapatır; o ilk yanıtın yapacağı gibi. `variant="destructive"` bir şeyi yok eden Close parçasını kırmızıyla yazar.',
        ),
      },
      { type: 'demo', id: 'glass-dialog-alert', title: t('Empty the trash?', 'Çöp boşaltılsın mı?') },
      {
        type: 'p',
        text: t(
          'To ask from code, create the question once with `createConfirm()`, give its `controller` to the dialog and `value="confirm"` to the Close part that agrees. Calling it opens the dialog and returns a Promise of the answer: `true` for that part, `false` for every other way out. Questions asked while one is open wait their turn.',
          'Soruyu koddan sormak için onu `createConfirm()` ile bir kez oluştur, `controller` değerini dialog\'a, `value="confirm"` değerini de onaylayan Close parçasına ver. Onu çağırmak dialog\'u açar ve yanıtın Promise\'ini döndürür: o parça için `true`, diğer bütün çıkışlar için `false`. Biri açıkken sorulan sorular sırasını bekler.',
        ),
      },
      {
        type: 'code',
        title: 'delete.tsx',
        code: `import { createConfirm, GlassDialog, GlassDialogClose, GlassDialogContent, GlassDialogFooter, GlassDialogTitle } from '@/components/liquid-glass/glass-dialog'

const [ask] = useState(() => createConfirm())

async function remove() {
  if (await ask()) await deleteBoard()
}

<GlassDialog alert controller={ask.controller}>
  <GlassDialogContent>
    <GlassDialogTitle>Delete this board?</GlassDialogTitle>
    <GlassDialogFooter>
      <GlassDialogClose>Cancel</GlassDialogClose>
      <GlassDialogClose variant="destructive" value="confirm">Delete</GlassDialogClose>
    </GlassDialogFooter>
  </GlassDialogContent>
</GlassDialog>`,
      },
      h('Inside a frame', 'Bir çerçevenin içinde'),
      {
        type: 'p',
        text: t(
          '`inline` on `GlassDialogContent` keeps the pane and its dim inside the positioned box around the dialog instead of over the page: an app preview, a panel, a card. Pair it with `modal="trap-focus"`, which keeps Tab inside the pane and leaves the page around the frame usable.',
          '`GlassDialogContent` üzerindeki `inline`, panoyu ve karartısını sayfanın üstü yerine dialog\'u saran konumlandırılmış kutunun içinde tutar: bir uygulama önizlemesi, bir panel, bir kart. Onu `modal="trap-focus"` ile birlikte kullan; Tab panonun içinde kalır, çerçevenin dışındaki sayfa kullanılabilir olur.',
        ),
      },
      { type: 'demo', id: 'glass-dialog-inline', title: t('An album in its own frame', 'Kendi çerçevesinde bir albüm') },
      h('Long content', 'Uzun içerik'),
      {
        type: 'p',
        text: t(
          'The pane is never a scroll box itself: the glass is drawn a little past its edge, and a scroll box would cut it. It is a column no taller than the screen, so give the part that should scroll `min-h-0 overflow-y-auto` and keep the title and the actions outside it.',
          'Pano hiçbir zaman kendisi kaydırılan bir kutu değildir: cam kenarının biraz dışına çizilir ve kaydırma kutusu onu keserdi. Pano ekrandan uzun olmayan bir sütundur; bu yüzden kayması gereken bölüme `min-h-0 overflow-y-auto` ver, başlığı ve eylemleri onun dışında tut.',
        ),
      },
      h('API reference', 'API referansı'),
      {
        type: 'props',
        rows: [
          { name: 'open / defaultOpen / onOpenChange', type: 'boolean / boolean / (open: boolean, details) => void', description: t('On `GlassDialog`: control the dialog yourself, or let it keep its own state. `details.reason` says why it changed and `details.returnValue` what closed it.', '`GlassDialog` üzerinde: dialog\'u kendin yönet ya da kendi durumunu tutsun. `details.reason` neden değiştiğini, `details.returnValue` onu neyin kapattığını söyler.') },
          { name: 'alert', type: 'boolean', default: 'false', description: t('An alert dialog: always modal, a press outside does not close it, focus starts on the first Close part, and its role is `alertdialog`. Its controller comes from `createAlertDialogController()` or `createConfirm()`.', 'Bir uyarı dialog\'u: her zaman kiplidir, dışarı basmak onu kapatmaz, odak ilk Close parçasında başlar ve rolü `alertdialog` olur. Controller\'ı `createAlertDialogController()` ya da `createConfirm()` ile gelir.') },
          { name: 'modal', type: "boolean | 'trap-focus'", default: 'true', description: t('`true`: the page is inert and does not scroll. `trap-focus`: Tab stays in the pane, the page still scrolls and takes presses. `false`: a pane beside the page, with no dim.', '`true`: sayfa etkisizdir ve kaymaz. `trap-focus`: Tab panoda kalır, sayfa kaymaya ve basışları almaya devam eder. `false`: sayfanın yanında duran, karartısız bir pano.') },
          { name: 'dismissible', type: 'boolean', default: 'true', description: t('Whether Escape and a press outside close it. `false` while a form has unsaved changes; `onDismissAttempt` then tells you someone tried.', 'Escape ve dışarı basmanın onu kapatıp kapatmadığı. Formda kaydedilmemiş değişiklik varken `false`; o zaman `onDismissAttempt` birinin denediğini bildirir.') },
          { name: 'controller', type: 'DialogController', description: t('From `createDialogController()`: opens and closes the dialog from anywhere, and connects triggers outside it.', '`createDialogController()` ile oluşturulur: dialog\'u her yerden açıp kapatır ve dışındaki tetikleyicileri ona bağlar.') },
          { name: 'GlassDialogTrigger material / size / icon / iconPosition / tint / pull', type: 'GlassButton props', description: t('The trigger is a GlassButton: clear glass, `md`, by default.', 'Tetikleyici bir GlassButton\'dır: varsayılan olarak berrak cam, `md`.') },
          { name: 'GlassDialogTrigger asChild', type: 'boolean', default: 'false', description: t('Put the trigger on its single child (your own button, a `GlassButtonGroupItem`) instead of a GlassButton.', 'Tetikleyiciyi bir GlassButton yerine tek çocuğuna (kendi butonun, bir `GlassButtonGroupItem`) koyar.') },
          { name: 'GlassDialogTrigger shortcut', type: 'string', description: t('Keys that open it, as `mod+k` (Command on Apple platforms, Control elsewhere).', 'Onu açan tuşlar, `mod+k` biçiminde (Apple platformlarında Command, diğerlerinde Control).') },
          { name: 'GlassDialogContent dim', type: 'number', default: '0.3', description: t('How dark the page goes behind the pane, 0–1. `0` leaves it as it is.', 'Panonun arkasında sayfanın ne kadar karardığı, 0–1. `0` onu olduğu gibi bırakır.') },
          { name: 'GlassDialogContent tint / blur / optics', type: 'number / number / GlassOptics', default: '0.6 / 10.25', description: t('The pane\'s glass, as on Card: how much tint covers the page, how much it is frosted (px), and the fine-tuning.', 'Panonun camı, Card\'daki gibi: rengin sayfayı ne kadar örttüğü, ne kadar buzlandığı (px) ve ince ayarlar.') },
          { name: 'GlassDialogContent inline', type: 'boolean', default: 'false', description: t('Keep the pane and its dim inside the positioned box around the dialog instead of over the page.', 'Panoyu ve karartısını sayfanın üstü yerine dialog\'u saran konumlandırılmış kutunun içinde tutar.') },
          { name: 'GlassDialogContent initialFocus / finalFocus', type: 'string | Element | () => Element', description: t('Where focus goes as it opens (default: the first focusable element) and after it closes (default: where it was).', 'Açılırken odağın gittiği yer (varsayılan: odaklanabilir ilk öğe) ve kapandıktan sonra gittiği yer (varsayılan: önceden neredeyse).') },
          { name: 'GlassDialogContent className', type: 'string', description: t('Classes for the pane: `w-[min(28rem,calc(100%-2rem))]` (`20rem` for an alert), `rounded-[38px]`, `px-[22px] pt-[23px] pb-3.5`, `gap-4` by default.', 'Pano için sınıflar: varsayılan olarak `w-[min(28rem,calc(100%-2rem))]` (uyarıda `20rem`), `rounded-[38px]`, `px-[22px] pt-[23px] pb-3.5`, `gap-4`.') },
          { name: 'GlassDialogIcon', type: 'className', description: t('An icon over the title, at its leading edge: your app\'s mark or a symbol of what the pane is about.', 'Başlığın üstünde, baş kenarında bir ikon: uygulamanın işareti ya da panonun konusunun bir simgesi.') },
          { name: 'GlassDialogTitle / GlassDialogDescription', type: 'className', description: t('Name the dialog and say what it is for.', 'Dialog\'u adlandırır ve ne için olduğunu söyler.') },
          { name: 'GlassDialogFooter stack', type: 'boolean', description: t('The answers, written Cancel first. One or two share the row in one width; three, or two that do not fit, stack with the main action on top. `true` stacks them always, `false` keeps three in a row.', 'Yanıtlar, önce Cancel yazılır. Bir ya da iki tanesi satırı eşit genişlikte paylaşır; üç tanesi ya da sığmayan iki tanesi ana eylem en üstte olacak biçimde alt alta dizilir. `true` her zaman alt alta dizer, `false` üçünü bir satırda tutar.') },
          { name: 'GlassDialogClose variant', type: "'quiet' | 'solid' | 'destructive'", default: "'quiet'", description: t('A soft button in the pane\'s own tone (Cancel and every other answer), the main action in Apple\'s blue (systemBlue), or Apple\'s red (systemRed) in words on the soft button for an answer that destroys what the visitor did not set out to destroy. It closes the dialog; `onClick` runs as it does.', 'Panonun kendi tonunda yumuşak bir buton (Cancel ve diğer bütün yanıtlar), Apple\'ın mavisiyle (systemBlue) ana eylem ya da ziyaretçinin yok etmeye niyetlenmediği bir şeyi yok eden yanıt için yumuşak buton üstünde Apple\'ın kırmızısıyla (systemRed) sözcükler. Dialog\'u kapatır; `onClick` o sırada çalışır.') },
          { name: 'GlassDialogClose type / value / action', type: "'submit' / string / () => unknown", description: t('`type="submit"` submits the `<form method="dialog">` around it. `value` is reported as the `returnValue`. An `action` that returns a Promise keeps the dialog open, and the button pending, until it settles.', '`type="submit"` kendisini saran `<form method="dialog">` formunu gönderir. `value`, `returnValue` olarak bildirilir. Promise döndüren bir `action`, sonuçlanana kadar dialog\'u açık, butonu beklemede tutar.') },
        ],
      },
      h('Accessibility', 'Erişilebilirlik'),
      {
        type: 'list',
        items: [
          t('A modal `dialog` (an `alertdialog` with `alert`) named by its title and described by its description: always give it a `GlassDialogTitle`.', 'Adını başlığından, açıklamasını açıklama parçasından alan kipli bir `dialog` (`alert` ile bir `alertdialog`): ona her zaman bir `GlassDialogTitle` ver.'),
          t('Focus moves into the pane as it opens and Tab stays inside it; the rest of the page is inert and does not scroll.', 'Açılırken odak panoya geçer ve Tab içinde kalır; sayfanın geri kalanı etkisizdir ve kaymaz.'),
          t('Escape, a press outside and every Close part close it, and focus returns to the trigger, or to where it was. An alert dialog is not closed by a press outside.', 'Escape, dışarı basma ve her Close parçası onu kapatır; odak tetikleyiciye ya da önceden neredeyse oraya döner. Uyarı dialog\'unu dışarı basmak kapatmaz.'),
          t('An icon-only trigger or Close part needs an `aria-label`.', 'Yalnız ikonlu tetikleyici ya da Close parçası `aria-label` ister.'),
          t('With reduced motion the pane only fades. Without WebGL2 it is a plain frosted panel.', 'Hareketi azalt açıksa pano yalnızca belirir. WebGL2 yoksa düz, buzlu bir paneldir.'),
        ],
      },
    ],
  },
  {
    slug: 'accordion',
    tempo: true,
    group: 'components',
    title: t('Accordion', 'Accordion'),
    name: 'GlassAccordion',
    description: t(
      'A list of glass pills that each open into a card: the pill grows in width and height into a card with its content while the others make room, and up and down buttons step from card to card. A block of tiles that part is its other form.',
      'Her biri bir karta açılan cam haplardan bir liste: hap, diğerleri yer açarken eni ve boyuyla içeriğini taşıyan bir karta büyür; yukarı ve aşağı düğmeleri karttan karta geçer. Ayrılan karolardan bir blok da öbür biçimidir.',
    ),
    verb: t('Expand', 'Genişle'),
    signature: t('A glass pill expands into a card while the others make room.', 'Cam bir hap, diğerleri yer açarken bir karta genişler.'),
    hero: 'glass-accordion-basic',
    blocks: [
      {
        type: 'when',
        use: [
          t('A short list of things to look at one at a time, each with a few lines to say: the five pillars of Islam, the features of a product on a landing page, the steps of a tour beside a picture.', 'Teker teker bakılacak, her birinin söyleyecek birkaç satırı olan kısa bir liste: İslam\'ın beş şartı, tanıtım sayfasında bir ürünün özellikleri, bir görselin yanında bir turun adımları.'),
          t('Questions and answers, the sections of a settings page, the details of an order: use the tiles (`variant="tiles"`).', 'Sorular ve cevaplar, bir ayarlar sayfasının bölümleri, bir siparişin ayrıntıları: karoları kullan (`variant="tiles"`).'),
        ],
        avoid: [
          t('Switching between views of the same thing, where one is always shown: use Tabs.', 'Aynı şeyin, biri hep görünen görünümleri arasında geçiş: Tabs kullan.'),
          t('Actions, or a value to pick: use Menu, Dropdown Menu or Select.', 'Eylemler ya da seçilecek bir değer: Menu, Dropdown Menu ya da Select kullan.'),
          t('Content everyone needs to read: do not hide it behind a press.', 'Herkesin okuması gereken içerik: onu bir basışın arkasına saklama.'),
        ],
      },
      { type: 'install', item: 'accordion' },
      {
        type: 'note',
        text: t(
          'The behaviour (which items are open, the keyboard, the headings, ARIA, find in page) comes from UI SDK, so Accordion needs `@ui-sdk/core` and `@ui-sdk/react`. The install command adds them at the exact version this was built on: UI SDK is in beta and its API may still change.',
          'Davranış (hangi öğelerin açık olduğu, klavye, başlıklar, ARIA, sayfada bul) UI SDK\'dan gelir; bu yüzden Accordion `@ui-sdk/core` ve `@ui-sdk/react` paketlerine ihtiyaç duyar. Kurulum komutu onları, bileşenin yazıldığı tam sürümle ekler: UI SDK beta aşamasında ve API\'si hâlâ değişebilir.',
        ),
      },
      h('Usage', 'Kullanım'),
      {
        type: 'code',
        title: 'app.tsx',
        code: `import {
  GlassAccordion,
  GlassAccordionClose,
  GlassAccordionContent,
  GlassAccordionItem,
  GlassAccordionList,
  GlassAccordionNext,
  GlassAccordionPrevious,
  GlassAccordionTrigger,
} from '@/components/liquid-glass/glass-accordion'

<GlassAccordion>
  <GlassAccordionPrevious />
  <GlassAccordionNext />

  <GlassAccordionList>
    <GlassAccordionItem value="salah">
      <GlassAccordionTrigger>Salah</GlassAccordionTrigger>
      <GlassAccordionContent>Five prayers a day, facing the Kaaba.</GlassAccordionContent>
    </GlassAccordionItem>
    <GlassAccordionItem value="sawm">
      <GlassAccordionTrigger>Sawm</GlassAccordionTrigger>
      <GlassAccordionContent>The fast of Ramadan, from dawn until sunset.</GlassAccordionContent>
    </GlassAccordionItem>
  </GlassAccordionList>

  <GlassAccordionClose />
</GlassAccordion>`,
      },
      {
        type: 'p',
        text: t(
          'Closed, every item is a pill as wide as its label. Press one and it grows into a card over 0.45 s (0.3 s with `tempo="quick"`, shrinking back in 0.25 s), width and height together, while the pills above and below make room. Its label leaves at once; the content arrives once the card has room for it, rising a little. Press another pill and the two change places. The motion is that of Chánh Đại\'s Apple Accordion (MIT), written on the engine\'s frame so each pill\'s glass is drawn at the size the pill has on that frame.',
          'Kapalıyken her öğe etiketi kadar geniş bir haptır. Birine bas; 0,45 saniyede (`tempo="quick"` ile 0,3 saniyede, geri küçülürken 0,25 saniyede) eni ve boyuyla birlikte bir karta büyür, üstündeki ve altındaki haplar yer açar. Etiketi hemen çekilir; içerik, kartta ona yer açılınca biraz yükselerek gelir. Başka bir hapa bas; ikisi yer değiştirir. Hareket Chánh Đại\'nin Apple Accordion\'ından (MIT) alındı ve motorun karesinde yazılıyor; böylece her hapın camı, hapın o karedeki boyutuyla çizilir.',
        ),
      },
      {
        type: 'p',
        text: t(
          'A card is closed by Escape, by `GlassAccordionClose`, or by opening another: its own label is gone while it is open. `GlassAccordionPrevious` and `GlassAccordionNext` open the item above or below without closing the card, and skip disabled items. The three buttons show only while a card is open and are yours to place, with classes; leave them out if you do not need them. The items go inside `GlassAccordionList`, and a card is at most 400 px wide and never wider than the accordion less 80 px. `value` and `onValueChange` say which card is open (a list, as UI SDK keeps it), to show something beside the list that goes with it.',
          'Bir kartı Escape, `GlassAccordionClose` ya da başka birini açmak kapatır: açıkken kendi etiketi görünmez. `GlassAccordionPrevious` ve `GlassAccordionNext` kartı kapatmadan üstteki ya da alttaki öğeyi açar, devre dışı öğeleri atlar. Üç düğme yalnızca bir kart açıkken görünür ve onları sınıflarla sen yerleştirirsin; gerekmiyorsa hiç koyma. Öğeler `GlassAccordionList` içine girer; bir kart en çok 400 px genişliğindedir ve accordion\'un 80 px eksiğinden geniş olmaz. `value` ve `onValueChange` hangi kartın açık olduğunu söyler (UI SDK\'nın tuttuğu gibi bir liste); listenin yanında ona eşlik eden bir şey göstermek için.',
        ),
      },
      {
        type: 'p',
        text: t(
          'The pills wear the glass of everything that opens over the page, Dialog\'s pane among them: a 60% tint (white, or black on a dark page), a 10 px frost and a rim that bends the page close to the edge. So put the accordion over something: a picture, a coloured section, a page of text. `tint`, `blur` and `optics` on `GlassAccordion` set your own, and the text follows the tone of the glass.',
          'Haplar, sayfanın üstüne açılan her şeyin camını taşır; Dialog\'un panosu da onlardan biri: %60 ton (beyaz, koyu sayfada siyah), 10 px buz ve sayfayı kenarın hemen yanında büken bir kenar. Bu yüzden accordion\'u bir şeyin üstüne koy: bir görsel, renkli bir bölüm, yazı dolu bir sayfa. `GlassAccordion` üzerindeki `tint`, `blur` ve `optics` kendi değerini kurar; yazı da camın tonunu izler.',
        ),
      },
      h('Tiles', 'Karolar'),
      { type: 'demo', id: 'glass-accordion-tiles', title: t('A block of tiles that part (variant="tiles")', 'Ayrılan karolardan bir blok (variant="tiles")') },
      {
        type: 'p',
        text: t(
          '`variant="tiles"` is the accordion for questions and answers. Its items are the accordion\'s own children, with no list and no buttons. Closed, the tiles lie against each other as one block: only its outer corners are round. Press a question and its tile steps 10 px away from its neighbours, all four of its corners round, and the corners that face it round with them. Its height opens on a spring that goes about a tenth past its size and settles; closing, it sinks as far under its rest height and comes back. The answer clears from a 2 px blur as it fades in. Pressing the open tile closes it, and `bounce={false}` lets the height settle without going past its size.',
          '`variant="tiles"` sorular ve cevaplar için olan accordion\'dur. Öğeleri accordion\'un kendi çocuklarıdır; liste ve düğme yoktur. Kapalıyken karolar tek bir blok gibi birbirine yaslanır: yalnızca dış köşeleri yuvarlaktır. Bir soruya bas; karosu komşularından 10 px uzaklaşır, dört köşesi de yuvarlanır, ona bakan köşeler de onunla yuvarlanır. Boyu, kendini onda bir kadar aşıp oturan bir yayla açılır; kapanırken dinlenme boyunun o kadar altına çöküp geri gelir. Cevap 2 px bulanıklıktan netleşerek belirir. Açık karoya basmak onu kapatır; `bounce={false}` boyun kendini aşmadan oturmasını sağlar.',
        ),
      },
      {
        type: 'code',
        title: 'faq.tsx',
        code: `<GlassAccordion variant="tiles" defaultValue={['hours']}>
  <GlassAccordionItem value="hours">
    <GlassAccordionTrigger>When does the fast begin and end?</GlassAccordionTrigger>
    <GlassAccordionContent>From dawn until sunset.</GlassAccordionContent>
  </GlassAccordionItem>
  <GlassAccordionItem value="fitr">
    <GlassAccordionTrigger>What is zakat al-fitr?</GlassAccordionTrigger>
    <GlassAccordionContent>A charity given before the Eid prayer.</GlassAccordionContent>
  </GlassAccordionItem>
</GlassAccordion>`,
      },
      h('More than one open', 'Birden fazlası açık'),
      {
        type: 'p',
        text: t(
          'One item is open at a time. `multiple` lets several stay open: each pill is its own card, and each open tile stands apart. `collapsible={false}` keeps one item open at all times. `value` and `onValueChange` control it; the value is always a list of the open items.',
          'Aynı anda tek öğe açıktır. `multiple` birkaçının açık kalmasına izin verir: her hap kendi kartıdır, açık her karo da ayrı durur. `collapsible={false}` her zaman bir öğeyi açık tutar. `value` ve `onValueChange` onu yönetir; değer her zaman açık öğelerin listesidir.',
        ),
      },
      {
        type: 'code',
        title: 'settings.tsx',
        code: `const [open, setOpen] = useState(['profile'])

<GlassAccordion variant="tiles" multiple value={open} onValueChange={setOpen}>
  <GlassAccordionItem value="profile">…</GlassAccordionItem>
  <GlassAccordionItem value="billing">…</GlassAccordionItem>
  <GlassAccordionItem value="team" disabled>…</GlassAccordionItem>
</GlassAccordion>`,
      },
      h('Content the page can find', 'Sayfanın bulabildiği içerik'),
      {
        type: 'p',
        text: t(
          'Closed content leaves the page. `keepMounted` keeps it in the HTML, hidden, so a crawler that runs no script still reads it; `hiddenUntilFound` also lets the browser\'s find in page match its text, and the item opens when it does. Set either on `GlassAccordion` for every item, or on one `GlassAccordionContent`.',
          'Kapalı içerik sayfadan çıkar. `keepMounted` onu gizli olarak HTML\'de tutar; betik çalıştırmayan bir tarayıcı botu da onu okur. `hiddenUntilFound` ayrıca tarayıcının sayfada bul özelliğinin metnini bulmasına izin verir; bulduğunda öğe açılır. İkisini de bütün öğeler için `GlassAccordion` üzerinde ya da tek bir `GlassAccordionContent` üzerinde ver.',
        ),
      },
            { type: 'note', text: t('Speed: the preview above has a Default / Quick switch. Quick plays Emil Kowalski\'s timings; the default is the speed the glass was made with. Set it on one component with `tempo`, or for the whole page once with `setGlassTempo(\'quick\')`; the prop wins over the page. Nothing extra to install.', 'Hız: yukarıdaki önizlemede Varsayılan / Hızlı seçimi var. Hızlı, Emil Kowalski\'nin sürelerini oynar; varsayılan, camın yapıldığı hızdır. Tek bir bileşende `tempo` ile ya da bütün sayfa için bir kez `setGlassTempo(\'quick\')` ile ayarla; prop sayfadakini geçer. Ek bir kurulum gerekmez.') },
      h('API reference', 'API referansı'),
      {
        type: 'props',
        rows: [
          { name: 'tempo', type: "'default' | 'quick'", default: "'default'", description: t('On `GlassAccordion`: `quick`: a card opens in 0.3 s and closes in 0.25 instead of 0.45, and the tiles move on a stiffer spring (Emil Kowalski\'s timings). Left out: the page\'s tempo (`setGlassTempo`), else `default`, the speed it was made with.', '`GlassAccordion` üzerinde: `quick`: bir kart 0,45 saniye yerine 0,3 saniyede açılır, 0,25 saniyede kapanır; karolar daha sert bir yayla hareket eder (Emil Kowalski\'nin süreleri). Verilmezse sayfanın hızı (`setGlassTempo`), o da yoksa `default`, yapıldığı hız.') },
          { name: 'variant', type: "'pills' | 'tiles'", default: "'pills'", description: t('Pills that each open into a card, or a block of tiles that part to let one open.', 'Her biri bir karta açılan haplar ya da biri açılsın diye ayrılan karolardan bir blok.') },
          { name: 'value / defaultValue / onValueChange', type: 'string[] / string[] / (value: string[], details) => void', description: t('On `GlassAccordion`: the values of the open items. Control them yourself, or let the accordion keep its own state.', '`GlassAccordion` üzerinde: açık öğelerin değerleri. Onları kendin yönet ya da accordion kendi durumunu tutsun.') },
          { name: 'multiple', type: 'boolean', default: 'false', description: t('Whether several items can be open at once.', 'Aynı anda birkaç öğenin açık olup olamayacağı.') },
          { name: 'collapsible', type: 'boolean', default: 'true', description: t('Whether the open item can close. `false` keeps one open.', 'Açık öğenin kapanıp kapanamayacağı. `false` birini açık tutar.') },
          { name: 'disabled', type: 'boolean', default: 'false', description: t('Stops every item from opening or closing. On `GlassAccordionItem`: that item.', 'Bütün öğelerin açılıp kapanmasını durdurur. `GlassAccordionItem` üzerinde: o öğeyi.') },
          { name: 'bounce', type: 'boolean', default: 'true', description: t('Tiles: whether the height goes a little past its size before it settles.', 'Karolar: boyun oturmadan önce kendini biraz aşıp aşmadığı.') },
          { name: 'tint / blur / optics', type: 'number / number / GlassOptics', default: '0.6 / 10.25', description: t('The glass, as on Card: how much tint covers the page, how much it is frosted (px), and the fine-tuning.', 'Cam, Card\'daki gibi: rengin sayfayı ne kadar örttüğü, ne kadar buzlandığı (px) ve ince ayarlar.') },
          { name: 'keepMounted / hiddenUntilFound', type: 'boolean', default: 'false', description: t('Keep closed content in the page, hidden; let find in page open it. Also on `GlassAccordionContent`, for one item.', 'Kapalı içeriği gizli olarak sayfada tutar; sayfada bul onu açabilir. Tek öğe için `GlassAccordionContent` üzerinde de verilir.') },
          { name: 'controller', type: 'AccordionController', description: t('From `createAccordionController()`: opens, closes and toggles items from anywhere (`open(value)`, `closeAll()`).', '`createAccordionController()` ile oluşturulur: öğeleri her yerden açar, kapatır ve değiştirir (`open(value)`, `closeAll()`).') },
          { name: 'GlassAccordionList className', type: 'string', description: t('Pills: the column the items stand in (`flex flex-col items-start gap-3`).', 'Haplar: öğelerin dizildiği sütun (`flex flex-col items-start gap-3`).') },
          { name: 'GlassAccordionItem value', type: 'string', description: t('Names the item in the accordion\'s `value`; the up and down buttons step only to items that have one. `onOpenChange` runs before it opens or closes.', 'Öğeyi accordion\'un `value` değerinde adlandırır; yukarı ve aşağı düğmeleri yalnızca değeri olan öğelere geçer. `onOpenChange` açılmadan ya da kapanmadan önce çalışır.') },
          { name: 'GlassAccordionItem className', type: 'string', description: t('Classes for the pill (its corners are 28 px; its size belongs to the motion) or for the tile (`px-6` by default; its 18 px corners and the 10 px around an open tile belong to the motion).', 'Hap (köşeleri 28 px; boyutu harekete aittir) ya da karo (varsayılan `px-6`; 18 px köşeleri ve açık karonun çevresindeki 10 px harekete aittir) için sınıflar.') },
          { name: 'GlassAccordionTrigger / GlassAccordionContent className', type: 'string', description: t('Classes for the label (a pill\'s: `h-14 ps-3.5 pe-8 text-base font-medium`) and for the content (a card\'s: `p-7 text-base`).', 'Etiket (hapınki: `h-14 ps-3.5 pe-8 text-base font-medium`) ve içerik (kartınki: `p-7 text-base`) için sınıflar.') },
          { name: 'GlassAccordionPrevious / Next / Close', type: 'button props', description: t('Pills: the kit\'s own `GlassButton`, as 36 px discs. `className` places them, `aria-label` names them in your language (default `Previous`, `Next`, `Close`), and `children` replaces the icon.', 'Haplar: kitin kendi `GlassButton`\'ı, 36 px diskler olarak. `className` onları yerleştirir, `aria-label` kendi dilinde adlandırır (varsayılan `Previous`, `Next`, `Close`), `children` ikonun yerini alır.') },
        ],
      },
      h('Accessibility', 'Erişilebilirlik'),
      {
        type: 'list',
        items: [
          t('Every label is a `<button>` inside a heading (`h3`), with `aria-expanded` and `aria-controls`; its content is a `region` named by the label.', 'Her etiket bir başlığın (`h3`) içindeki bir `<button>`\'dır; `aria-expanded` ve `aria-controls` taşır. İçeriği, adını etiketten alan bir `region`\'dır.'),
          t('Pills: focus moves into the card as it opens, and Escape or Close returns it to the pill. The up and down buttons keep focus, so pressing one again keeps stepping; at an end they are `aria-disabled`, not removed.', 'Haplar: kart açılırken odak karta geçer; Escape ya da Close onu hapa geri verir. Yukarı ve aşağı düğmeleri odağı tutar, böylece yeniden basmak adımlamayı sürdürür; uçta kaldırılmazlar, `aria-disabled` olurlar.'),
          t('Tiles: Tab moves from question to question; Enter and Space open and close.', 'Karolar: Tab sorudan soruya geçer; Enter ve Space açıp kapatır.'),
          t('Closed content is out of the page, or hidden with `keepMounted`, so it is never read or focused while closed.', 'Kapalı içerik sayfanın dışındadır ya da `keepMounted` ile gizlidir; kapalıyken okunmaz ve odaklanmaz.'),
          t('With reduced motion a card or a tile takes its size at once and the content only fades. Without WebGL2 the pills and the tiles are plain frosted panels.', 'Hareketi azalt açıksa kart ya da karo boyutunu bir anda alır, içerik yalnızca belirir. WebGL2 yoksa haplar ve karolar düz, buzlu panellerdir.'),
        ],
      },
    ],
  },
  {
    slug: 'toast',
    group: 'components',
    title: t('Toast', 'Toast'),
    name: 'GlassToaster',
    description: t(
      'News that arrives on the page: the page leans in towards the place where a toast is about to stand, the toast comes up out of it, and a ripple runs out as the page lets go. Toasts pile up behind the newest one; press the pile and it opens into a list under a header of glass buttons that shows less or clears it. Each toast is swiped away.',
      'Sayfaya gelen haber: sayfa, bildirimin duracağı yere doğru içe bükülür, bildirim oradan çıkar ve sayfa kendini bırakırken dışarı bir dalga yayılır. Bildirimler en yenisinin arkasında yığılır; yığına basınca, daha az gösteren ya da hepsini temizleyen cam butonlu bir başlığın altında listeye açılır. Her bildirim kaydırılarak gönderilir.',
    ),
    verb: t('Arrive', 'Gel'),
    signature: t('The page leans in towards one place, and a toast comes up out of it.', 'Sayfa bir noktaya doğru içe bükülür ve bildirim oradan çıkar.'),
    hero: 'glass-toast-basic',
    blocks: [
      {
        type: 'when',
        use: [
          t('News that asks nothing of the visitor, or offers one way back: saved, sent, copied, archived with an Undo.', 'Ziyaretçiden bir şey istemeyen ya da tek bir geri dönüş sunan haberler: kaydedildi, gönderildi, kopyalandı, bir Geri Al ile arşivlendi.'),
          t('The outcome of something that took a moment: an upload, a save over a slow connection. One toast loads, then turns into the result.', 'Biraz süren bir işin sonucu: bir yükleme, yavaş bağlantıda bir kayıt. Tek bir bildirim yüklenir, sonra sonuca dönüşür.'),
          t('Something nobody pressed: a message from someone else, a payment that came in.', 'Kimsenin basmadığı bir şey: başkasından gelen bir mesaj, hesaba geçen bir ödeme.'),
        ],
        avoid: [
          t('A question that must be answered: use Dialog with `alert`. A toast leaves by itself.', 'Yanıtlanması gereken bir soru: `alert` ile Dialog kullan. Bildirim kendiliğinden gider.'),
          t('What is wrong with one field of a form: say it beside the field, where it stays.', 'Bir formun tek bir alanındaki hata: bunu alanın yanında, kalıcı olarak söyle.'),
          t('Every row checked or every key typed: the page leaning in marks a moment, and a moment that repeats is noise. Keep such toasts rare, or give the toaster `gather={false}`.', 'İşaretlenen her satır ya da yazılan her tuş: sayfanın içe bükülmesi bir anı işaretler, tekrarlayan bir an ise gürültüdür. Böyle bildirimleri seyrek tut ya da toaster\'a `gather={false}` ver.'),
        ],
      },
      { type: 'install', item: 'toast' },
      {
        type: 'note',
        text: t(
          'The behaviour (the queue and its timers, the top layer, the stack\'s measures, the swipe, F6 and Escape, the announcements to screen readers) comes from UI SDK, so Toast needs `@ui-sdk/core` and `@ui-sdk/react`. The install command adds them at the exact version this was built on: UI SDK is in beta and its API may still change.',
          'Davranış (kuyruk ve zamanlayıcıları, üst katman, yığının ölçüleri, kaydırma, F6 ve Escape, ekran okuyuculara duyurular) UI SDK\'dan gelir; bu yüzden Toast `@ui-sdk/core` ve `@ui-sdk/react` paketlerine ihtiyaç duyar. Kurulum komutu onları, bileşenin yazıldığı tam sürümle ekler: UI SDK beta aşamasında ve API\'si hâlâ değişebilir.',
        ),
      },
      h('Usage', 'Kullanım'),
      {
        type: 'code',
        title: 'app.tsx',
        code: `import { GlassToaster, toast } from '@/components/liquid-glass/glass-toast'

// Once, near the root of your app.
<GlassToaster />

// From anywhere: a component, a server action's callback, plain code.
toast('Event created')
toast.success('Changes saved', { description: 'Friday at 10:00' })
toast('Message archived', { action: { label: 'Undo', onAction: restore } })`,
      },
      {
        type: 'p',
        text: t(
          'Place `GlassToaster` once and call `toast()` from anywhere; it returns the toast\'s id. As a toast arrives, the page around where it will stand is drawn in towards that place for a third of a second, softening in a ring around it. Half way through, the toast comes up out of it: it fades up as it grows from 80%, lands a little past its size and settles, on the spring Dialog\'s pane rises on. Then the page lets go and one crest runs outwards, leaving it flat. The toast wears the glass of every surface that opens over the page (Dialog\'s pane, a Popover, a Menu): a 60% tint, a 10 px frost and a rim that bends the page it covers, and its text follows the tone of the glass.',
          '`GlassToaster`\'ı bir kez yerleştir ve `toast()`\'u her yerden çağır; bildirimin id\'sini döndürür. Bir bildirim gelirken, duracağı yerin etrafındaki sayfa saniyenin üçte biri boyunca o noktaya doğru içe çekilir ve etrafında bir halka hâlinde yumuşar. Yolun yarısında bildirim oradan çıkar: %80\'den büyürken belirir, boyunu biraz aşar ve yerine oturur; Dialog\'un panosunun yükseldiği yayla. Sonra sayfa kendini bırakır ve dışarı doğru tek bir dalga yayılıp onu yeniden düz bırakır. Bildirim, sayfanın üstüne açılan her yüzeyin (Dialog\'un panosu, Popover, Menu) camını taşır: %60 ton, 10 px buz ve kapladığı sayfayı büken bir kenar; yazısı da camın tonunu izler.',
        ),
      },
      {
        type: 'p',
        text: t(
          'The stack stands at the top right of the screen unless you place it elsewhere (`side`, `align`). Newer toasts come in front: the ones behind stand as tall as the newest, a little smaller each, and show 10 px under it. It looks the same wherever it stands, the newest on top and the rest under it: at the bottom of the screen the stack stands on its place, so the newest is lifted by the ones under it. Press the pile, or move the keyboard\'s focus into it, and it opens into a list, as a notification centre does: each toast under the one before it, below a header with the list\'s name (`title`) and two small glass buttons. The header\'s row only frosts the page behind it, with the toasts\' own blur: no tint, no line, no bend and no edge. The frost has nowhere it begins: it grows from nothing well past the row to twice the toasts\' blur under the name, so the name reads over whatever the list covers and no card stands behind it. Show less folds the list back into the pile. The other is a cross that opens into Clear while the pointer is on it, as Show less folds into an arrow, and dismisses every toast. The words are yours to translate (`labels`), `expanded` keeps the stack a list, and a list left with one toast closes by itself. The timers wait while the pointer or focus is in the stack. A toast leaves after five seconds (`duration`, in ms, on one toast or on a toaster made with `createToaster`; `Infinity` keeps it). It can be swiped towards the edge it stands on or the end it is aligned to, the glass following the finger over a picture of the page it already has, and the close button in its corner shows while the pointer is on it. However a toast is closed, it goes where it stands, as a notification does: within a seventh of a second what it says blurs away and the glass fades as it grows a little, so the page shows sharp through it before it has gone. A swiped one goes the same way on its way off to the side.',
          'Yığın, başka bir yere koymadıkça (`side`, `align`) ekranın sağ üstünde durur. Yeni bildirimler öne gelir: arkadakiler en yenisi kadar boyda, her biri biraz daha küçük durur ve onun altından 10 px taşar. Nerede durursa dursun aynı görünür, en yenisi üstte, ötekiler altında: ekranın altında yığın yerinin üstüne oturur, en yeni bildirimi altındakiler yukarı kaldırır. Yığına bas ya da klavyenin odağını içine taşı; bir bildirim merkezindeki gibi listeye açılır: her bildirim bir öncekinin altında, listenin adını (`title`) ve iki küçük cam butonu taşıyan bir başlığın altında. Başlığın satırı arkasındaki sayfayı yalnızca buzlar, bildirimlerin kendi bulanıklığıyla: ton yok, çizgi yok, bükme yok, kenar yok. Buzun başladığı bir yer yoktur: satırın epey dışında hiçten başlar, adın altında bildirimlerin bulanıklığının iki katına varır; böylece ad, listenin örttüğü her şeyin üstünde okunur ve arkasında bir kart durmaz. Daha az göster listeyi yeniden yığına katlar. Öbürü bir çarpıdır; işaretçi üstündeyken Temizle\'ye açılır, o sırada Daha az göster bir oka katlanır; basınca bütün bildirimleri kapatır. Sözcükleri sen çevirirsin (`labels`), `expanded` yığını hep liste tutar, tek bildirimi kalan liste kendiliğinden kapanır. İşaretçi ya da odak yığındayken zamanlayıcılar bekler. Bir bildirim beş saniye sonra gider (`duration`, ms olarak, tek bir bildirimde ya da `createToaster` ile oluşturulan bir toaster\'da; `Infinity` onu tutar). Durduğu kenara ya da hizalandığı uca doğru kaydırılabilir; cam, sayfanın elindeki resminin üstünde parmağı izler. Köşesindeki kapatma düğmesi işaretçi üstündeyken görünür. Bildirim nasıl kapatılırsa kapatılsın, bir bildirimin yaptığı gibi durduğu yerde gider: saniyenin yedide biri içinde yazısı bulanıklaşarak kaybolur, cam da hafifçe büyürken solar; cam daha gitmeden sayfa arkasında net görünür. Kaydırılan bildirim de yana giderken aynı biçimde gider.',
        ),
      },
      h('Types and promises', 'Türler ve promise\'ler'),
      {
        type: 'p',
        text: t(
          '`toast.success`, `.info`, `.warning`, `.error` and `.loading` set the toast\'s type: it brings its own icon, and decides how the toast is announced (an error interrupts, the others wait for a pause). `toast.promise()` shows a loading toast and turns the same toast into the result when the promise settles; each message is a string, or options with a description and an action. A loading toast stays until it is updated or dismissed.',
          '`toast.success`, `.info`, `.warning`, `.error` ve `.loading` bildirimin türünü belirler: tür kendi ikonunu getirir ve bildirimin nasıl duyurulacağına karar verir (hata araya girer, diğerleri bir duraklamayı bekler). `toast.promise()` yükleniyor bildirimi gösterir ve promise sonuçlanınca aynı bildirimi sonuca çevirir; her mesaj bir metin ya da açıklaması ve eylemi olan seçeneklerdir. Yükleniyor bildirimi güncellenene ya da kapatılana kadar kalır.',
        ),
      },
      { type: 'demo', id: 'glass-toast-types', title: t('Every type, and a promise', 'Bütün türler ve bir promise') },
      h('Actions', 'Eylemler'),
      {
        type: 'p',
        text: t(
          'An `action` is a soft pill at the end of the toast, like Undo; with an `href` it is a link. Pressing it runs `onAction` and closes the toast, and a Promise returned from it keeps the toast open and the button pending until it settles. A `cancel` is a second button, plain text beside the action, that only dismisses (`GlassToastClose` in a toast you render yourself). `onDismiss` tells you why a toast is closing (`timeout`, `swipe`, `close-press`, `escape-key`, `action`), and `dismissible: false` takes the swipe, Escape and the corner button away for a toast that has to be answered with its own button.',
          'Bir `action`, bildirimin sonunda duran yumuşak bir haptır; Geri Al gibi. `href` verilirse bir bağlantı olur. Basınca `onAction` çalışır ve bildirim kapanır; ondan dönen bir Promise, sonuçlanana kadar bildirimi açık, butonu beklemede tutar. Bir `cancel`, eylemin yanında düz yazı duran ve yalnızca kapatan ikinci bir butondur (kendi çizdiğin bildirimde `GlassToastClose`). `onDismiss` bildirimin neden kapandığını söyler (`timeout`, `swipe`, `close-press`, `escape-key`, `action`); `dismissible: false` ise kendi butonuyla yanıtlanması gereken bir bildirimden kaydırmayı, Escape\'i ve köşedeki düğmeyi alır.',
        ),
      },
      {
        type: 'code',
        title: 'archive.tsx',
        code: `const id = toast('Message archived', {
  action: { label: 'Undo', onAction: async () => { await restore() } },
  onDismiss: ({ reason }) => console.log(reason),
})

toast.update(id, { title: 'Message restored', type: 'success' })
toast.dismiss(id) // or toast.dismiss() for every toast`,
      },
      h('A toast of your own', 'Kendi bildirimin'),
      {
        type: 'p',
        text: t(
          'The toaster\'s children render each toast. `GlassToast` is the pane of glass; put `GlassToastTitle`, `GlassToastDescription`, `GlassToastAction` and `GlassToastClose` in it, and anything of yours beside them. Empty, each part shows the text of the toast it is in. `icon` replaces the type\'s icon with an avatar or an app\'s mark, and whatever else a toast needs travels in `data`. `side` and `align` place the stack: `top` or `bottom`, and `start`, `center` or `end`; the page leans in wherever it stands.',
          'Toaster\'ın çocukları her bildirimi çizer. `GlassToast` cam panodur; içine `GlassToastTitle`, `GlassToastDescription`, `GlassToastAction` ve `GlassToastClose` koy, yanlarına da kendinden ne istersen. Boş bırakılan her parça, içinde bulunduğu bildirimin metnini gösterir. `icon`, türün ikonunun yerine bir avatar ya da bir uygulamanın işaretini koyar; bildirimin başka neye ihtiyacı varsa `data` içinde gelir. `side` ve `align` yığını yerleştirir: `top` ya da `bottom`, ve `start`, `center` ya da `end`; sayfa, yığın nerede duruyorsa oraya doğru bükülür.',
        ),
      },
      { type: 'demo', id: 'glass-toast-custom', title: t('Messages, at the bottom of the screen', 'Ekranın altında mesajlar') },
      h('The page leaning in', 'Sayfanın içe bükülmesi'),
      {
        type: 'p',
        text: t(
          'The lean is `gatherPage()`, in `glass-gather.ts`, and it is ported from the page effect of glimm (glimm.dev, MIT): the gather that reads the page further out around a point, the ring of blur around it, and the crest and trough of the ripple are its, with its numbers, but for the ring, which is wider for a toast: 40 px of blur where glimm has 16 (Sweep\'s lean keeps 16). glimm moves the page itself, which takes HTML-in-Canvas (Chrome 157 and later). This moves a picture of the page, painted by the kit\'s own `dom-snapshot`, so it runs wherever WebGL2 does. The picture is of the field around the toast alone and is taken once (again every 120 ms only while something in it moves by itself), and it shows only where it moves the page: everywhere else, and before and after, the page under it is the page. A scroll or a resize lets go at once. It carries no colour band of its own.',
          'Bükülme, `glass-gather.ts` içindeki `gatherPage()`\'dir ve glimm\'in sayfa efektinden (glimm.dev, MIT) taşındı: sayfayı bir noktanın etrafında daha dışarıdan okuyan toplanma, etrafındaki bulanıklık halkası ve dalganın tepesiyle çukuru onundur, kendi sayılarıyla; yalnız halka bir bildirim için daha geniştir: glimm\'in 16 px\'lik bulanıklığı yerine 40 px (Sweep\'in bükülmesi 16\'da kalır). glimm sayfanın kendisini hareket ettirir; bu HTML-in-Canvas ister (Chrome 157 ve sonrası). Bu ise sayfanın, kitin kendi `dom-snapshot`\'ının çizdiği bir resmini hareket ettirir; yani WebGL2 olan her yerde çalışır. Resim yalnızca bildirimin etrafındaki alanındır ve bir kez çekilir (yalnızca içinde kendi kendine hareket eden bir şey varken, 120 ms\'de bir yeniden); yalnızca sayfayı oynattığı yerde görünür: başka her yerde, öncesinde ve sonrasında, altındaki sayfa sayfanın kendisidir. Kaydırma ya da yeniden boyutlandırma onu hemen bırakır. Kendine ait bir renk bandı taşımaz.',
        ),
      },
      {
        type: 'code',
        title: 'quiet.tsx',
        code: `// The page stays still: toasts only come up.
<GlassToaster gather={false} />

// The lean by itself, for something of your own that arrives (a point of the viewport, CSS px).
import { gatherPage } from '@/components/liquid-glass/glass-gather'

gatherPage({ x: 640, y: 80 })

// The lean alone, for a page that waits on something it was asked for: you say how far in it is
// (0 to 1 is a toast's own lean; up to 2 is further in) and when it ends. \`keep\` is left as it
// is while the page leans in around it. The ripple is yours to run too: where its crest is, as a
// share of the field (0 to 1), and how strong.
import { leanPage } from '@/components/liquid-glass/glass-gather'

const page = leanPage({ x: 640, y: 400 }, { keep: button })
page?.lean(1)
page?.ripple(0.4, 1)
page?.end()`,
      },
      h('API reference', 'API referansı'),
      {
        type: 'props',
        rows: [
          { name: 'toast(message, options) / toast(options)', type: '(…) => string', description: t('Shows a toast and returns its id. `toast.success`, `.info`, `.warning`, `.error` and `.loading` set the type; `toast.promise(promise, { loading, success, error })` follows a promise; `toast.update(id, options)` changes one and `toast.dismiss(id?)` closes one, or all.', 'Bir bildirim gösterir ve id\'sini döndürür. `toast.success`, `.info`, `.warning`, `.error` ve `.loading` türü belirler; `toast.promise(promise, { loading, success, error })` bir promise\'i izler; `toast.update(id, options)` birini değiştirir, `toast.dismiss(id?)` birini ya da hepsini kapatır.') },
          { name: 'title / description', type: 'ReactNode', description: t('On a toast: the main message, and more detail under it.', 'Bir bildirimde: ana mesaj ve altındaki ayrıntı.') },
          { name: 'duration', type: 'number', default: '5000', description: t('On a toast, or in `createToaster({ duration })`: how long it shows, in ms. `Infinity` keeps it until it is dismissed. Timers wait while the pointer or focus is in the stack, and while the page is hidden.', 'Bir bildirimde ya da `createToaster({ duration })` içinde: ne kadar göründüğü, ms. `Infinity` kapatılana kadar tutar. İşaretçi ya da odak yığındayken ve sayfa gizliyken zamanlayıcılar bekler.') },
          { name: 'action', type: '{ label, onAction?, href?, dismiss? }', description: t('On a toast: a button that does something, like Undo. A Promise from `onAction` keeps the toast open until it settles; `href` makes it a link.', 'Bir bildirimde: bir şey yapan bir buton, Geri Al gibi. `onAction`\'dan dönen Promise, sonuçlanana kadar bildirimi açık tutar; `href` onu bağlantı yapar.') },
          { name: 'cancel / dismissible / onDismiss', type: '{ label, onCancel? } / boolean / (details) => void', description: t('On a toast: a button that only dismisses it, whether the visitor can dismiss it (default `true`), and a callback with the reason it closes; `details.cancel()` keeps it.', 'Bir bildirimde: onu yalnızca kapatan bir buton, ziyaretçinin onu kapatıp kapatamayacağı (varsayılan `true`) ve kapanma nedenini veren bir geri çağırma; `details.cancel()` onu tutar.') },
          { name: 'id / type / priority / data', type: "string / ToastType / 'polite' | 'assertive' / unknown", description: t('On a toast: an id of your own (a toast with an id that is showing is updated in place), its type, how it is announced, and anything else for your own rendering.', 'Bir bildirimde: kendi id\'in (gösterilmekte olan bir id\'ye sahip bildirim yerinde güncellenir), türü, nasıl duyurulduğu ve kendi çizimin için başka her şey.') },
          { name: 'GlassToaster side / align', type: "'top' | 'bottom' / 'start' | 'center' | 'end'", default: "'top' / 'end'", description: t('Where the stack stands: the top right corner by default. On either side the newest is on top and the rest show under it. Swiping towards the side dismisses a toast and, unless it is centred, so does swiping towards the end it is aligned to.', 'Yığının durduğu yer: varsayılan olarak sağ üst köşe. İki kenarda da en yenisi üstte durur, ötekiler altından görünür. Kenara doğru kaydırmak bildirimi kapatır; ortalanmamışsa hizalandığı uca doğru kaydırmak da.') },
          { name: 'GlassToaster gather', type: 'boolean', default: 'true', description: t('The page leans in towards a toast as it arrives, and ripples as it lets go. `false` leaves the page still.', 'Bildirim gelirken sayfa ona doğru içe bükülür, bırakırken dalgalanır. `false` sayfayı yerinde bırakır.') },
          { name: 'GlassToaster maxVisible / expanded', type: 'number / boolean', default: '3 / false', description: t('How many toasts show at once (the rest wait, with their timers stopped), and whether the stack is always a list (its header then has no Show less).', 'Aynı anda kaç bildirimin göründüğü (gerisi zamanlayıcıları durmuş hâlde bekler) ve yığının hep liste olup olmadığı (başlığında o zaman Daha az göster olmaz).') },
          { name: 'GlassToaster title / labels', type: 'ReactNode / { less?: string; clear?: string }', default: "— / { less: 'Show less', clear: 'Clear' }", description: t('The name of the open list, at the start of its header (left out: the two buttons alone), and the words on those buttons, in the page\'s language.', 'Açık listenin adı, başlığının başında (verilmezse yalnızca iki buton) ve o butonların üstündeki sözcükler, sayfanın dilinde.') },
          { name: 'GlassToaster offset', type: 'number', default: '16', description: t('How far the stack keeps from the edges of the screen, in px.', 'Yığının ekran kenarlarından uzaklığı, px.') },
          { name: 'GlassToaster toaster', type: 'Toaster', description: t('From `createToaster()`: a second queue, for a second toaster with its own toasts.', '`createToaster()` ile oluşturulur: kendi bildirimleri olan ikinci bir toaster için ikinci bir kuyruk.') },
          { name: 'GlassToaster shortcut / aria-label', type: 'string | null / string', default: "'F6' / 'Notifications'", description: t('The key that moves focus into the stack and back (`null` turns it off), and the name of the region: set it in the page\'s language.', 'Odağı yığına ve geri taşıyan tuş (`null` kapatır) ve bölgenin adı: sayfanın dilinde ver.') },
          { name: 'GlassToaster tint / blur / optics', type: 'number / number / GlassOptics', default: '0.6 / 10.25', description: t('The toasts\' glass, as on Card: how much tint covers the page, how much it is frosted (px), and the fine-tuning.', 'Bildirimlerin camı, Card\'daki gibi: rengin sayfayı ne kadar örttüğü, ne kadar buzlandığı (px) ve ince ayarlar.') },
          { name: 'GlassToaster children', type: '(toast, item) => ReactNode', description: t('Renders each toast, with `GlassToast` and its parts. Left out, a toast shows its icon, title, description, cancel button and action.', 'Her bildirimi `GlassToast` ve parçalarıyla çizer. Verilmezse bildirim ikonunu, başlığını, açıklamasını, vazgeç butonunu ve eylemini gösterir.') },
          { name: 'GlassToast icon', type: 'ReactNode', description: t('What stands before the text, in place of the type\'s icon. `null`: nothing.', 'Yazının önünde, türün ikonu yerine duran şey. `null`: hiçbir şey.') },
          { name: 'GlassToast className', type: 'string', description: t('Classes for the pane: `rounded-[22px]` by default.', 'Pano için sınıflar: varsayılan olarak `rounded-[22px]`.') },
          { name: 'GlassToastTitle / GlassToastDescription', type: 'children, className', description: t('The toast\'s title and description; the toast\'s own text when they have no children.', 'Bildirimin başlığı ve açıklaması; çocukları yoksa bildirimin kendi metni.') },
          { name: 'GlassToastAction onAction / dismiss', type: '(event, details) => unknown / boolean', description: t('The action\'s button. `onAction` runs in place of the toast\'s own; `dismiss={false}` keeps the toast open after it.', 'Eylemin butonu. `onAction` bildirimin kendisininkinin yerine çalışır; `dismiss={false}` sonrasında bildirimi açık tutar.') },
          { name: 'GlassToastClose action', type: '() => unknown', description: t('A text button that closes the toast. Its `action` runs first; a Promise from it keeps the toast open until it settles.', 'Bildirimi kapatan düz yazı bir buton. Önce `action` çalışır; ondan dönen Promise, sonuçlanana kadar bildirimi açık tutar.') },
        ],
      },
      h('Accessibility', 'Erişilebilirlik'),
      {
        type: 'list',
        items: [
          t('Every toast is announced once through a live region, without taking focus: politely, and an error at once. Keep messages short, and give one that has to stay `duration: Infinity`.', 'Her bildirim bir canlı bölge üzerinden, odağı almadan bir kez duyurulur: kibarca, hata ise hemen. Mesajları kısa tut; kalması gerekene `duration: Infinity` ver.'),
          t('While it has toasts the stack is a landmark named Notifications: set `aria-label` in the page\'s language.', 'Bildirimi olduğu sürece yığın, Notifications adlı bir yer işaretidir: `aria-label`\'ı sayfanın dilinde ver.'),
          t('F6 moves focus to the newest toast and back, and the pile opens into a list as the keyboard\'s focus comes in; Tab goes through the header\'s buttons, the toasts and their buttons, and Escape dismisses the toast that has focus. The stack stays reachable over a modal dialog.', 'F6 odağı en yeni bildirime ve geri taşır, klavyenin odağı girince yığın listeye açılır; Tab başlığın butonları, bildirimler ve butonları arasında gezer, Escape odaktaki bildirimi kapatır. Yığına kipli bir dialog\'un üstündeyken de ulaşılır.'),
          t('The timers wait while the pointer or focus is in the stack, while the page is hidden and while its window is inactive.', 'İşaretçi ya da odak yığındayken, sayfa gizliyken ve penceresi etkin değilken zamanlayıcılar bekler.'),
          t('With reduced motion the page stays still and a toast only fades. Without WebGL2 it is a plain frosted panel, and the page stays still too.', 'Hareketi azalt açıksa sayfa yerinde kalır ve bildirim yalnızca belirir. WebGL2 yoksa düz, buzlu bir paneldir ve sayfa yine yerinde kalır.'),
        ],
      },
    ],
  },
  {
    slug: 'date-reel',
    group: 'components',
    title: t('Date Reel', 'Date Reel'),
    name: 'GlassDateReel',
    description: t(
      'A date and time picker of wheels that turn like a drum. Flick one and it glides on and lands on an entry; drag one past its end and it stretches and comes back. Every wheel is a segment of UI SDK\'s Date Input, so the keyboard, typing and the form work as in any date field.',
      'Bir tambur gibi dönen makaralardan bir tarih ve saat seçici. Birini savur, süzülür ve bir girdiye iner; birini sonunun ötesine sürükle, esner ve geri gelir. Her makara UI SDK\'nın Date Input\'unun bir segmentidir; klavye, yazma ve form her tarih alanındaki gibi çalışır.',
    ),
    verb: t('Spin', 'Çevir'),
    signature: t('Flick a wheel of dates: it glides on and lands on an entry.', 'Bir tarih makarasını savur: süzülür ve bir girdiye iner.'),
    hero: 'glass-date-reel-basic',
    blocks: [
      {
        type: 'when',
        use: [
          t('A time that is near and roughly known: sending later, a reminder, a booking in the next weeks.', 'Yakın ve aşağı yukarı bilinen bir zaman: sonra göndermek, bir hatırlatma, önümüzdeki haftalarda bir rezervasyon.'),
          t('A time alone (`mode="time"`), with a minute step that matches what can be booked (`minuteStep`).', 'Yalnız bir saat (`mode="time"`), rezerve edilebilene uyan bir dakika adımıyla (`minuteStep`).'),
          t('A touch screen, where turning a wheel is quicker than typing digits.', 'Bir makarayı çevirmenin rakam yazmaktan daha hızlı olduğu dokunmatik ekran.'),
        ],
        avoid: [
          t('A date people know by heart (a birthday) or one far off: typing it is quicker. Use UI SDK\'s Date Input.', 'İnsanların ezbere bildiği (bir doğum günü) ya da çok uzak bir tarih: yazmak daha hızlıdır. UI SDK\'nın Date Input\'unu kullan.'),
          t('Choosing a day by where it falls in the week or month: a calendar shows that, a wheel does not.', 'Bir günü haftada ya da ayda nereye düştüğüne bakarak seçmek: bunu bir takvim gösterir, makara göstermez.'),
        ],
      },
      { type: 'install', item: 'date-reel' },
      {
        type: 'note',
        text: t(
          'The behaviour (the segments in the locale\'s order, the arrow keys, typing digits, AM and PM, min and max, unavailable dates, the hidden input the form submits, the Field it is in) comes from UI SDK\'s Date Input (Time Input with `mode="time"`), so Date Reel needs `@ui-sdk/core` and `@ui-sdk/react`. The install command adds them at the exact version this was built on: UI SDK is in beta and its API may still change.',
          'Davranış (yerel ayarın sırasıyla segmentler, ok tuşları, rakam yazmak, 12 saatlik düzende ÖÖ ve ÖS, min ve max, seçilemeyen tarihler, formun gönderdiği gizli input, içinde durduğu Field) UI SDK\'nın Date Input\'undan (`mode="time"` ile Time Input) gelir; bu yüzden Date Reel `@ui-sdk/core` ve `@ui-sdk/react` paketlerine ihtiyaç duyar. Kurulum komutu onları, bileşenin yazıldığı tam sürümle ekler: UI SDK beta aşamasında ve API\'si hâlâ değişebilir.',
        ),
      },
      h('Usage', 'Kullanım'),
      {
        type: 'code',
        title: 'app.tsx',
        code: `import { GlassDateReel } from '@/components/liquid-glass/glass-date-reel'

<GlassDateReel aria-label="Send at" defaultValue="2026-12-10T09:00" minuteStep={5} onValueChange={(value) => schedule(value)} />`,
      },
      {
        type: 'p',
        text: t(
          'The value is UI SDK\'s: an ISO string, `"2026-12-10T09:00"` (`"2026-12-10"` with `mode="date"`, `"09:00"` with `mode="time"`), and `onValueChange` runs once a wheel has come to rest, not while it turns. The month, the day, the hour and the minute go round; the year ends. The clock is the page language\'s: 24 hours in Turkish, with no AM/PM wheel; in a 12 hour language (English) that wheel ends too. A tap on an entry above or below the band turns it in, and the mouse wheel turns a wheel too. To set the value from elsewhere (a button for tomorrow at nine), pass UI SDK\'s controller (`createDateInputController()`): the wheels turn to it one after another.',
          'Değer UI SDK\'nındır: bir ISO metni, `"2026-12-10T09:00"` (`mode="date"` ile `"2026-12-10"`, `mode="time"` ile `"09:00"`); `onValueChange` makara dönerken değil, durduğunda bir kez çalışır. Ay, gün, saat ve dakika döner durur; yıl biter. Saat sayfanın dilinin düzenindedir: Türkçede 24 saattir, ÖÖ/ÖS makarası çıkmaz; 12 saatlik bir dilde (İngilizcede AM/PM) o makara da biter. Şeridin üstündeki ya da altındaki bir girdiye dokunmak onu şeride çevirir; fare tekerleği de makarayı çevirir. Değeri başka bir yerden ayarlamak için (yarın dokuz için bir buton) UI SDK\'nın controller\'ını ver (`createDateInputController()`): makaralar ona sırayla döner.',
        ),
      },
      {
        type: 'p',
        text: t(
          'The motion was measured frame by frame on Arc UI\'s Date reel and rebuilt on the kit\'s own code (`DATE_REEL`): a row turns the drum 20° and narrows as it turns away, under the finger the drum\'s face moves with it, a flick slows by friction and is reshaped a little so that it lands on an entry exactly, and a wheel let go settles on a spring that does not bounce. The band across the wheels is a flat fill, not glass, and a sharp copy of the wheels above it shows what it holds.',
          'Hareket, Arc UI\'ın Date reel\'inde kare kare ölçüldü ve kitin kendi kodunda yeniden kuruldu (`DATE_REEL`): bir satır tamburu 20° döndürür ve uzaklaştıkça daralır, parmağın altında tamburun yüzü onunla birlikte gider, bir savurma sürtünmeyle yavaşlar ve bir girdiye tam inmesi için biraz yeniden biçimlenir, bırakılan makara sekmeyen bir yayla yerine oturur. Makaraların ortasından geçen şerit cam değil, düz bir dolgudur; üstündeki makaraların keskin bir kopyası, şeridin tuttuğunu gösterir.',
        ),
      },
      h('API reference', 'API referansı'),
      {
        type: 'props',
        rows: [
          { name: 'mode', type: "'datetime' | 'date' | 'time'", default: "'datetime'", description: t('Which wheels: the date and the time, the date alone, or the time alone (on UI SDK\'s Time Input).', 'Hangi makaralar: tarih ve saat, yalnız tarih ya da yalnız saat (UI SDK\'nın Time Input\'u üzerinde).') },
          { name: 'value / defaultValue / onValueChange', type: 'string | null', description: t('As on UI SDK\'s Date Input, with the reason for each change. Left out, the wheels start at now.', 'UI SDK\'nın Date Input\'undaki gibi, her değişikliğin nedeniyle. Verilmezse makaralar şimdiden başlar.') },
          { name: 'min / max', type: 'string', description: t('The earliest and latest value (ISO); outside them the value is invalid and the text on the band turns red. They also bound the year wheel (100 years back and 20 ahead by default).', 'En erken ve en geç değer (ISO); dışında kalan değer geçersizdir ve şeritteki yazı kırmızıya döner. Yıl makarasının sınırları da bunlardır (varsayılan: 100 yıl geri, 20 yıl ileri).') },
          { name: 'minuteStep', type: '1 | 5 | 10 | 15 | 30', default: '1', description: t('Minutes between two entries of the minute wheel. The arrow keys go from entry to entry, and a typed minute between two is taken to the nearer one.', 'Dakika makarasının iki girdisi arasındaki dakika. Ok tuşları girdiden girdiye gider; iki girdi arasına yazılan dakika yakın olanına alınır.') },
          { name: 'hourCycle', type: '12 | 24', description: t('A 12 or 24 hour clock. Defaults to the locale\'s: 12 in American English, 24 in Turkish.', '12 ya da 24 saatlik düzen. Varsayılan, yerel ayarınki: Amerikan İngilizcesinde 12, Türkçede 24.') },
          { name: 'locale', type: 'string', description: t('The order of the wheels, the month names and the clock (AM/PM only where the language uses a 12 hour clock). Defaults to the page\'s language.', 'Makaraların sırası, ay adları ve saat düzeni (ÖÖ/ÖS yalnızca 12 saat kullanan dillerde; Türkçede yok). Varsayılan, sayfanın dili.') },
          { name: 'unavailable', type: 'DateMatchers', description: t('Dates that can\'t be chosen, as in UI SDK\'s Calendar.', 'Seçilemeyen tarihler, UI SDK\'nın Calendar\'ındaki gibi.') },
          { name: 'intro', type: 'boolean', default: 'true', description: t('The wheels turn in one after another the first time the picker is seen.', 'Seçici ilk görüldüğünde makaralar birbiri ardına dönerek gelir.') },
          { name: 'controller', type: 'DateInputController', description: t('UI SDK\'s controller, to set, clear or focus it from elsewhere: the wheels turn to a value set this way.', 'Onu başka yerden ayarlamak, temizlemek ya da odaklamak için UI SDK\'nın controller\'ı: böyle ayarlanan değere makaralar döner.') },
          { name: 'name / form / required / disabled / readOnly', type: 'UI SDK Date Input', description: t('As on UI SDK\'s Date Input: the form submits the ISO value under `name`.', 'UI SDK\'nın Date Input\'undaki gibi: form ISO değeri `name` altında gönderir.') },
        ],
      },
      h('Accessibility', 'Erişilebilirlik'),
      {
        type: 'list',
        items: [
          t('It is UI SDK\'s group of spinbuttons, named by its Field\'s label or `aria-label`: each wheel is the input of its segment, named by its unit and read with its value.', 'UI SDK\'nın spinbutton grubudur; Field\'ının etiketiyle ya da `aria-label` ile adlandırılır: her makara kendi segmentinin input\'udur, birimiyle adlandırılır ve değeriyle okunur.'),
          t('Tab moves from wheel to wheel; the arrow keys, Page Up and Page Down, Home and End and digits change the focused one, and the wheel turns to what they set.', 'Tab makaradan makaraya geçer; ok tuşları, Page Up ve Page Down, Home ve End ile rakamlar odaktakini değiştirir, makara da onların ayarladığına döner.'),
          t('On a phone a press turns the wheel and brings up no keyboard.', 'Telefonda bir basış makarayı çevirir ve klavye açmaz.'),
          t('With reduced motion the wheels go to their entry at once and only fade in.', 'Hareketi azalt açıksa makaralar girdilerine hemen gider ve yalnızca belirerek gelir.'),
        ],
      },
    ],
  },
  {
    slug: 'carousel',
    group: 'components',
    title: t('Carousel', 'Carousel'),
    name: 'GlassCarousel',
    description: t(
      'A row of slides you browse by dragging, flicking or stepping through. The current slide sits in the middle and its neighbours wait at the sides, smaller and dimmer; under them a pill of dots whose current one is a bar, and round buttons of glass.',
      'Sürükleyerek, savurarak ya da adım adım gezilen bir slayt sırası. Geçerli slayt ortada durur, komşuları daha küçük ve daha soluk olarak yanlarda bekler; altlarında, geçerli olanı bir çubuk olan bir nokta hapı ve yuvarlak cam butonlar.',
    ),
    verb: t('Browse', 'Gez'),
    signature: t('Drag a row of slides: the next one grows into the middle.', 'Bir slayt sırasını sürükle: sıradaki büyüyerek ortaya gelir.'),
    hero: 'glass-carousel-vertical',
    blocks: [
      {
        type: 'when',
        use: [
          t('A short set of peers (products, case studies, photos) where the neighbours in view hint that there is more.', 'Görünen komşuların devamı olduğunu sezdirdiği kısa bir denkler kümesi (ürünler, vaka çalışmaları, fotoğraflar).'),
          t('A gallery browsed by drag, flick, trackpad swipe or the arrow keys.', 'Sürükleyerek, savurarak, izleme dörtgeninde kaydırarak ya da ok tuşlarıyla gezilen bir galeri.'),
          t('Highlights that rotate by themselves, with a pause button in sight (`interval`).', 'Kendi kendine dönen öne çıkanlar, görünür bir duraklatma butonuyla (`interval`).'),
        ],
        avoid: [
          t('Things people must see: what is on the fourth slide is seen by few. Show them all, in a grid or a list.', 'İnsanların görmesi gereken şeyler: dördüncü slayttakini pek az kişi görür. Hepsini bir ızgarada ya da listede göster.'),
          t('Steps that follow each other (a form, an onboarding): a carousel has no order to finish.', 'Birbirini izleyen adımlar (bir form, bir karşılama akışı): carousel\'de bitirilecek bir sıra yoktur.'),
          t('A long set: every slide stays mounted. Keep it to a handful.', 'Uzun bir küme: her slayt sayfada kalır. Bir avuçla yetin.'),
        ],
      },
      { type: 'install', item: 'carousel' },
      {
        type: 'note',
        text: t(
          'The behaviour (native scrolling and snapping, the drag and its pull past an end, the arrow keys, Home and End, the loop, rotation and what pauses it, the roles and the announcements) comes from UI SDK\'s Carousel, so Carousel needs `@ui-sdk/core` and `@ui-sdk/react`. The install command adds them at the exact version this was built on: UI SDK is in beta and its API may still change.',
          'Davranış (yerel kaydırma ve yerine oturma, sürükleme ve uçtan öteye çekme, ok tuşları, Home ve End, döngü, kendi kendine dönme ve onu duraklatanlar, roller ve duyurular) UI SDK\'nın Carousel\'inden gelir; bu yüzden Carousel `@ui-sdk/core` ve `@ui-sdk/react` paketlerine ihtiyaç duyar. Kurulum komutu onları, bileşenin yazıldığı tam sürümle ekler: UI SDK beta aşamasında ve API\'si hâlâ değişebilir.',
        ),
      },
      h('Usage', 'Kullanım'),
      {
        type: 'code',
        title: 'app.tsx',
        code: `import { GlassCarousel, GlassCarouselControls, GlassCarouselItem, GlassCarouselSlides } from '@/components/liquid-glass/glass-carousel'

<GlassCarousel aria-label="Harbour suites" interval={3000}>
  <GlassCarouselSlides>
    <GlassCarouselItem><img src="/suite-1.jpg" alt="Sea view suite" className="rounded-[20px]" /></GlassCarouselItem>
    <GlassCarouselItem><img src="/suite-2.jpg" alt="Garden suite" className="rounded-[20px]" /></GlassCarouselItem>
    <GlassCarouselItem><img src="/suite-3.jpg" alt="Loft suite" className="rounded-[20px]" /></GlassCarouselItem>
  </GlassCarouselSlides>
  <GlassCarouselControls />
</GlassCarousel>`,
      },
      {
        type: 'p',
        text: t(
          'A slide is as wide as `slideSize` says, `min(72cqw, 308px)` unless you say: `cqw` is a share of the carousel\'s own width, so it sizes to where you put it and not to the screen. What a slide shows is yours: a picture, a card. The slide in the middle is the only one you can reach into; a tap on a neighbour brings it to the middle. The page is counted from 1 (`page`, `defaultPage`, `onPageChange`), as in UI SDK.',
          'Bir slayt `slideSize` ne diyorsa o genişliktedir; sen söylemezsen `min(72cqw, 308px)`: `cqw` carousel\'in kendi genişliğinin bir payıdır, yani ekrana değil konduğu yere göre boyutlanır. Slaytın ne gösterdiği senindir: bir resim, bir kart. İçine ulaşılabilen tek slayt ortadakidir; bir komşuya dokunmak onu ortaya getirir. Sayfa UI SDK\'daki gibi 1\'den sayılır (`page`, `defaultPage`, `onPageChange`).',
        ),
      },
      {
        type: 'p',
        text: t(
          '`GlassCarouselControls` with nothing in it is the row under the slides, as wide as the slide in the middle: the dots, then previous and next at its end, and a play button at its start when the carousel has an `interval`. Where they need more room than the slide is wide (many dots under a narrow slide), the row is as wide as they are, the same way out on both sides. The buttons are the kit\'s own Button, `lg`, as 48 px discs, on a phone too (32 px only under a carousel too narrow for the row to fit in at 48): clear glass unless you colour them (`material="tinted"` and a `bg-*` class). To leave some out or to order them yourself, write its children: `GlassCarouselPlay`, `GlassCarouselIndicators`, `GlassCarouselPrevious`, `GlassCarouselNext`. The first time the controls are seen they come up from below, and where a play button stands right before the dots the two come as one body of glass: the pill\'s end then draws back, and the button swells where it belongs and pinches off, as a layer buds off Search\'s field. Previous and next, in the row the kit fills, arrive the same way: one body that the first of them buds off. With reduced motion they only fade in. Like every Button, each of them can be held and dragged: it follows the pointer a little way and swings back.',
          'İçi boş bir `GlassCarouselControls`, slaytların altındaki, ortadaki slayt kadar geniş satırdır: noktalar, sonunda önceki ve sonraki, carousel\'in bir `interval`\'ı varsa başında bir oynat butonu. Slaydın genişliğinden daha çok yere ihtiyaçları olduğunda (dar bir slaydın altında çok nokta) satır onlar kadar geniş olur, iki yana eşit taşarak. Butonlar kitin kendi Button\'ıdır, `lg` boyunda, telefonda da 48 px\'lik diskler olarak (yalnızca satırın 48 px\'te sığmadığı kadar dar bir carousel\'in altında 32 px): sen renklendirmedikçe saydam cam (`material="tinted"` ve bir `bg-*` sınıfı). Bazılarını çıkarmak ya da sırayı kendin kurmak için çocuklarını yaz: `GlassCarouselPlay`, `GlassCarouselIndicators`, `GlassCarouselPrevious`, `GlassCarouselNext`. Kontroller ilk görüldüklerinde aşağıdan gelir; oynat butonu noktaların hemen önündeyse ikisi tek bir cam gövde olarak gelir: sonra hapın ucu geri çekilir, buton yerinde büyür ve boyundan ayrılır, Search\'ün alanından bir katmanın kopması gibi. Kitin doldurduğu satırda önceki ve sonraki de aynı şekilde gelir: tek gövde, ilki ondan kopar. Hareketi azalt açıksa yalnızca belirirler. Her Button gibi bunlar da basılı tutulup sürüklenebilir: imlecin peşinden biraz gelir, bırakınca yerine yaylanır.',
        ),
      },
      {
        type: 'p',
        text: t(
          'The look and its numbers are those of Arc UI\'s Carousel (MIT), read from its source (`CAROUSEL`): a slide one step from the middle is at 0.9 of its size and half as bright, written from where the slides are on the screen, every frame they move, so nothing lags the finger. The dots are those of Chánh Đại\'s Apple Carousel (MIT), brought to this row\'s 48 px: a pill of the same glass as the buttons holds them, the current one is a bar three dots wide whose width changes over 400 ms, and while the carousel turns by itself a fill runs along the bar from its start over the slide\'s time, and waits while the pointer is over the carousel. A carousel that stands still shows the bar full.',
          'Görünüm ve sayıları, kaynağından okunan Arc UI Carousel\'inindir (MIT) (`CAROUSEL`): ortadan bir adım uzaktaki slayt boyutunun 0,9\'unda ve yarı parlaklıktadır; bu, slaytların ekrandaki yerinden, hareket ettikleri her karede yazılır, yani hiçbir şey parmağın gerisinde kalmaz. Noktalar Chánh Đại\'nin Apple Carousel\'inindir (MIT), bu satırın 48 px\'ine getirilmiş hâliyle: onları butonlarla aynı camdan bir hap tutar, geçerli olan üç nokta genişliğinde bir çubuktur ve genişliği 400 ms\'de değişir; carousel kendi kendine dönerken çubuğun içinde, slaytın süresi boyunca başından sonuna bir dolgu ilerler ve imleç carousel\'in üstündeyken bekler. Duran bir carousel çubuğu dolu gösterir.',
        ),
      },
      {
        type: 'p',
        text: t(
          'At the window\'s two ends a slide is cut off, unless you ask for more: with `fade` on `GlassCarouselSlides` the slides go out of focus and fade away there. That is a progressive blur after Skiper UI\'s, in four layers of `backdrop-filter`, each in its own band and twice as blurred as the one inside it (16 px at the very edge), under a mask that fades the window itself, so it works over any page colour. The blur is there from Tailwind\'s `sm` up: on a phone a backdrop blur over a row that moves stutters, and the ends only fade. An object in place of `true` changes them: `edge` is how wide an end is (a CSS length; `min(20cqw, 240px)` by default, a fifth of the carousel\'s width and never over 240 px) and `blur` how blurred a slide is at the very edge (px; `0` leaves only the fade).',
          'Pencerenin iki ucunda slayt kesilir; daha fazlasını istersen `GlassCarouselSlides` üstündeki `fade` ile slaytlar orada bulanıklaşır ve söner. Bu, Skiper UI\'ınkinden uyarlanan bir progressive blur: her biri kendi bandında duran ve içindekinin iki katı bulanık olan dört `backdrop-filter` katmanı (en kenarda 16 px), pencerenin kendisini söndüren bir maskenin altında; bu yüzden her sayfa renginde çalışır. Blur, Tailwind\'in `sm` genişliğinden itibaren vardır: telefonda hareket eden bir sıranın üstündeki arka plan blur\'u takılır, uçlar yalnızca söner. `true` yerine verilen bir nesne onları değiştirir: `edge` bir ucun genişliğidir (bir CSS uzunluğu; varsayılanı `min(20cqw, 240px)`, yani carousel genişliğinin beşte biri, en çok 240 px), `blur` ise bir slaytın en kenardaki bulanıklığı (px; `0` yalnızca sönmeyi bırakır).',
        ),
      },
      {
        type: 'p',
        text: t(
          'With `bend` on `GlassCarouselSlides` the ends are thick glass as well, as in the example above: what is under an edge is pushed towards the middle, more along the slides\' middle line than at their top and bottom, and its colours part, like through the rim of a lens. The law of that bend (a push and a swell that fall off exponentially from each edge) is that of HorizonX\'s Glass Edge Slider, read off its running preview; the numbers are the kit\'s own (`CAROUSEL.bend`). The slides stay DOM: each is pictured once, a small WebGL2 canvas over each end draws the pictures bent in the frame the slides move, and the bend is exactly nothing at the glass\'s inner end, where it meets the page. The blur and the fade lie over the glass, so the bent slides go out of focus and fade as the plain ones do, and take part of the bend and of the colours with them: a narrower, less blurred end (`fade={{ edge: \'3rem\', blur: 6 }}`) lets more of the glass show, and `fade={false}` leaves the glass alone. Without WebGL2, and while the browser has taken the glass\'s context away (it is made and drawn again once the browser hands it back), the ends only blur and fade. A slide is pictured again when it is resized, when its text changes, when the theme does or when a picture inside it arrives; what changes inside it otherwise (a hover state, a video) does not show under the glass.',
          '`GlassCarouselSlides` üzerindeki `bend` ile uçlar, yukarıdaki örnekte olduğu gibi, ayrıca kalın cam olur: bir kenarın altındaki şey ortaya doğru itilir, slaytların orta çizgisinde üstlerinden ve altlarından daha çok, ve bir merceğin kenarından bakılıyormuş gibi renkleri ayrışır. Bu kırılmanın kuralı (her kenardan üstel olarak azalan bir itme ve bir şişme), çalışan önizlemesinden okunan HorizonX Glass Edge Slider\'ınkidir; sayılar kitin kendisinindir (`CAROUSEL.bend`). Slaytlar DOM olarak kalır: her birinin bir kez resmi alınır, her ucun üstündeki küçük bir WebGL2 tuvali bu resimleri slaytların hareket ettiği karede kırarak çizer ve kırılma camın iç ucunda, sayfayla buluştuğu yerde tam olarak sıfırdır. Bulanıklık ve sönme camın üstünde durur; kırılan slaytlar da düz olanlar gibi bulanıklaşıp söner, kırılmanın ve renklerin bir kısmını da yanlarında götürür: daha dar ve daha az bulanık bir uç (`fade={{ edge: \'3rem\', blur: 6 }}`) camın daha çoğunu gösterir, `fade={false}` ise camı tek başına bırakır. WebGL2 yoksa ve tarayıcı camın bağlamını geri aldığı sürece (tarayıcı onu geri verince cam yeniden kurulup çizilir) uçlar yalnızca bulanıklaşıp söner. Bir slaydın resmi; boyutu, metni ya da tema değiştiğinde ve içindeki bir görsel geldiğinde yeniden alınır; içinde başka türlü değişenler (bir hover durumu, bir video) camın altında görünmez.',
        ),
      },
      {
        type: 'p',
        text: t(
          '`orientation="vertical"` stands the carousel up: a column of slides that scrolls up and down, the neighbours above and below, and the ends (`fade`, `bend`) at the top and the bottom. A column has no height of its own, so the carousel is as tall as `height` says (`32rem` unless you say; `100%` fills what you put it in), `slideSize` is a slide\'s height (`min(60cqh, 308px)`: `cqh` is a share of the carousel\'s height) and a slide is as wide as the column, so the carousel\'s own width is what you set (`max-w-*`). `GlassCarouselControls` becomes two columns at the middle of the carousel\'s height, what is in one as near the next as in the row under a horizontal carousel: play over the dots (one under the other, with a bar that fills downwards) at the slides\' start, and up over down at their end (the buttons are 32 px in a carousel under 420 px tall or under 340 px wide, where two columns of 48 px would leave the slides too little room). They arrive as the row does: one body of glass from below, the play button then budding off the pill\'s top and the up button off the down one\'s. The glass above casts its shadow on the one below. Write its children and it is one such column, on the side you write it on: before `GlassCarouselSlides` at their start, after them at their end. Up and Down move a slide. On a touch screen a vertical carousel takes the swipe that would scroll the page, so leave room beside it to scroll the page by.',
          '`orientation="vertical"` carousel\'i ayağa kaldırır: yukarı aşağı kayan bir slayt sütunu, üstte ve altta bekleyen komşular, uçlar da (`fade`, `bend`) üstte ve altta. Bir sütunun kendi yüksekliği yoktur; bu yüzden carousel `height` ne diyorsa o kadar uzundur (sen söylemezsen `32rem`; `100%` içine konduğu yeri doldurur), `slideSize` bir slaydın yüksekliğidir (`min(60cqh, 308px)`: `cqh` carousel\'in yüksekliğinin bir payıdır) ve slayt sütun kadar geniştir, yani carousel\'in genişliğini sen verirsin (`max-w-*`). `GlassCarouselControls` carousel\'in yüksekliğinin ortasında duran iki sütun olur, içindekiler yatay carousel\'in altındaki satırdaki kadar yakın: slaytların başında oynat ve altında noktalar (alt alta, çubuğu aşağı doğru dolar), sonunda yukarı ve altında aşağı (butonlar 420 px\'ten kısa ya da 340 px\'ten dar bir carousel\'de 32 px\'tir; orada 48 px\'lik iki sütun slaytlara çok az yer bırakırdı). Satırdaki gibi gelirler: aşağıdan tek bir cam gövde, sonra oynat butonu hapın tepesinden, yukarı butonu da aşağı butonunun tepesinden kopar. Üstteki camın gölgesi alttakinin üstüne düşer. Çocuklarını kendin yazarsan böyle tek bir sütun olur, yazdığın tarafta: `GlassCarouselSlides`\'tan önce yazılırsa başında, sonra yazılırsa sonunda. Yukarı ve Aşağı tuşları bir slayt ilerletir. Dokunmatik ekranda dikey bir carousel sayfayı kaydıracak hareketi kendine alır; yanında sayfayı tutacak yer bırak.',
        ),
      },
      h('Examples', 'Örnekler'),
      { type: 'demo', id: 'glass-carousel-basic', title: t('Horizontal', 'Yatay') },
      {
        type: 'p',
        text: t(
          'Without `orientation` the carousel is a row: the slides scroll sideways, the neighbours wait at the two sides, and `GlassCarouselControls` is the row under them. Left and Right move a slide.',
          '`orientation` verilmezse carousel bir sıradır: slaytlar yana kayar, komşular iki yanda bekler ve `GlassCarouselControls` altlarındaki satırdır. Sol ve Sağ tuşları bir slayt ilerletir.',
        ),
      },
      h('API reference', 'API referansı'),
      {
        type: 'props',
        rows: [
          { name: 'aria-label', type: 'string', description: t('Names the carousel for screen readers. Required unless something labels it.', 'Carousel\'i ekran okuyucular için adlandırır. Başka bir şey etiketlemiyorsa zorunlu.') },
          { name: 'orientation', type: "'horizontal' | 'vertical'", default: "'horizontal'", description: t('A row of slides, or a column that scrolls up and down with its controls on its two sides.', 'Bir slayt sırası ya da kontrolleri iki yanında duran, yukarı aşağı kayan bir sütun.') },
          { name: 'slideSize', type: 'string', default: "'min(72cqw, 308px)'", description: t('A slide\'s width, as a CSS length. `cqw` is a share of the carousel\'s width. In a vertical carousel it is a slide\'s height, `min(60cqh, 308px)` by default: `cqh` is a share of the carousel\'s height.', 'Bir slaytın genişliği, CSS uzunluğu olarak. `cqw` carousel\'in genişliğinin bir payıdır. Dikey carousel\'de slaytın yüksekliğidir, varsayılanı `min(60cqh, 308px)`: `cqh` carousel\'in yüksekliğinin bir payıdır.') },
          { name: 'height', type: 'string', default: "'32rem'", description: t('How tall a vertical carousel is, as a CSS length. `100%` fills what it is in. A horizontal one is as tall as its slides.', 'Dikey bir carousel\'in yüksekliği, CSS uzunluğu olarak. `100%` içine konduğu yeri doldurur. Yatay olan slaytları kadar uzundur.') },
          { name: 'page / defaultPage / onPageChange', type: 'number', default: '1', description: t('The current slide, from 1, as on UI SDK\'s Carousel, with the reason for each change. `onPageChangeComplete` runs once the slides have come to rest.', 'Geçerli slayt, 1\'den başlayarak; UI SDK\'nın Carousel\'indeki gibi, her değişikliğin nedeniyle. `onPageChangeComplete` slaytlar durduğunda çalışır.') },
          { name: 'interval', type: 'number', description: t('Milliseconds a slide is shown while the carousel turns by itself. Adds the play button to the controls.', 'Carousel kendi kendine dönerken bir slaytın gösterildiği süre, milisaniye. Kontrollere oynat butonunu ekler.') },
          { name: 'playing / defaultPlaying / onPlayingChange', type: 'boolean', default: 'false', description: t('Whether it turns by itself. It does not start by itself under reduced motion; the pointer over it, keyboard focus in it, a hidden tab and being out of view hold it.', 'Kendi kendine dönüp dönmediği. Hareketi azalt açıkken kendiliğinden başlamaz; üstündeki imleç, içindeki klavye odağı, gizli sekme ve görüş dışında olmak onu bekletir.') },
          { name: 'loop', type: 'boolean', default: 'false', description: t('The slides go round: next on the last one comes to the first.', 'Slaytlar döner durur: son slayttan sonra ilki gelir.') },
          { name: 'skipSnaps / dragFree / drag', type: 'boolean', description: t('As on UI SDK\'s Carousel: a fast swipe may pass slides, a drag may coast to where it stops, and whether swipes move the slides at all.', 'UI SDK\'nın Carousel\'indeki gibi: hızlı bir kaydırma slaytları atlayabilir, bir sürükleme durduğu yere kadar süzülebilir, kaydırmalar slaytları hiç oynatmayabilir.') },
          { name: 'controller', type: 'CarouselController', description: t('UI SDK\'s controller (`createCarouselController`, exported here too), to page or play it from elsewhere.', 'UI SDK\'nın controller\'ı (`createCarouselController`, buradan da dışa aktarılır): onu başka yerden çevirmek ya da oynatmak için.') },
          { name: 'GlassCarouselSlides bend', type: 'boolean | Partial<typeof CAROUSEL.bend>', default: 'false', description: t('Thick glass on the window\'s two ends, under the blur and the fade where `fade` is on: a slide that passes under it is pushed towards the middle and its colours part. An object changes some of the glass\'s numbers: `push`, `reach`, `swell`, `swellReach`, `bow`, `depth`, and `split`, which parts the colours.', 'Pencerenin iki ucunda, `fade` açıksa bulanıklığın ve sönmenin altında kalın cam: altından geçen slayt ortaya doğru itilir ve renkleri ayrışır. Bir nesne camın bazı sayılarını değiştirir: `push`, `reach`, `swell`, `swellReach`, `bow`, `depth` ve renkleri ayrıştıran `split`.') },
          { name: 'GlassCarouselSlides fade', type: 'boolean | { edge?: string; blur?: number }', default: 'false', description: t('The slides go out of focus and fade away at the window\'s two ends; without it they are cut off there. An object changes how wide an end is (`edge`, a CSS length) and how blurred a slide is at the very edge (`blur`, px; `0`: the ends only fade).', 'Slaytlar pencerenin iki ucunda bulanıklaşıp söner; verilmezse orada kesilirler. Bir nesne, bir ucun genişliğini (`edge`, bir CSS uzunluğu) ve bir slaytın en kenardaki bulanıklığını (`blur`, px; `0`: uçlar yalnızca söner) değiştirir.') },
          { name: 'GlassCarouselSlides className / contentClassName', type: 'string', description: t('Classes for the window onto the slides (`rounded-[20px]` by default) and for the row in it (`gap-4`).', 'Slaytlara açılan pencerenin (varsayılan `rounded-[20px]`) ve içindeki sıranın (`gap-4`) sınıfları.') },
          { name: 'GlassCarouselItem children', type: 'ReactNode | (state) => ReactNode', description: t('What the slide shows, or a function of its state: `index`, `active`, `inView`.', 'Slaytın gösterdiği şey ya da durumunun bir fonksiyonu: `index`, `active`, `inView`.') },
          { name: 'GlassCarouselControls children', type: 'ReactNode', description: t('The controls, when you write them yourself. Left out: play (with an `interval`), the dots, previous and next.', 'Kontroller, kendin yazarsan. Verilmezse: oynat (`interval` varsa), noktalar, önceki ve sonraki.') },
          { name: 'GlassCarouselIndicators count / label', type: 'number / (slide) => string', description: t('`count`: how many slides, for the server\'s first paint. `label`: names a slide\'s dot (default "Slide 1").', '`count`: sunucudaki ilk çizim için slayt sayısı. `label`: bir slaytın noktasını adlandırır (varsayılan "Slide 1").') },
          { name: 'GlassCarouselPrevious / Next / Play / Indicators material, tint', type: "'clear' | 'tinted', number", default: "'clear'", description: t('The glass of a button, or of the pill of dots, as on Button. `aria-label` names previous and next; `labels` names play and pause.', 'Bir butonun ya da nokta hapının camı, Button\'daki gibi. Önceki ve sonrakini `aria-label`, oynat ve duraklatı `labels` adlandırır.') },
        ],
      },
      h('Accessibility', 'Erişilebilirlik'),
      {
        type: 'list',
        items: [
          t('It is UI SDK\'s carousel: a region with `aria-roledescription="carousel"`, slides labelled "1 of 5", and the dots a tablist with one tab stop. A change of slide is announced politely, and not while it turns by itself.', 'UI SDK\'nın carousel\'idir: `aria-roledescription="carousel"` taşıyan bir bölge, "1 of 5" diye etiketlenen slaytlar ve tek sekme durağı olan bir tablist olarak noktalar. Slayt değişimi kibarca duyurulur; kendi kendine dönerken duyurulmaz.'),
          t('Left and Right move a slide (Up and Down in a vertical carousel), Home and End go to the ends; on the dots the arrows move between them.', 'Sol ve Sağ bir slayt ilerletir (dikey carousel\'de Yukarı ve Aşağı), Home ve End uçlara gider; noktaların üstünde oklar aralarında gezdirir.'),
          t('Slides out of the middle are `inert`: their links take no focus. Previous and next stay focusable at the ends (`aria-disabled`), so focus is not dropped.', 'Ortada olmayan slaytlar `inert`\'tir: bağlantıları odak almaz. Önceki ve sonraki uçlarda odaklanabilir kalır (`aria-disabled`); odak düşmez.'),
          t('Rotation never starts unasked under reduced motion, stops when keyboard focus enters or the user pages, and always has a pause button in sight.', 'Hareketi azalt açıkken dönme kendiliğinden başlamaz; klavye odağı içeri girince ya da kullanıcı slayt değiştirince durur ve her zaman görünür bir duraklatma butonu vardır.'),
          t('With reduced motion the slides jump to their place and the bar does not fill.', 'Hareketi azalt açıksa slaytlar yerlerine sıçrar ve çubuk dolmaz.'),
        ],
      },
    ],
  },
  {
    slug: 'sweep',
    group: 'components',
    title: t('Sweep', 'Sweep'),
    name: 'sweepPage',
    description: t(
      'A page that turns behind a wave of colour: when the work is done the page is drawn a little towards where the wave will leave from, the wave crosses the screen, bending and blurring the page as it passes and leaving its colour on the edges, and the next page is there behind it. You choose where it comes from and what it is coloured with.',
      'Bir renk dalgasının ardında dönen sayfa: iş bitince sayfa dalganın kalkacağı yere doğru biraz çekilir, ekrandan bir dalga geçer, geçtiği yerde sayfayı büker, bulandırır ve rengini kenarlarda bırakır; sıradaki sayfa onun ardında durur. Nereden geleceğini ve renklerini sen seçersin.',
    ),
    verb: t('Turn', 'Dön'),
    signature: t('A wave of colour crosses the screen, and the next page is there behind it.', 'Ekrandan bir renk dalgası geçer ve sıradaki sayfa onun ardında durur.'),
    hero: 'glass-sweep-basic',
    blocks: [
      {
        type: 'when',
        use: [
          t('The one step that changes everything on the screen: signing in, paying, opening the product from its landing page.', 'Ekrandaki her şeyi değiştiren tek adım: giriş yapmak, ödemek, ürünü tanıtım sayfasından açmak.'),
          t('A page that has to wait for something first (a route that loads, a request): the lean is the wait, and the wave leaves when it is over.', 'Önce bir şeyi beklemesi gereken sayfa (yüklenen bir rota, bir istek): bükülme bekleyiştir, bekleyiş bitince dalga yola çıkar.'),
          t('The end of a Slide to Confirm: the page starts leaning in while the thumb is still being pulled (`pullPage`).', 'Bir Slide to Confirm\'ün sonu: topuz daha çekilirken sayfa bükülmeye başlar (`pullPage`).'),
        ],
        avoid: [
          t('Every link and every tab: it takes the whole screen for two seconds. Ordinary navigation just navigates.', 'Her bağlantı ve her sekme: iki saniyeliğine bütün ekranı alır. Sıradan gezinme yalnızca gezinir.'),
          t('Something that changes a part of the page: a Dialog, a Popover or an Accordion opens where it is.', 'Sayfanın bir parçasını değiştiren şeyler: Dialog, Popover ya da Accordion olduğu yerde açılır.'),
          t('News nobody asked for: that is Toast. Its page leans in the same way, and stays the same page.', 'Kimsenin istemediği haber: o Toast\'tur. Onda da sayfa aynı biçimde bükülür, ama aynı sayfa olarak kalır.'),
        ],
      },
      { type: 'install', item: 'sweep' },
      {
        type: 'note',
        text: t(
          'Sweep needs no package and is not a React component: it is a function you call. The turn is a view transition (the View Transitions API), and the wave and the lean are drawn with WebGL. Where one of them is missing, or with reduced motion on, `sweepPage` plays nothing and returns `false`: turn the page yourself, as the examples do. It brings its own CSS, added to the page on the first sweep.',
          'Sweep paket istemez ve bir React bileşeni değildir: çağırdığın bir fonksiyondur. Dönüş bir görünüm geçişidir (View Transitions API); dalga ve bükülme WebGL ile çizilir. Bunlardan biri yoksa ya da hareketi azalt açıksa `sweepPage` hiçbir şey oynatmaz ve `false` döndürür: örneklerdeki gibi sayfayı kendin çevir. Kendi CSS\'ini getirir; ilk dönüşte sayfaya eklenir.',
        ),
      },
      h('Usage', 'Kullanım'),
      {
        type: 'code',
        title: 'open.tsx',
        code: `import { GlassButton } from '@/components/liquid-glass'
import { sweepFrom, sweepPage } from '@/components/liquid-glass/glass-sweep'

function open(button: Element) {
  const work = router.preloadRoute({ to: '/app' })      // what the page waits on
  const change = () => router.navigate({ to: '/app' })  // what turns it
  // false: nothing plays here (reduced motion, no WebGL, no view transitions).
  if (!sweepPage({ ...sweepFrom(button), work, change })) work.then(change)
}

<GlassButton onClick={(event) => open(event.currentTarget)}>Open the app</GlassButton>`,
      },
      {
        type: 'p',
        text: t(
          '`sweepFrom(control)` gives the sweep what it needs from the control that was pressed: the point the wave will come from (the place on that side of the screen in line with the control, or the control itself for a ring), and the control itself, which is left as it is, live. `work` is a promise the page waits on, as it is: nothing moves until it settles. Then `change` runs, inside a view transition: whatever it does (a navigation, a state update flushed with `flushSync`), the new page has to be there when it returns or resolves. The wave gathers for a moment, drawing the page a little towards where it leaves from, and crosses, with the old page still ahead of it and the new one behind. The new page takes presses as soon as the wave\'s front has left the screen, and a press, a scroll or a key ends the turn at once. One sweep plays at a time, and what was pressed takes no second press until the turn is over (it is `inert` for that long). A `work` that fails lets the page go without turning it.',
          '`sweepFrom(control)`, dönüşe basılan kontrolden gerekenleri verir: dalganın geleceği yer (ekranın o kenarında kontrolle aynı hizadaki yer; halkada kontrolün kendisi) ve kontrolün kendisi; kontrol olduğu gibi, canlı bırakılır. `work`, sayfanın beklediği bir promise\'tir; sayfa onu olduğu gibi bekler: sonuçlanana kadar hiçbir şey kıpırdamaz. Sonra `change` çalışır, bir görünüm geçişinin içinde: ne yaparsa yapsın (bir gezinme, `flushSync` ile hemen işlenen bir durum güncellemesi), döndüğünde ya da sonuçlandığında yeni sayfa orada olmalıdır. Dalga bir an toplanır, sayfayı kalkacağı yere doğru biraz çeker ve geçer; eski sayfa hâlâ önünde, yenisi ardındadır. Dalganın ön kenarı ekrandan çıkar çıkmaz yeni sayfa basışları alır; bir basış, bir kaydırma ya da bir tuş dönüşü hemen bitirir. Aynı anda tek bir dönüş oynar ve basılan şey, dönüş bitene kadar ikinci bir basış almaz (o süre boyunca `inert` olur). Başarısız olan bir `work`, sayfayı çevirmeden bırakır.',
        ),
      },
      h('Where it comes from, and its colours', 'Geldiği yer ve renkleri'),
      {
        type: 'p',
        text: t(
          '`from` is where the wave comes from: `top` (the default), `bottom`, `left` or `right` send a front across the screen from that side; `center` opens a ring from under the control instead: the wave goes around the control, never over it, and the control stays in front until the ring has left it behind. Before it leaves, the wave draws the page a little towards that same place. `colors` is four colours of your own, as hex; `null` is the kit\'s own palette (cyan, blue, indigo, purple). The wave runs through the four, read from its back to its front: deep, vivid, light, pale. The pale one rides ahead of the front, and the deep one trails it. Give them to one call, or set them once for the whole app on `SWEEP`, the object every sweep reads its defaults from. Choose below and play it: a set fills the four colours, and each of the four can be changed. What you see is what the call under the button gives you.',
          '`from`, dalganın geldiği yerdir: `top` (varsayılan), `bottom`, `left` ya da `right` o kenardan ekranı geçen bir cephe gönderir; `center` ise kontrolün altından açılan bir halkadır: dalga kontrolün üstünden değil çevresinden geçer ve halka onu geride bırakana kadar kontrol önde kalır. Dalga kalkmadan önce sayfayı biraz o yere doğru çeker. `colors`, kendi dört rengindir (hex); `null` kitin kendi paletidir (camgöbeği, mavi, çivit, mor). Dalga dört rengin içinden geçer; renkler arkasından önüne doğru okunur: koyu, canlı, açık, soluk. Soluk olan cephenin önünde gider, koyu olan ardından gelir. Bunları tek bir çağrıya ver ya da her dönüşün varsayılanlarını okuduğu `SWEEP` nesnesinde bütün uygulama için bir kez ayarla. Aşağıda seç ve oynat: bir takım dört rengi doldurur, dördünün her biri de değiştirilebilir. Gördüğün, butonun altındaki çağrının verdiğidir.',
        ),
      },
      { type: 'demo', id: 'glass-sweep-options', title: t('Choose a side and four colours, then play it', 'Bir kenar ve dört renk seç, sonra oynat') },
      {
        type: 'code',
        title: 'sweep.ts',
        code: `import { SWEEP, sweepFrom, sweepPage } from '@/components/liquid-glass/glass-sweep'

// From the back of the wake to its front: deep, vivid, light, pale.
const GREEN = ['#0d4d1e', '#3fae2a', '#86d44a', '#e4f5dc']

// For one call:
sweepPage({ ...sweepFrom(button, 'left'), colors: GREEN, work, change })

// Or once, for every sweep in the app:
SWEEP.from = 'left'
SWEEP.colors = GREEN`,
      },
      h('After a slide', 'Bir kaydırmanın ardından'),
      {
        type: 'p',
        text: t(
          'A Slide to Confirm is pulled before it is confirmed, and the page can lean in with the pull: `pullPage(slider)` draws the page in a little as the thumb goes, and takes it back with the thumb when it is let go early. The `sweepPage` that the slide\'s `onConfirm` calls carries on from where the slide left the page. Give it the slide itself, the element with `data-glass-value`. A box around the slide marked `data-sweep-keep` is what the page leans in around, instead of the track alone: a held thumb\'s shadow falls outside the track, and the picture of the page would cut it off there. The picture fades out over the box\'s padding, from its edge inwards (over the narrowest of the four), so what the glass casts into that room, the light of a thumb that ended in success too, fades with it and is never cut on a line. Something above the control that moves by itself (a marquee) is marked `data-sweep-above`, and the lean stops short of it.',
          'Bir Slide to Confirm onaylanmadan önce çekilir ve sayfa bu çekişle birlikte bükülebilir: `pullPage(slider)`, topuz ilerledikçe sayfayı biraz içe çeker, topuz erken bırakılırsa onunla birlikte geri verir. Kaydırmanın `onConfirm`\'ünde çağrılan `sweepPage`, sayfayı kaydırmanın bıraktığı yerden devralır. Ona kaydırmanın kendisini ver: `data-glass-value` taşıyan elemanı. Kaydırmanın çevresinde `data-sweep-keep` ile işaretli bir kutu varsa sayfa yalnızca rayın değil o kutunun etrafında bükülür: tutulan topuzun gölgesi rayın dışına düşer ve sayfanın resmi onu orada keserdi. Resim, kutunun iç boşluğu boyunca (dördünün en darı kadar) kenardan içeri doğru söner; böylece camın o boşluğa düşürdüğü şey, başarıyla biten topuzun ışığı da, onunla birlikte söner ve hiçbir zaman bir çizgide kesilmez. Kontrolün üstünde kendi kendine hareket eden bir şey (kayan bir yazı) `data-sweep-above` ile işaretlenir; bükülme ona varmadan durur.',
        ),
      },
      {
        type: 'code',
        title: 'hero.tsx',
        code: `import { useEffect, useRef } from 'react'

import { GlassSlideToConfirm } from '@/components/liquid-glass'
import { pullPage, sweepFrom, sweepPage } from '@/components/liquid-glass/glass-sweep'

const slide = useRef<HTMLDivElement>(null)
const slider = () => slide.current?.querySelector('[data-glass-value]')

// The page leans in as the thumb is pulled. What it returns stops it.
useEffect(() => {
  const control = slider()
  if (control) return pullPage(control)
}, [])

const open = () => {
  const work = router.preloadRoute({ to: '/app' })
  const change = () => router.navigate({ to: '/app' })
  const control = slider()
  if (!control || !sweepPage({ ...sweepFrom(control), work, change })) work.then(change)
  return work  // the slide shows its spinner until then
}

// Room for the thumb's shadow: the page leans in around this box.
<div ref={slide} data-sweep-keep="" className="rounded-[80px] px-8 pt-3 pb-16">
  <GlassSlideToConfirm onConfirm={open}>Slide to open</GlassSlideToConfirm>
</div>`,
      },
      h('The numbers', 'Sayılar'),
      {
        type: 'p',
        text: t(
          'What crosses the screen is a wave (`SWEEP.look`, `\'wave\'`): it bends and blurs the page along its front, throws particles ahead and leaves its colour on the edges of the screen, and the new page is the page itself right behind it. It is Jakub Antalik\'s Distortion Waves (libraries.dev/waves, MIT), its two files taken whole into the kit (`glass-wave-model.ts`, `glass-wave-renderer.ts`); its own numbers go in `SWEEP.wave`, over the defaults of its type, and `SWEEP.letGo` is how long the page takes to let go as it leaves. On a light page it takes the package\'s look for a light surface (fainter colour, a lighter blur, a near-black line and particles), decided by the page\'s own colour as the wave leaves. A wave from an edge of the screen gathers on that edge first (the page drawn towards it, light and particles running in) and the page is not leaned in before it; a ring from under a control keeps the lean and the blow and leaves at once. Where there is no WebGL2 the band that came before it plays in its place. Everything else about the turn is a number on `SWEEP`, read as each sweep begins: how long the page leans in (`gather`), how far in it waits and how far the blow takes it (`hold`, `strike`), the ripple that leaves the control (`ripple`, `rippleRun`), how long the page takes to let go and the band to cross (`release`, `run`), how narrow and how curved the band is (`tight`, `curve`), its brightness on a light page and on a dark one (`brightness`, `dim`), the wake a band with colours of its own leaves, the line at its front and the specks of light in it (`wake`, `line`, `dots`; with `wake` at 0 that band is a crest like the palette\'s, its four colours run into one another), and how far a slide draws the page in (`drag`). Each is described in `glass-sweep.ts`. They are tuned together: change one at a time, and leave them alone if the turn already looks right. The motion is ported from glimm (glimm.dev, MIT); what was taken and what is different is written at the top of the file.',
          'Ekrandan geçen şey bir dalgadır (`SWEEP.look`, `\'wave\'`): cephesi boyunca sayfayı büker ve bulandırır, önüne parçacıklar saçar, rengini ekranın kenarlarında bırakır; hemen ardındaki yeni sayfa sayfanın kendisidir. Bu, Jakub Antalik\'in Distortion Waves\'idir (libraries.dev/waves, MIT); iki dosyası olduğu gibi kite alındı (`glass-wave-model.ts`, `glass-wave-renderer.ts`). Kendi sayıları, türünün varsayılanlarının üstüne `SWEEP.wave` içine yazılır; `SWEEP.letGo` de dalga çıkarken sayfanın ne kadar sürede bırakıldığıdır. Açık sayfada paketin açık zemin görünümünü alır (daha soluk renk, daha hafif bulanıklık, siyaha yakın çizgi ve parçacıklar); karar, dalga kalkarken sayfanın kendi rengine göre verilir. Ekranın bir kenarından gelen dalga önce o kenarda toplanır (sayfa oraya çekilir, ışık ve parçacıklar oraya koşar) ve ondan önce sayfa içe bükülmez; bir kontrolün altından çıkan halka bükülmeyi ve vuruşu korur, hemen kalkar. WebGL2 yoksa onun yerine ondan önceki bant oynar. Dönüşün geri kalan her şeyi `SWEEP` üzerindeki bir sayıdır ve her dönüş başlarken okunur: sayfanın ne kadar sürede büküldüğü (`gather`), beklerken ne kadar içeride durduğu ve vuruşun onu nereye götürdüğü (`hold`, `strike`), kontrolden çıkan dalga (`ripple`, `rippleRun`), sayfanın bırakılma ve bandın geçiş süresi (`release`, `run`), bandın darlığı ve kavisi (`tight`, `curve`), açık ve koyu sayfadaki parlaklığı (`brightness`, `dim`), kendi renkleriyle gelen bir bandın bıraktığı iz, önündeki çizgi ve içindeki ışık noktaları (`wake`, `line`, `dots`; `wake` 0 iken o bant da paletinki gibi bir tepedir, dört rengi birbirine karışır) ve bir kaydırmanın sayfayı ne kadar içe çektiği (`drag`). Her biri `glass-sweep.ts` içinde anlatılır. Birlikte ayarlanmışlardır: birer birer değiştir, dönüş zaten doğru görünüyorsa dokunma. Hareket glimm\'den (glimm.dev, MIT) taşındı; neyin alındığı ve neyin farklı olduğu dosyanın başında yazar.',
        ),
      },
      h('A turn of its own', 'Kendi sayılarıyla bir dönüş'),
      {
        type: 'p',
        text: t(
          'One turn in an app can differ from the rest without touching `SWEEP`: `tune` takes any of its numbers for that call alone. This site\'s theme switch is such a turn. It is glimm\'s "Toggle the theme" (glimm.dev/demos/theme, MIT), with that demo\'s numbers: the page leans in all the way in 620 ms with nothing to wait on, the theme changes, and a narrower band takes 2.7 s to come down, with the new theme behind it. A `hold` that is no less than `strike` leaves nothing for a blow: the page then softens and the band comes up to strength with the lean itself. Two numbers exist for a turn like this one, and are off by default. `soft` lets the old page run into the new one under the band (in half-widths of the band, either side of its crest; 0 cuts the old page along the crest), which a turn between a light page and a dark one needs: a cut shows as a line there. `dusk` darkens the rest of the page a little while it leans in. `palette` is the cosine palette the band reads when `colors` is `null`.',
          'Bir uygulamadaki tek bir dönüş, `SWEEP`\'e dokunmadan ötekilerden farklı olabilir: `tune`, o sayılardan dilediğini yalnızca o çağrı için alır. Bu sitenin tema düğmesi böyle bir dönüştür. glimm\'in "Toggle the theme" demosudur (glimm.dev/demos/theme, MIT), o demonun sayılarıyla: sayfa beklenecek bir iş olmadan 620 ms\'de sonuna kadar içe bükülür, tema değişir ve daha dar bir bant 2,7 saniyede aşağı iner; ardında yeni tema durur. `strike`\'tan küçük olmayan bir `hold`, vuruşa yer bırakmaz: o zaman sayfa bükülürken yumuşar ve bant da gücüne bükülmeyle birlikte ulaşır. Böyle bir dönüş için iki sayı daha var; ikisi de varsayılan olarak kapalıdır. `soft`, eski sayfanın bandın altında yenisine karışmasını sağlar (bandın yarı genişliği cinsinden, tepesinin iki yanında; 0 eski sayfayı tepe boyunca keser); açık bir sayfayla koyu bir sayfa arasındaki dönüş buna ihtiyaç duyar, çünkü orada kesik bir çizgi olarak görünür. `dusk`, sayfa bükülürken geri kalanını biraz karartır. `palette`, `colors` `null` iken bandın okuduğu kosinüs paletidir.',
        ),
      },
      {
        type: 'code',
        title: 'theme.ts',
        code: `import { sweepFrom, sweepPage } from '@/components/liquid-glass/glass-sweep'

// glimm's theme demo: a quick lean with no blow, a narrow band, a soft edge.
const TURN = { gather: 620, hold: 1, strike: 1, snap: 440, release: 220, run: 2700, tight: 28, curve: 0.12, alpha: 1.1, brightness: 1.15, dim: 1.15, swell: 0.15, tones: 0, soft: 1.2, dusk: 0.09 }

function turnTheme(next: 'light' | 'dark', button: Element) {
  const change = () => document.documentElement.setAttribute('data-theme', next)
  if (!sweepPage({ ...sweepFrom(button, 'top'), tune: TURN, work: Promise.resolve(), change })) change()
}`,
      },
      h('API reference', 'API referansı'),
      {
        type: 'props',
        rows: [
          { name: 'sweepPage(options)', type: '(options) => boolean', description: t('Turns the page behind a wave. Returns `false` when nothing plays (reduced motion, no WebGL, no view transitions, a hidden page, or a sweep already on the screen): `change` is not called then.', 'Sayfayı bir dalganın ardında çevirir. Hiçbir şey oynamadığında `false` döndürür (hareketi azalt, WebGL yok, görünüm geçişi yok, gizli sayfa ya da ekranda zaten bir dönüş var): o zaman `change` çağrılmaz.') },
          { name: 'work', type: 'Promise<unknown>', description: t('What the page waits on. The page stays as it is for as long as this takes, and the wave gathers and leaves when it settles. If it rejects, the page is let go and nothing turns.', 'Sayfanın beklediği şey. Bu sürdükçe sayfa olduğu gibi durur, sonuçlanınca dalga toplanıp yola çıkar. Reddedilirse sayfa bırakılır ve hiçbir şey dönmez.') },
          { name: 'change', type: '() => unknown', description: t('Turns the page. It runs inside the view transition, so what it returns is waited for, 200 ms at most: a page that takes longer is not held under a still picture, and the wave runs over it once it is there.', 'Sayfayı çevirir. Görünüm geçişinin içinde çalışır; döndürdüğü şey en çok 200 ms beklenir: daha uzun süren bir sayfa donmuş bir resmin altında bekletilmez, dalga o geldiğinde üzerinden geçer.') },
          { name: 'from', type: "'top' | 'bottom' | 'left' | 'right' | 'center'", default: 'SWEEP.from (top)', description: t('Where the wave comes from: a side of the screen, or `center`, a ring that opens from `at`, from under the control.', 'Dalganın geldiği yer: ekranın bir kenarı ya da `center`, yani `at` noktasından, kontrolün altından açılan bir halka.') },
          { name: 'colors', type: 'string[] | null', default: 'SWEEP.colors (null)', description: t('Four colours of your own (hex), read from the back of the wave to its front: deep, vivid, light, pale. `null` is the kit\'s palette.', 'Kendi dört rengin (hex); dalganın arkasından önüne doğru okunur: koyu, canlı, açık, soluk. `null` kitin paletidir.') },
          { name: 'at', type: '{ x: number; y: number }', description: t('The point of the viewport the page leans in towards, in CSS px. `sweepFrom` gives where the wave comes from: the place on that side of the screen in line with the control, or the control\'s middle for `center`.', 'Sayfanın bükülerek yöneldiği nokta, görünüm alanında, CSS px. `sweepFrom` dalganın geldiği yeri verir: ekranın o kenarında kontrolle aynı hizadaki yer, `center` için kontrolün ortası.') },
          { name: 'keep', type: 'Element', description: t('The element that was pressed: it is left as it is, live, while the page leans in around it, and takes no press until the turn is over. `sweepFrom` gives the control, or the box around it marked `data-sweep-keep`.', 'Basılan eleman: sayfa etrafında bükülürken olduğu gibi, canlı bırakılır ve dönüş bitene kadar basış almaz. `sweepFrom` kontrolü ya da çevresindeki `data-sweep-keep` ile işaretli kutuyu verir.') },
          { name: 'under', type: 'Element | null', default: 'keep', description: t('What a ring (`center`) comes out from under: the wave goes around it, and it stays in front until the ring has left it behind. `sweepFrom` gives the control itself. `null`: nothing is kept clear, and the ring crosses what was pressed too (for clear glass, which would otherwise be a hole in the wave).', 'Bir halkanın (`center`) altından çıktığı şey: dalga onun çevresinden geçer ve halka onu geride bırakana kadar önde kalır. `sweepFrom` kontrolün kendisini verir. `null`: hiçbir şey açıkta bırakılmaz, halka basılan şeyin üstünden de geçer (berrak cam için; yoksa dalgada bir boşluk olarak kalırdı).') },
          { name: 'span', type: 'number', description: t('How far the lean reaches, in CSS px. Default: the shorter side of the screen. `sweepFrom` stops it short of anything above the control marked `data-sweep-above`.', 'Bükülmenin ne kadar uzağa vardığı, CSS px. Varsayılan: ekranın kısa kenarı. `sweepFrom` onu, kontrolün üstünde `data-sweep-above` ile işaretli şeylere varmadan durdurur.') },
          { name: 'above', type: 'number', description: t('A line of the viewport the lean does not reach above, in CSS px from its top: what runs by itself up there (a marquee) is left alone. `sweepFrom` gives the bottom of anything above the control marked `data-sweep-above`.', 'Bükülmenin üstüne çıkmadığı çizgi, görünüm alanının tepesinden CSS px: orada kendi kendine hareket eden şey (kayan bir yazı) olduğu gibi bırakılır. `sweepFrom`, kontrolün üstünde `data-sweep-above` ile işaretli şeylerin alt kenarını verir.') },
          { name: 'tune', type: 'Partial<typeof SWEEP>', description: t('Numbers of `SWEEP` for this turn alone (see "A turn of its own"). `from` and `colors` win over it.', '`SWEEP` sayılarından yalnızca bu dönüş için geçerli olanlar ("Kendi sayılarıyla bir dönüş" bölümüne bak). `from` ve `colors` ondan önce gelir.') },
          { name: 'sweepFrom(control, from?)', type: '(Element, from?) => { at, keep, under, span, above, from }', description: t('What a sweep from a control is given, ready to spread into `sweepPage`. The point is where the wave comes from: on a side, the place of that side in line with the control; with `center`, the control\'s middle, or for a slide the far end of its track, where the slide ended.', 'Bir kontrolden başlayan dönüşe verilecekler, `sweepPage`\'e yayılmaya hazır. Nokta dalganın geldiği yerdir: bir kenarda, o kenarın kontrolle aynı hizadaki yeri; `center` ile kontrolün ortası, bir kaydırmada ise rayın uzak ucu, yani kaydırmanın bittiği yer.') },
          { name: 'pullPage(slider, from?)', type: '(Element, from?) => () => void', description: t('The page leans in as a slide is pulled, before its sweep; `slider` is the element with `data-glass-value`. Returns what stops it.', 'Sayfa, dönüşten önce, kaydırma çekilirken bükülür; `slider`, `data-glass-value` taşıyan elemandır. Bunu durduran fonksiyonu döndürür.') },
          { name: 'warmSweep(control?, from?)', type: '(Element?, from?) => () => void', description: t('Makes what the first sweep needs ahead of it, while the page is idle: the lean\'s picture of the page and the shaders of the lean and of the wave. Made as they are first needed, they are made in the middle of the gesture, and the first turn drops frames a repeat does not. `pullPage` calls it by itself, `SWEEP.warm` ms after it is called (0: never); call it yourself for a sweep that starts from a button. Returns what stops it.', 'İlk dönüşün ihtiyaç duyduklarını, sayfa boştayken önceden hazırlar: bükülmenin sayfa resmini, bükülmenin ve dalganın shader\'larını. İlk gerektikleri anda hazırlanırlarsa hareketin ortasında hazırlanırlar ve ilk dönüş, tekrarın kaçırmadığı kareleri kaçırır. `pullPage` onu kendisi çağırır, çağrılmasından `SWEEP.warm` ms sonra (0: hiç); bir düğmeden başlayan dönüş için kendin çağır. Bunu durduran fonksiyonu döndürür.') },
          { name: 'SWEEP', type: 'object', description: t('The defaults every sweep reads as it begins: `from`, `colors`, and the numbers of the turn (see above).', 'Her dönüşün başlarken okuduğu varsayılanlar: `from`, `colors` ve dönüşün sayıları (yukarıya bak).') },
        ],
      },
    ],
  },
]

/** The pages the site has: every page but the ones held back. */
export const PAGES = EVERY_PAGE.filter((p) => !HELD.has(p.slug))

/** The components held back: a name in the docs menu with "Soon" beside it, and no page. */
export const SOON = EVERY_PAGE.filter((p) => HELD.has(p.slug) && !PARKED.has(p.slug))

export const pageBySlug = (slug: string) => PAGES.find((p) => p.slug === slug)

/** The components, numbered in reading order (01, 02, …). */
export const CATALOG = PAGES.filter((p) => p.group === 'components')

// ── Releases ────────────────────────────────────────────────────────────────
// Newest first. One list feeds the sidebar card, the New pills, each component's latest
// change, /changelog and changelog.md, so they never disagree. Versions have two levels:
// x.y is a version (announced when it adds a component), x.y.z its patch releases.

export type ChangeKind = 'new' | 'improved' | 'fixed' | 'removed'

export type Change = {
  kind: ChangeKind
  /** The docs page (slug) the change is about, when it is about one. */
  page?: string
  /** Other component pages it changes too: each gets the Updated pill while its line is current. */
  also?: string[]
  text: L
}

export type Release = {
  version: string
  /** ISO date. */
  date: string
  title: L
  /** The title it goes by while a component it added is held back (`HELD`). */
  heldTitle?: L
  changes: Change[]
}

export const CHANGE_KINDS: ChangeKind[] = ['new', 'improved', 'fixed', 'removed']

const EVERY_RELEASE: Release[] = [
  {
    version: '4.0.3',
    date: '2026-12-24',
    title: t('The default glass is frosted to its edge.', 'Varsayılan cam artık kenarına kadar buzlu.'),
    changes: [
      {
        kind: 'improved',
        text: t(
          '`hybrid`, the default glass, now blurs what is behind it exactly as `frosted` does, to the very edge. The sharp band along its rim, which bent the page, is gone from every control, and from a `hybrid` Card on a light page. Its light still follows the pointer, and a `hybrid` Card on a dark page looks as it did.',
          'Varsayılan cam `hybrid` artık arkasını tam `frosted` gibi, kenarına kadar bulanıklaştırıyor. Kenarı boyunca uzanan, sayfayı büken keskin bant bütün denetimlerden ve açık sayfadaki `hybrid` Card\'dan kalktı. Işığı yine imleci izliyor; koyu sayfadaki `hybrid` Card olduğu gibi.',
        ),
      },
    ],
  },
  {
    version: '4.0.2',
    date: '2026-12-24',
    title: t('Tab Bar\'s lens is frosted, and you can choose it.', 'Tab Bar\'ın merceği artık buzlu camdan ve seçilebiliyor.'),
    changes: [
      {
        kind: 'improved',
        page: 'tab-bar',
        text: t(
          'On the default `hybrid` glass, the lens of Tab Bar is now the one of `frosted`: lit from above to go with the bar, with a fine line and a soft shadow round it. The new `lens` prop chooses: `lens="liquid"` keeps the clear lens with the bright rim it had.',
          'Varsayılan `hybrid` camda Tab Bar\'ın merceği artık `frosted` camınki: çubukla uyumlu biçimde yukarıdan ışık alır, çevresinde ince bir çizgi ve yumuşak bir gölge vardır. Yeni `lens` prop\'u seçtirir: `lens="liquid"` eski parlak kenarlı berrak merceği korur.',
        ),
      },
      {
        kind: 'improved',
        page: 'tab-bar',
        text: t(
          'A press lights the bar of Tab Bar as it lights a button, only more softly: the light comes up where the press lands, stays while it is held and fades as it spreads.',
          'Basınca Tab Bar\'ın çubuğu bir buton gibi, ama daha hafif ışıklanır: ışık basılan yerde belirir, basılı tutuldukça kalır ve yayılarak söner.',
        ),
      },
    ],
  },
  {
    version: '4.0.1',
    date: '2026-12-23',
    title: t('Toasts wear Card\'s frame.', 'Bildirimler Card\'ın çerçevesini taşıyor.'),
    changes: [
      {
        kind: 'improved',
        page: 'toast',
        text: t(
          'A toast has the frame of a Card, as Dialog and the opened menus do: light along its rim, a thin dark line outside it and corners that ease into the edges, in place of the flat line it had. Its tint and frost are as they were. An `optics.borderColor`, `borderWidth` or `borderAlpha` of yours still draws its line.',
          'Bildirimler, Dialog ve açılan menüler gibi Card\'ın çerçevesini taşıyor: eski düz çizginin yerinde kenar boyunca ışık, dışında ince koyu bir çizgi ve kenarlara yumuşakça bağlanan köşeler var. Tonu ve buzu olduğu gibi. Kendi verdiğin `optics.borderColor`, `borderWidth` ya da `borderAlpha` çizgisini yine çizer.',
        ),
      },
    ],
  },
  {
    version: '4.0.0',
    date: '2026-12-23',
    title: t('Version 4: a new glass on every control, two for Card, and Tab Bar.', 'Sürüm 4: her denetimde yeni bir cam, Card için iki cam ve Tab Bar.'),
    changes: [
      {
        kind: 'new',
        page: 'tab-bar',
        text: t(
          'Tab Bar holds the main sections of an app, each an icon over a short word. Press a tab and the selection lifts into a lens that magnifies it in the selected colour; drag past either end and the whole bar stretches after the pointer, then springs back. The motion is ported from the open-source `unzoid/liquid-glass` (MIT) onto the kit\'s own engine. Keyboard, focus and panels come from UI SDK.',
          'Tab Bar, bir uygulamanın ana bölümlerini taşır; her biri kısa bir sözcüğün üstünde bir ikon. Bir sekmeye basınca seçim, onu seçili renkte büyüten bir merceğe dönüşerek kalkar; iki uçtan birinin ötesine sürükleyince bütün çubuk işaretçinin peşinden esner, sonra geri yaylanır. Hareket, açık kaynak `unzoid/liquid-glass` projesinden (MIT) kitin kendi motoruna taşındı. Klavye, odak ve paneller UI SDK\'dan gelir.',
        ),
      },
      {
        kind: 'improved',
        page: 'card',
        text: t(
          'Card has two new glasses and a playground on its page to try them. It is `frosted` by default now; `surface="clear"` shows the page sharp and bends it at the rim. `tintAmount` sets how milky it is, `tintColor` colours it, and both glasses adapt to what is behind them so your text stays readable. The look changes once you copy it again: `surface="liquid"` keeps the card you have. Ported from `unzoid/liquid-glass` (MIT).',
          'Card\'ın iki yeni camı, sayfasında da onları deneyebileceğin bir alan var. Artık varsayılanı `frosted`; `surface="clear"` sayfayı keskin gösterip kenarında büker. `tintAmount` ne kadar sütlü olduğunu belirler, `tintColor` renklendirir; iki cam da arkasındakine uyar, yazın okunur kalır. Görünüm yeniden kopyaladığında değişir: `surface="liquid"` eski kartı korur. `unzoid/liquid-glass` projesinden (MIT) taşındı.',
        ),
      },
      {
        kind: 'improved',
        page: 'slide-to-confirm',
        text: t(
          'The thumb of Slide to Confirm rests as clear glass instead of white. Held, it is the lens it was; it still turns white while the action runs and takes the fill\'s colour once it is done. Under `<GlassSurfaceProvider surface="liquid">` it stays white.',
          'Slide to Confirm\'ün topuzu artık beyaz değil, berrak cam olarak duruyor. Tutulunca eskisi gibi bir mercek; eylem çalışırken yine beyaza döner, bitince dolgunun rengini alır. `<GlassSurfaceProvider surface="liquid">` altında beyaz kalır.',
        ),
      },
      {
        kind: 'improved',
        page: 'button-group',
        text: t(
          'Button Group is clear glass by default: it bends the page behind it instead of being white. A `bg-*` class still colours it, and `material="tinted"` brings the white one back.',
          'Button Group artık varsayılan olarak berrak cam: beyaz olmak yerine arkasındaki sayfayı büküyor. `bg-*` sınıfı onu yine boyar, `material="tinted"` beyaz olanı geri getirir.',
        ),
      },
      {
        kind: 'improved',
        text: t(
          'What opens over the page wears Card\'s frame: Dialog and its `alert`, and the surfaces of Select, Dropdown Menu, Popover and Menu. Light runs along the rim, a thin dark line lies outside it and the corners ease into the edges, in place of the flat line they had. Their tint and frost are as they were.',
          'Sayfanın üstüne açılanlar Card\'ın çerçevesini taşıyor: Dialog ve `alert` hâli ile Select, Dropdown Menu, Popover ve Menu\'nün açılan yüzeyleri. Eski düz çizginin yerinde artık kenar boyunca ışık, dışında ince koyu bir çizgi ve kenarlara yumuşakça bağlanan köşeler var. Tonları ve buzları olduğu gibi.',
        ),
      },
      {
        kind: 'improved',
        text: t(
          'The controls look different: a new glass, `hybrid`, is the default. It is frosted in the middle so labels read, clear at the rim where it bends the page, and lit from the side the pointer is on. Button, Action Button, clear Button Group, Tabs, Tab Bar, Search, Input and the buttons of Select, Dropdown Menu, Popover and Menu wear it once you copy them again. To keep the glass you have, wrap the app in `<GlassSurfaceProvider surface="liquid">`; anything with a `tint`, `blur` or `optics` of your own keeps it already. A third glass, `frosted`, is milky to its edge.',
          'Denetimlerin görünümü değişiyor: yeni cam `hybrid` artık varsayılan. Ortası buzlu, bu yüzden etiketler okunuyor; kenarı berrak ve sayfayı büküyor; ışığı imlecin olduğu yandan geliyor. Button, Action Button, clear Button Group, Tabs, Tab Bar, Search, Input ile Select, Dropdown Menu, Popover ve Menu\'nün butonları, yeniden kopyaladığında bu camı giyer. Eski camı korumak için uygulamayı `<GlassSurfaceProvider surface="liquid">` ile sar; kendi `tint`, `blur` ya da `optics` değerini verdiğin bileşen zaten eski camında kalır. Üçüncü cam `frosted` kenarına kadar sütlü.',
        ),
      },
      {
        kind: 'improved',
        text: t(
          '`liquid` glass reads over text: where the page has text behind a Button, an Action Button, a clear Button Group, Tabs or a Tab Bar, the glass covers and blurs it as Card does, and clears again when the text is gone. On any other backdrop it looks as it did, and a `tint` of your own is kept.',
          '`liquid` cam yazının üstünde okunuyor: bir Button, Action Button, clear Button Group, Tabs ya da Tab Bar\'ın arkasında sayfanın yazısı varsa cam onu Card gibi örtüp bulanıklaştırıyor, yazı gidince yine berraklaşıyor. Başka her zeminde göründüğü gibi kalıyor; kendi verdiğin `tint` de korunuyor.',
        ),
      },
    ],
  },
  {
    version: '3.4.36',
    date: '2026-12-23',
    title: t('The first pull of a slide takes no picture of the page.', 'Kaydırmanın ilk çekişi sayfanın resmini almıyor.'),
    changes: [
      {
        kind: 'improved',
        page: 'sweep',
        also: ['slide-to-confirm'],
        text: t(
          'The lean begins with the picture of the page `warmSweep` made ahead of it, when nothing on the page has changed since; after any change (the theme, a scroll, a text, a font, a focus) it takes its own, as before. That is one picture less just as the thumb begins to move. The sweep also keeps its canvases and textures from one turn to the next where the size is the same, and lets go of the ones made for sizes the window no longer has. Every frame looks as it did. From the work of Yusang-park and ConfusedDays.',
          'Sayfada o zamandan beri hiçbir şey değişmediyse bükülme, `warmSweep`\'in önceden aldığı sayfa resmiyle başlıyor; bir değişiklikten sonra (tema, kaydırma, yazı, yazı tipi, odak) eskisi gibi kendi resmini alıyor. Tam topuz hareket etmeye başlarken bir resim eksiliyor. Dönüş, boyut aynıysa tuvallerini ve dokularını bir sonrakine saklıyor, pencerenin artık olmadığı boyutlar için yapılanları da bırakıyor. Her kare eskisi gibi görünüyor. Yusang-park ve ConfusedDays\'in çalışmasından.',
        ),
      },
    ],
  },
  {
    version: '3.4.35',
    date: '2026-12-23',
    title: t('Switch, Checkbox and Slider show without WebGL2.', 'Switch, Checkbox ve Slider WebGL2 olmadan da görünüyor.'),
    changes: [
      {
        kind: 'fixed',
        text: t(
          'Where the browser has no WebGL2, Switch, Checkbox and Slider left only their labels on the page. They now show a plain CSS track, knob or box in the same sizes and colours. The same look steps in while a lost graphics context has not come back within a second.',
          'Tarayıcıda WebGL2 yoksa Switch, Checkbox ve Slider sayfada yalnızca etiketlerini bırakıyordu. Artık aynı boyut ve renklerde sade CSS bir ray, topuz ya da kutu gösteriyorlar. Kaybolan grafik bağlamı bir saniye içinde geri gelmezse de aynı görünüm devreye giriyor.',
        ),
      },
    ],
  },
  {
    version: '3.4.34',
    date: '2026-12-23',
    title: t('No blue outline around Slide to Confirm under a finger.', 'Slide to Confirm parmakla kaydırılırken mavi çerçeve çıkmıyor.'),
    changes: [
      {
        kind: 'fixed',
        page: 'slide-to-confirm',
        text: t(
          'Dragging the slide on a phone drew the blue focus outline around it. The outline is for the keyboard again: it shows when Tab or a key brings you to the slide, never under a finger or a mouse.',
          'Telefonda kaydırırken çevresinde mavi odak çerçevesi çıkıyordu. Çerçeve yine yalnız klavye için: Tab ya da bir tuşla gelince görünüyor, parmakla ya da fareyle hiç çıkmıyor.',
        ),
      },
    ],
  },
  {
    version: '3.4.33',
    date: '2026-12-23',
    title: t('Action Button stands on UI SDK\'s Button.', 'Action Button artık UI SDK\'nın Button\'ı üstünde.'),
    changes: [
      {
        kind: 'improved',
        page: 'action-button',
        text: t(
          'Action Button takes its press, its busy state and its focus from UI SDK\'s Button. It looks and moves as before, but now needs `@ui-sdk/core` and `@ui-sdk/react`; the install command adds them. With `type="submit"`, pressing it again while it is pending or done no longer sends the form a second time. It also takes `focusableWhenDisabled`.',
          'Action Button basışını, meşgul durumunu ve odağını UI SDK\'nın Button\'ından alıyor. Görünüm ve hareket aynı; ama artık `@ui-sdk/core` ve `@ui-sdk/react` paketlerine ihtiyaç duyuyor, kurulum komutu onları ekliyor. `type="submit"` ile, beklerken ya da bittiğinde yeniden basmak artık formu ikinci kez göndermiyor. `focusableWhenDisabled` da alıyor.',
        ),
      },
    ],
  },
  {
    version: '3.4.32',
    date: '2026-12-23',
    title: t('Slide to Confirm stands on UI SDK\'s Slider.', 'Slide to Confirm artık UI SDK\'nın Slider\'ı üstünde.'),
    changes: [
      {
        kind: 'improved',
        page: 'slide-to-confirm',
        also: ['sweep'],
        text: t(
          'Slide to Confirm takes its keyboard, focus and ARIA from UI SDK\'s Slider: a native range input lies unseen over the track, which a phone\'s screen reader can move with its own gestures. It looks and moves as before, but now needs `@ui-sdk/core` and `@ui-sdk/react`; the install command adds them. Page Up and Page Down move it in fifths (they were quarters), and a disabled `<fieldset>` around it disables it. If you call `pullPage` or `sweepFrom` with the slide, update `glass-sweep.ts` with it.',
          'Slide to Confirm klavyesini, odağını ve ARIA\'sını UI SDK\'nın Slider\'ından alıyor: rayın üstünde görünmeyen yerel bir range input duruyor ve telefonun ekran okuyucusu onu kendi hareketleriyle oynatabiliyor. Görünüm ve hareket aynı; ama artık `@ui-sdk/core` ve `@ui-sdk/react` paketlerine ihtiyaç duyuyor, kurulum komutu onları ekliyor. Page Up ve Page Down beşte bir oynatıyor (eskiden dörtte birdi) ve çevresindeki devre dışı bir `<fieldset>` onu da devre dışı bırakıyor. `pullPage` ya da `sweepFrom`\'a kaydırmayı veriyorsan `glass-sweep.ts` dosyasını da birlikte güncelle.',
        ),
      },
    ],
  },
  {
    version: '3.4.31',
    date: '2026-12-23',
    title: t('Keyboard focus shows in Accordion, Dialog, Popover, Toast, Search and Input too.', 'Klavye odağı Accordion, Dialog, Popover, Toast, Search ve Input içinde de görünüyor.'),
    changes: [
      {
        kind: 'fixed',
        text: t(
          'Tab onto an Accordion heading, or onto a button inside a Dialog, a Popover, a Toast, Search or Input, and the blue outline marks it. The class that hides the browser\'s own outline had been hiding this one with it. A click or a tap on them still draws no outline.',
          'Bir Accordion başlığına ya da Dialog, Popover, Toast, Search veya Input içindeki bir düğmeye Tab ile gelince mavi çerçeve onu gösteriyor. Tarayıcının kendi çerçevesini gizleyen sınıf bunu da gizliyordu. Tıklayınca ya da dokununca yine çerçeve çıkmıyor.',
        ),
      },
    ],
  },
  {
    version: '3.4.30',
    date: '2026-12-23',
    title: t('Buttons in a dialog keep their edges.', 'İletişim kutusundaki düğmeler kenarlarını koruyor.'),
    changes: [
      {
        kind: 'fixed',
        page: 'button',
        text: t(
          'A button in a dialog or a popover could lose part of its glass where it lay over a button of the page behind it. Buttons still melt together within the same dialog. Thanks to MuChuan129.',
          'İletişim kutusundaki ya da Popover içindeki bir düğme, arkadaki sayfada bir düğmenin üstüne geldiğinde camının bir kısmını kaybedebiliyordu. Aynı iletişim kutusundaki düğmeler hâlâ birbirine kavuşuyor. MuChuan129\'a teşekkürler.',
        ),
      },
    ],
  },
  {
    version: '3.4.29',
    date: '2026-12-23',
    title: t('Select: search and groups for a long list.', 'Select: uzun listeler için arama ve gruplar.'),
    changes: [
      {
        kind: 'improved',
        page: 'select',
        text: t(
          'Options take a `group` and stand under its name. `search` puts a field over the list that narrows it as you type, by an option\'s label or its group\'s name, and `empty` is what shows when nothing matches. Without them Select is as it was. Thanks to laulj.',
          'Seçenekler `group` alır ve adının altında durur. `search` listenin üstüne, yazdıkça onu seçeneğin etiketine ya da grubunun adına göre daraltan bir alan koyar; hiçbir şey eşleşmezse `empty` görünür. Bunlar verilmezse Select eskisi gibidir. laulj\'a teşekkürler.',
        ),
      },
    ],
  },
  {
    version: '3.4.28',
    date: '2026-12-23',
    title: t('Switch cancels a drag when disabled, and a menu button keeps its size in a scaled panel.', 'Switch devre dışı kalınca sürüklemeyi iptal ediyor, menü düğmesi de ölçeklenen panelde boyutunu koruyor.'),
    changes: [
      {
        kind: 'fixed',
        page: 'switch',
        text: t(
          'Releasing a Switch disabled during a drag leaves its value alone. Once enabled again, it responds to the first press of Space. Thanks to zy19940510.',
          'Sürüklerken devre dışı bırakılan Switch, bırakıldığında değerini koruyor. Yeniden etkinleştirildiğinde boşluk tuşuna ilk basışta yanıt veriyor. zy19940510\'a teşekkürler.',
        ),
      },
      {
        kind: 'fixed',
        text: t(
          'The button of a Select, Dropdown Menu or Popover inside a scaled parent, such as a panel that grows as it opens, has its glass at its own size and place. It used to be drawn at the wrong size and off to one side, and could stay that way once the panel had settled. Thanks to HEOJUNFO.',
          'Ölçeklenen bir kutunun, örneğin büyüyerek açılan bir panelin içindeki Select, Dropdown Menu ya da Popover düğmesinin camı artık kendi boyutunda ve yerinde duruyor. Eskiden yanlış boyutta ve yana kaymış çiziliyor, panel yerine oturduktan sonra da öyle kalabiliyordu. HEOJUNFO\'ya teşekkürler.',
        ),
      },
    ],
  },
  {
    version: '3.4.27',
    date: '2026-12-22',
    title: t('Glass buttons and triggers show keyboard focus again.', 'Cam düğmeler ve tetikleyiciler klavye odağını yeniden gösteriyor.'),
    changes: [
      {
        kind: 'fixed',
        text: t(
          'Tab onto a Button, a Select or Dropdown Menu trigger, or any other control that wears glass, and a blue outline marks it. Once the glass drew, the focus ring went with the rest of the fill on the host. The ring is now an outline, so it also shows in forced-colors mode (#159).',
          'Bir Button\'a, bir Select ya da Dropdown Menu tetikleyicisine veya cam giyen başka bir denetime Tab ile gelince mavi bir çerçeve onu gösteriyor. Cam çizildiğinde odak halkası, kutunun geri kalan dolgusuyla birlikte kayboluyordu. Halka artık bir çerçeve (outline), bu yüzden zorlanmış renkler modunda da görünüyor (#159).',
        ),
      },
    ],
  },
  {
    version: '3.4.26',
    date: '2026-12-16',
    title: t('Glass draws an inline box that wraps line by line.', 'Cam, satır atlayan bir satır içi kutuyu satır satır çiziyor.'),
    changes: [
      {
        kind: 'fixed',
        text: t(
          'A highlight, an inline code chip or a link underlined with a bottom border that runs over several lines is drawn under the glass as the page draws it: each line its own piece, the ends closed, every line underlined. It used to be one box around all the lines, over the words before and after it. With `box-decoration-break: clone` each line is a whole box. Thanks to HEOJUNFO.',
          'Birden çok satıra yayılan bir vurgu, satır içi bir kod kutusu ya da alt kenarla çizilmiş bir bağlantı, camın altında sayfadaki gibi çiziliyor: her satır kendi parçası, uçlar kapalı, her satırın altı çizili. Eskiden bütün satırları saran tek bir kutuydu ve önceki ve sonraki sözcüklerin üstüne taşıyordu. `box-decoration-break: clone` ile her satır ayrı bir kutu. Teşekkürler HEOJUNFO.',
        ),
      },
    ],
  },
  {
    version: '3.4.25',
    date: '2026-12-16',
    title: t('Long Select lists scroll sooner.', 'Uzun Select listeleri daha erken kaydırılabiliyor.'),
    changes: [
      {
        kind: 'fixed',
        page: 'select',
        text: t(
          'After the first eight options start to rise, the remaining options rise together with the eighth. Long lists can be scrolled as soon as this short animation ends.',
          'İlk sekiz seçenek sırayla yükselmeye başlıyor. Kalan seçenekler sekizinciyle birlikte yükseliyor ve bu kısa animasyon bitince uzun listeler kaydırılabiliyor.',
        ),
      },
    ],
  },
  {
    version: '3.4.24',
    date: '2026-12-16',
    title: t('Search: the line under the field goes with the last letter.', 'Search: alanın altındaki çizgi son harfle birlikte gidiyor.'),
    changes: [
      {
        kind: 'improved',
        page: 'search',
        text: t(
          'Clear the field and the line under it fades out at once (200 ms, opacity only). It used to stay until the glass had shut over the results.',
          'Alanı boşaltınca altındaki çizgi hemen soluyor (200 ms, yalnız opaklık). Eskiden cam sonuçların üstüne kapanana kadar kalıyordu.',
        ),
      },
    ],
  },
  {
    version: '3.4.23',
    date: '2026-12-14',
    title: t('Date Reel: the mouse wheel works with reduced motion.', 'Date Reel: hareket azaltıldığında da fare tekerleği çalışıyor.'),
    changes: [
      {
        kind: 'fixed',
        page: 'date-reel',
        text: t(
          'With reduced motion on, the mouse wheel now moves straight from one entry to the next. Small turns still add up, and the field takes the value once scrolling stops.',
          'Hareket azaltıldığında fare tekerleği artık bir değerden diğerine doğrudan geçiyor. Küçük kaydırmalar yine birikiyor ve kaydırma durunca alan son değeri alıyor.',
        ),
      },
    ],
  },
  {
    version: '3.4.22',
    date: '2026-12-14',
    title: t('Search: a late result leaves the next search alone.', 'Search: geç tamamlanan işlem yeni aramayı silmiyor.'),
    changes: [
      {
        kind: 'fixed',
        page: 'search',
        text: t(
          'Choose a result and start typing again while its action runs. When that action succeeds, the new text and its results stay in the field.',
          'Bir sonuç seçip işlemi sürerken yeniden yazmaya başlarsanız işlem başarıyla tamamlandığında yeni metin ve sonuçları alanda kalıyor.',
        ),
      },
    ],
  },
  {
    version: '3.4.21',
    date: '2026-12-14',
    title: t('Action Button: starting over also drops the old page change.', 'Action Button: baştan başlayınca önceki sayfa değişikliği de iptal ediliyor.'),
    changes: [
      {
        kind: 'fixed',
        page: 'action-button',
        text: t(
          'Change `resetKey` while an action is pending or while the wave gathers and its `sweep.change` no longer takes you to another page when the old action succeeds.',
          'İşlem sürerken ya da dalga toplanırken `resetKey` değişirse önceki işlem başarıyla sonuçlandığında `sweep.change` artık sizi başka bir sayfaya götürmüyor.',
        ),
      },
    ],
  },
  {
    version: '3.4.20',
    date: '2026-12-14',
    title: t('Slide to Confirm: disabling the track stops a slide in progress.', 'Slide to Confirm: devre dışı bırakılan çubukta kaydırma duruyor.'),
    changes: [
      {
        kind: 'fixed',
        page: 'slide-to-confirm',
        text: t(
          'If the track is disabled during a drag or a key press, the thumb goes back without calling `onConfirm`. An action that has already started still runs to completion.',
          'Sürüklerken ya da bir tuşa basarken çubuk devre dışı bırakılırsa tutamak `onConfirm` çağrılmadan geri dönüyor. Başlamış bir işlem ise tamamlanıyor.',
        ),
      },
    ],
  },
  {
    version: '3.4.19',
    date: '2026-12-14',
    title: t('Slider: the thumb follows the same steps as the arrow keys.', 'Slider: tutamak ok tuşlarıyla aynı adımları izliyor.'),
    changes: [
      {
        kind: 'fixed',
        page: 'slider',
        text: t(
          'With `min={1}` and `step={2}`, a press or drag now picks 1, 3, 5 and so on. The number beside the label shows fractional steps too, just as the form submits them.',
          '`min={1}` ve `step={2}` ile basınca ya da sürükleyince artık 1, 3, 5 diye ilerleniyor. Etiketin yanındaki sayı da kesirli adımları formun gönderdiği gibi gösteriyor.',
        ),
      },
    ],
  },
  {
    version: '3.4.18',
    date: '2026-12-12',
    title: t('Carousel: the glass on the ends is back on touch screens.', 'Carousel: uçlardaki cam dokunmatik ekranlarda geri geldi.'),
    changes: [
      {
        kind: 'fixed',
        page: 'carousel',
        text: t(
          '3.4.17 left the ends plain on a touch screen, and with them went the bend and the parting colours. The glass (`bend`) is drawn there again. Under a finger the browser scrolls the row before a frame of the kit\'s can follow, so the glass now draws the slides where they will be a frame on, by how fast the row is going, and no longer a frame behind.',
          '3.4.17 dokunmatik ekranda uçları yalın bırakmıştı; kırılma ve ayrışan renkler de onunla gitmişti. Cam (`bend`) orada yeniden çiziliyor. Parmağın altında tarayıcı sırayı kitin bir karesi yetişemeden kaydırır; cam artık slaytları bir kare geriden değil, sıranın hızına göre bir kare sonra olacakları yerde çiziyor.',
        ),
      },
    ],
  },
  {
    version: '3.4.17',
    date: '2026-12-12',
    title: t('Carousel: smooth on a phone, and its last slide comes to the middle.', 'Carousel: telefonda akıcı, son slaydı da ortaya geliyor.'),
    changes: [
      {
        kind: 'fixed',
        page: 'carousel',
        text: t(
          'In Safari on an iPhone the last slide of a horizontal Carousel stopped at the window\'s edge and not in its middle. WebKit sized the row by what its slides hold and not by their size, so the room after the last one was lost; a slide now says its size as a width too.',
          'iPhone\'da Safari\'de yatay bir Carousel\'in son slaydı pencerenin ortasında değil kenarında duruyordu. WebKit sırayı slaytların boyutuna göre değil içlerindekine göre ölçüyordu, bu yüzden sonuncudan sonraki boşluk kayboluyordu; slayt artık boyutunu genişlik olarak da söylüyor.',
        ),
      },
      {
        kind: 'fixed',
        page: 'carousel',
        text: t(
          'On a touch screen the glass on the ends (`bend`) showed the slides a frame or two behind while the row was dragged: doubled pictures and a jump at the ends. A phone scrolls the row faster than the glass can be drawn, so on a touch screen the ends are now left plain; with a mouse or a trackpad nothing has changed.',
          'Dokunmatik ekranda uçlardaki cam (`bend`), sıra sürüklenirken slaytları bir iki kare geriden gösteriyordu: çift görüntü ve uçlarda sıçrama. Telefon sırayı camın çizilebildiğinden hızlı kaydırıyor; bu yüzden dokunmatik ekranda uçlar artık yalın bırakılıyor. Fare ya da izleme dörtgeniyle hiçbir şey değişmedi.',
        ),
      },
      {
        kind: 'improved',
        page: 'carousel',
        text: t(
          'The Carousel page opens with the vertical carousel, and the horizontal one is its example.',
          'Carousel sayfası dikey carousel ile açılıyor; yatay olan artık örneği.',
        ),
      },
    ],
  },
  {
    version: '3.4.16',
    date: '2026-12-12',
    title: t('Carousel: plain ends unless you ask for the fade.', 'Carousel: sen istemedikçe uçlar yalın.'),
    changes: [
      {
        kind: 'improved',
        page: 'carousel',
        text: t(
          'The ends of a Carousel no longer blur and fade by themselves, on any screen: `fade` on `GlassCarouselSlides` is now off unless you ask, and a slide is cut off where the window ends (or passes under the glass, with `bend`). `fade` brings the blur and the fade back as they were, and still takes `edge` and `blur`. If you relied on the old look, add `fade`.',
          'Bir Carousel\'in uçları artık hiçbir ekranda kendiliğinden bulanıklaşıp sönmüyor: `GlassCarouselSlides` üstündeki `fade` artık sen istemedikçe kapalı ve slayt pencerenin bittiği yerde kesiliyor (ya da `bend` ile camın altından geçiyor). `fade`, blur\'u ve sönmeyi eskisi gibi geri getirir; `edge` ve `blur` almaya devam eder. Eski görünüme güveniyorsan `fade` ekle.',
        ),
      },
    ],
  },
  {
    version: '3.4.15',
    date: '2026-12-12',
    title: t('Carousel: on a phone the ends only fade again.', 'Carousel: telefonda uçlar yine yalnızca sönüyor.'),
    changes: [
      {
        kind: 'improved',
        page: 'carousel',
        text: t(
          'The blur that 3.4.14 drew on the ends of a Carousel on a phone is set aside for now: under Tailwind\'s `sm` the ends only fade, as they did before it. The controls keep their 48 px there, and nothing has changed from `sm` up.',
          '3.4.14\'ün telefonda bir Carousel\'in uçlarına çizdiği blur şimdilik kenara alındı: Tailwind\'in `sm` genişliğinin altında uçlar, ondan önce olduğu gibi yalnızca sönüyor. Kontroller orada 48 px kalıyor; `sm` ve üstünde hiçbir şey değişmedi.',
        ),
      },
    ],
  },
  {
    version: '3.4.14',
    date: '2026-12-12',
    title: t('Carousel on a phone: blurred ends and full-size controls.', 'Telefonda Carousel: bulanık uçlar ve tam boy kontroller.'),
    changes: [
      {
        kind: 'improved',
        page: 'carousel',
        text: t(
          'On a phone the ends of a Carousel only faded: the progressive blur is layers of `backdrop-filter`, which stutter over a row that moves there, so they were left out under Tailwind\'s `sm`. The same blur is now drawn there in WebGL2, by the canvases that already draw the glass on the ends, from a picture of each slide taken once: nothing is pictured while the row moves. It stops where the slide in the middle begins, so that one stays sharp. From `sm` up nothing has changed.',
          'Telefonda bir Carousel\'in uçları yalnızca sönüyordu: progressive blur, orada hareket eden bir sıranın üstünde takılan `backdrop-filter` katmanlarıdır ve bu yüzden Tailwind\'in `sm` genişliğinin altında bırakılmıştı. Aynı blur artık orada WebGL2 ile çiziliyor; uçlardaki camı zaten çizen canvas\'lar, her slaydın bir kez çekilen resminden çiziyor: sıra hareket ederken resim çekilmiyor. Ortadaki slaydın başladığı yerde bitiyor, yani o net kalıyor. `sm` ve üstünde hiçbir şey değişmedi.',
        ),
      },
      {
        kind: 'improved',
        page: 'carousel',
        text: t(
          'The controls under a Carousel stay 48 px on a phone. They used to drop to 32 px in every carousel under 420 px wide; now they do only where the row does not fit at 48 px, which the carousel measures. Beside a vertical carousel under 340 px wide the two columns are 32 px, so the slides keep their room, and the vertical example sizes its slides by the carousel\'s width there, so its pictures stay square.',
          'Bir Carousel\'in altındaki kontroller telefonda 48 px kalıyor. Eskiden 420 px\'ten dar her carousel\'de 32 px\'e düşüyorlardı; artık yalnızca satırın 48 px\'te sığmadığı yerde düşüyorlar, bunu carousel ölçüyor. 340 px\'ten dar bir dikey carousel\'in yanındaki iki sütun 32 px, böylece slaytlara yer kalıyor; dikey örnek de orada slaytlarını carousel\'in genişliğine göre boyutlandırıyor, yani resimleri kare kalıyor.',
        ),
      },
    ],
  },
  {
    version: '3.4.13',
    date: '2026-12-12',
    title: t('On a phone the frameworks stand in the page\'s own grid.', 'Telefonda framework\'ler sayfanın kendi ızgarasında duruyor.'),
    changes: [
      {
        kind: 'improved',
        page: 'installation',
        text: t(
          'On a phone the frameworks on the Installation page now stand in the grid the landing page shows them in: React on a row of its own, the others two to a row, from rail to rail, with lines as thin as the rails and a rivet where the first and the last line meet them. The row of five of 3.4.12 made them too small to read. On a wider screen the row of five stays, each framework now in the middle of its column.',
          'Telefonda Kurulum sayfasındaki framework\'ler artık ana sayfadaki ızgarada duruyor: React kendi satırında, diğerleri ikişer ikişer, raydan raya; çizgileri raylar kadar ince, ilk ve son çizginin raylara değdiği yerde birer perçin var. 3.4.12\'nin beşli satırı onları okunmayacak kadar küçültüyordu. Geniş ekranda beşli satır duruyor, her framework artık sütununun ortasında.',
        ),
      },
      {
        kind: 'fixed',
        page: 'input',
        text: t(
          'In the first example Subscribe goes under the field wherever the two do not fit side by side, not only on a phone: the example now asks its own width (`@container`), not the screen\'s. In a narrow column, such as its tile on the docs index, the field was squeezed to a few letters beside the button.',
          'İlk örnekte Subscribe, ikisinin yan yana sığmadığı her yerde alanın altına iniyor, yalnızca telefonda değil: örnek artık ekranın değil kendi genişliğine bakıyor (`@container`). Dar bir sütunda, örneğin doküman girişindeki karosunda, alan butonun yanında birkaç harfe sıkışıyordu.',
        ),
      },
    ],
  },
  {
    version: '3.4.12',
    date: '2026-12-12',
    title: t('A button\'s shadow no longer jumps as a pull begins.', 'Bir butonun gölgesi çekme başlarken artık sıçramıyor.'),
    changes: [
      {
        kind: 'fixed',
        page: 'button',
        text: t(
          'Press a button, hold it and drag away: in the frame the pull began, its shadow grew at both sides at once, and shrank back in steps while the button was held and when it came to rest. The canvas takes more room in that frame, for the stretch, and the shadow fades out before the canvas\'s edge, so it moved out with it. The engine now knows which room is for the glass alone (`room` on a lens), and the shadow ends where it did before the pull. Button, Action Button and Button Group; a button that is not pulled draws what it drew, to the pixel.',
          'Bir butona bas, basılı tut ve sürükle: çekmenin başladığı karede gölgesi iki yanda birden büyüyor, buton tutulurken ve yerine dönerken de basamak basamak küçülüyordu. Tuval o karede esneme için daha çok yer alıyor, gölge de tuvalin kenarından önce sönüyor; kenarla birlikte o da dışarı kayıyordu. Motor artık hangi yerin yalnızca cam için olduğunu biliyor (lens\'te `room`) ve gölge çekmeden önce bittiği yerde bitiyor. Button, Action Button ve Button Group; çekilmeyen buton pikseline kadar eskisi gibi çiziliyor.',
        ),
      },
      {
        kind: 'improved',
        page: 'installation',
        text: t(
          'On a phone the frameworks on the Installation page now stand in one row of five, their marks and their words a step smaller; they used to take three rows, two to a row.',
          'Telefonda Kurulum sayfasındaki framework\'ler artık beşi tek satırda duruyor, logoları ve yazıları bir boy küçük; eskiden ikişer ikişer üç satır tutuyordu.',
        ),
      },
    ],
  },
  {
    version: '3.4.11',
    date: '2026-12-12',
    title: t('Vue, Svelte, Solid and Angular are coming.', 'Vue, Svelte, Solid ve Angular geliyor.'),
    changes: [
      {
        kind: 'improved',
        page: 'installation',
        text: t(
          'The Installation page now says which frameworks the kit is for: React today, and Vue, Svelte, Solid and Angular marked as coming soon, each under its own logo; the same list stands at the top of the docs menu and on the landing page. They are the frameworks UI SDK has a package for; the engine that draws the glass is plain TypeScript and stays the same in each.',
          'Kurulum sayfası artık kitin hangi framework\'ler için olduğunu söylüyor: bugün React; Vue, Svelte, Solid ve Angular ise yakında ibaresiyle, her biri kendi logosunun altında; aynı liste doküman menüsünün başında ve ana sayfada da duruyor. Bunlar UI SDK\'nın paketi olan framework\'ler; camı çizen motor düz TypeScript ve hepsinde aynı kalıyor.',
        ),
      },
    ],
  },
  {
    version: '3.4.10',
    date: '2026-12-12',
    title: t('Sweep\'s ring gathers before it leaves, and no longer bends the page while it waits.', 'Sweep\'in halkası kalkmadan önce toplanıyor; beklerken sayfayı artık bükmüyor.'),
    changes: [
      {
        kind: 'improved',
        page: 'sweep',
        text: t(
          'A ring from under a control (`from: \'center\'`: Action Button\'s `sweep`, the Pay now button on this page) now gathers before it leaves, as the Center wave of Distortion Waves does and as a wave from an edge has done since 3.4.9: for a quarter of a second the page is drawn a little towards the control, and the ring leaves. That is its whole way in: the page is no longer leaned in while the work runs, in a picture of its own, nor struck when it is done, so nothing moves while the page waits and the wave begins as soon as the work is done, where it used to wait a second and a half at the least. The turn is lighter for it: measured as a phone runs it (the processor slowed six times), the ring on this page takes two pictures of the page where it took four or five, and 10 frames come late where 24 did. Only a page that a slide has already pulled in (`pullPage`, as on this site\'s landing page) keeps its lean and its blow, and its ring leaves at once, as before.',
          'Bir kontrolün altından çıkan halka (`from: \'center\'`: Action Button\'ın `sweep`\'i, bu sayfadaki Pay now butonu) artık kalkmadan önce toplanıyor; Distortion Waves\'in Center dalgası gibi ve 3.4.9\'dan beri kenardan gelen dalganın yaptığı gibi: çeyrek saniye boyunca sayfa kontrole doğru biraz çekiliyor ve halka kalkıyor. Girişin tamamı bu: sayfa artık iş sürerken kendi resminin içinde içe bükülmüyor, iş bitince de vurulmuyor; beklerken hiçbir şey kıpırdamıyor ve dalga iş biter bitmez başlıyor, eskiden en az bir buçuk saniye beklerdi. Dönüş bununla hafifledi: bir telefonun çalıştırdığı gibi ölçüldüğünde (işlemci altı kat yavaşlatılmış) bu sayfadaki halka, sayfanın dört beş resmi yerine iki resmini alıyor ve 24 yerine 10 kare geç geliyor. Yalnızca bir kaydırmanın önceden içe çektiği sayfa (`pullPage`, bu sitenin ana sayfasındaki gibi) bükülmesini ve vuruşunu koruyor; halkası da eskisi gibi hemen kalkıyor.',
        ),
      },
    ],
  },
  {
    version: '3.4.9',
    date: '2026-12-12',
    title: t('Sweep\'s wave has a look for light pages.', 'Sweep\'in dalgasının açık sayfalar için bir görünümü var.'),
    changes: [
      {
        kind: 'improved',
        page: 'sweep',
        text: t(
          'The wave now follows Distortion Waves as it stands today (its source of 10 December 2026), which draws a light surface differently: on a light page its colour is 40% fainter, the blur along its front lighter, the line at its edge and its particles near-black instead of white, and the near-white core behind the front is left out. The page\'s own colour decides, by the package\'s rule, as the wave leaves. On a dark page nothing changes, to the pixel; four colours of your own stay as they are on both. Measured against the package\'s preview frame by frame: the same numbers go to the shader in every frame, in both looks.',
          'Dalga artık Distortion Waves\'in bugünkü hâlini (10 Aralık 2026 kaynağı) izliyor; o da açık zemini farklı çiziyor: açık sayfada rengi %40 daha soluk, cephesi boyunca bulanıklık daha hafif, kenarındaki çizgi ve parçacıklar beyaz yerine siyaha yakın, cephenin ardındaki beyaza yakın çekirdek de yok. Karar, dalga kalkarken sayfanın kendi rengine göre, paketin kuralıyla verilir. Koyu sayfada pikseline kadar hiçbir şey değişmedi; kendi dört rengin iki zeminde de olduğu gibi kalır. Paketin önizlemesiyle kare kare ölçüldü: iki görünümde de her karede shader\'a aynı sayılar gidiyor.',
        ),
      },
      {
        kind: 'improved',
        page: 'sweep',
        text: t(
          'A wave that comes from an edge of the screen (`top`, `bottom`, `left`, `right`) now gathers before it leaves, as Distortion Waves does: for half a second the page is drawn towards that edge, light gathers on it and particles run in to it, and then the front leaves. That is its whole way in: the page is no longer leaned in and struck first, so the wave begins as soon as the work is done. It now gathers and leaves along the whole of that edge, from one end to the other, where it used to leave from a part of it. A ring from under a control (`center`, Action Button, Slide to Confirm) keeps the lean and the blow and leaves at once, as before.',
          'Ekranın bir kenarından gelen dalga (`top`, `bottom`, `left`, `right`) artık kalkmadan önce toplanıyor, Distortion Waves\'teki gibi: yarım saniye boyunca sayfa o kenara doğru çekiliyor, ışık orada toplanıyor, parçacıklar oraya koşuyor, sonra cephe kalkıyor. Girişin tamamı bu: sayfa artık önce içe bükülüp vurulmuyor, dalga iş biter bitmez başlıyor. Artık o kenarın tamamında, bir uçtan öbürüne toplanıp kalkıyor; eskiden bir kısmından kalkıyordu. Bir kontrolün altından çıkan halka (`center`, Action Button, Slide to Confirm) bükülmeyi ve vuruşu koruyor, eskisi gibi hemen kalkıyor.',
        ),
      },
    ],
  },
  {
    version: '3.4.8',
    date: '2026-12-11',
    title: t('The value of a Slider rolls on drums.', 'Slider\'ın değeri tambur üzerinde dönüyor.'),
    changes: [
      {
        kind: 'improved',
        page: 'slider',
        text: t(
          'The value beside the label no longer just changes: each digit turns on a drum to the new one, up for a larger value and down for a smaller one, keeps turning while the thumb is dragged and lands with a small bounce when it stops (the "Spinning counter" of Transitions.dev). It is a new file of the kit, `glass-counter.tsx` (`GlassCounter`), which the Slider installs with it; under reduced motion the number simply changes.',
          'Etiketin yanındaki değer artık yalnızca değişmiyor: her basamak yeni rakama bir tambur üzerinde dönüyor; değer büyüyünce yukarı, küçülünce aşağı. Başparmak sürüklenirken dönmeyi sürdürüyor, durunca küçük bir yaylanmayla yerine oturuyor (Transitions.dev\'in "Spinning counter" geçişi). Kit\'in yeni bir dosyası: `glass-counter.tsx` (`GlassCounter`); Slider ile birlikte kuruluyor. Azaltılmış harekette rakam yalnızca değişiyor.',
        ),
      },
      {
        kind: 'improved',
        page: 'tabs',
        text: t(
          'The figure in the first Tabs example rolls the same way, with `GlassCounter` in place of the digit swap of 3.4.7. The Tabs item installs the file too.',
          'İlk Tabs örneğindeki rakam da aynı şekilde dönüyor: 3.4.7\'deki basamak değişiminin yerinde `GlassCounter` var. Tabs öğesi de dosyayı kuruyor.',
        ),
      },
    ],
  },
  {
    version: '3.4.7',
    date: '2026-12-11',
    title: t('Numbers change digit by digit.', 'Rakamlar basamak basamak değişiyor.'),
    changes: [
      {
        kind: 'improved',
        page: 'tabs',
        text: t(
          'In the first Tabs example the figure above the control no longer rolls: the digits that changed leave upward into a blur and the new ones rise in from below and settle with a small bounce, the last two a moment after the others (the "Number pop-in" of Transitions.dev). The example no longer imports `@number-flow/react`.',
          'İlk Tabs örneğinde kontrolün üstündeki rakam artık kaymıyor: değişen basamaklar bulanıklaşarak yukarı çıkıyor, yenileri aşağıdan gelip küçük bir yaylanmayla yerine oturuyor; son iki basamak ötekilerden bir an sonra (Transitions.dev\'in "Number pop-in" geçişi). Örnek artık `@number-flow/react` içe aktarmıyor.',
        ),
      },
      {
        kind: 'improved',
        text: t(
          'The counts in the changelog filters change the same way.',
          'Sürüm notları filtrelerindeki sayılar da aynı şekilde değişiyor.',
        ),
      },
    ],
  },
  {
    version: '3.4.6',
    date: '2026-12-11',
    title: t('Menu opens in one throw: towards its place, past it, and back.', 'Menu artık tek bir fırlayışla açılıyor: yerine doğru gidiyor, onu aşıyor ve geri geliyor.'),
    changes: [
      {
        kind: 'improved',
        page: 'menu',
        text: t(
          'Menu has a new opening, in the same time as before. The button\'s glass used to pour towards the menu on one spring, tall and narrow first, while the items waited in their place. It is now thrown towards the menu as a pill and swells into it: the edge that faces the menu and the size run on springs of their own, so the edge by the button is carried along behind the body, the glass lands past the menu (about a seventh of the way along, a little across) and comes back, and takes the menu\'s own corners as it settles. The label goes at once, and the items come into focus under the glass a fifth larger than they are and settle to their size. The motion was measured frame by frame on a screen recording of a native context menu and is played over Menu\'s own time. Closing, the glass shrinks back into the button box to box. `MENU` has the new springs (`reach`, `size`, `reachAcross`, `sizeAcross`, `contentZoom`) in place of `lead` and `follow`, and `/menu-lab` has their sliders.',
          'Menu\'nün açılışı yenilendi, süresi aynı kaldı. Butonun camı eskiden tek bir yayla, önce uzun ve dar olarak menüye doğru akıyor, öğeler yerlerinde bekliyordu. Artık bir hap olarak menüye doğru fırlıyor ve şişerek ona dönüşüyor: menüye bakan kenar ile boyut kendi yaylarında gidiyor; böylece butondaki kenar gövdenin peşinden sürükleniyor, cam menüyü aşıyor (yol boyunca yaklaşık yedide bir, enine biraz) ve geri geliyor, otururken de menünün kendi köşelerini alıyor. Etiket hemen gidiyor; öğeler camın altında, olduklarından beşte bir büyük netleşip kendi boyutlarına oturuyor. Hareket, yerel bir bağlam menüsünün ekran kaydında kare kare ölçüldü ve Menu\'nün kendi süresine yayıldı. Kapanırken cam kutudan kutuya butona geri küçülüyor. `MENU` içinde `lead` ve `follow` yerine yeni yaylar var (`reach`, `size`, `reachAcross`, `sizeAcross`, `contentZoom`); `/menu-lab` da bunların sürgülerini taşıyor.',
        ),
      },
    ],
  },
  {
    version: '3.4.5',
    date: '2026-12-11',
    title: t('One version everywhere, and the one in the header opens the changelog.', 'Her yerde tek sürüm; header\'daki sürüm notlarını açıyor.'),
    changes: [
      {
        kind: 'fixed',
        text: t(
          'The "What\'s new" row under the docs menu showed the version that last added a component (v3.2) while the header and the footer showed the current one. Every place now reads the same value.',
          'Doküman menüsünün altındaki "Yenilikler" satırı, en son bileşen ekleyen sürümü (v3.2) gösteriyordu; header ve footer ise güncel olanı. Artık her yer aynı değeri okuyor.',
        ),
      },
      {
        kind: 'improved',
        text: t(
          'The version under the name in the header is a link to the changelog.',
          'Header\'da adın altındaki sürüm, sürüm notlarına giden bir bağlantı.',
        ),
      },
    ],
  },
  {
    version: '3.4.4',
    date: '2026-12-11',
    title: t('A picture of the page costs less to take.', 'Sayfanın resmini almak daha ucuz.'),
    changes: [
      {
        kind: 'improved',
        text: t(
          'Taking a picture of the page reads fewer of each element\'s computed values: a box\'s four corners in one read, and only when something is drawn to them, and its `display`, `position` and fill once each. On a phone profile (the processor slowed six times) the script of a motion takes 16% less on Search and on Card and 9% less on Accordion, and fewer frames of Search and Accordion come late. What is drawn is the same, pixel for pixel.',
          'Sayfanın resmi alınırken her elemanın hesaplanmış değerlerinden daha azı okunuyor: bir kutunun dört köşesi tek okumayla ve yalnız oraya bir şey çizilecekse, `display`, `position` ve dolgusu da birer kez. Telefon profilinde (işlemci altı kat yavaşlatılmış) bir hareketin betiği Search\'te ve Card\'da %16, Accordion\'da %9 daha az sürüyor; Search ve Accordion\'da daha az kare geç kalıyor. Çizilen şey piksel piksel aynı.',
        ),
      },
      {
        kind: 'improved',
        text: t(
          'The kit\'s WebGL contexts no longer ask for a depth and a stencil buffer that nothing drew into: a little less GPU memory for every one of them (about 0.6 MB on the Button page and 10 MB on Carousel\'s, measured).',
          'Kitin WebGL bağlamları artık hiçbir şeyin çizmediği derinlik ve şablon tamponunu istemiyor: her biri için biraz daha az GPU belleği (ölçülen: Button sayfasında yaklaşık 0,6 MB, Carousel\'inkinde 10 MB).',
        ),
      },
    ],
  },
  {
    version: '3.4.3',
    date: '2026-12-11',
    title: t('Carousel is held back for more work.', 'Carousel üzerinde çalışmak için geri çekildi.'),
    changes: [
      {
        kind: 'removed',
        text: t(
          'Carousel is taken off the site, the registry and the llms files while it is worked on. Its name stays in the docs menu with "Soon" beside it, and it comes back when it is ready.',
          'Carousel, üzerinde çalışılırken siteden, registry\'den ve llms dosyalarından kaldırıldı. Adı, yanında "Yakında" yazısıyla doküman menüsünde duruyor; hazır olduğunda geri gelecek.',
        ),
      },
    ],
  },
  {
    version: '3.4.2',
    date: '2026-12-11',
    title: t('The name in the header is drawn with the hand of the logo.', 'Header\'daki ad logodaki elle çiziliyor.'),
    changes: [
      {
        kind: 'improved',
        text: t(
          'The name in the header is drawn with the hand of the OneMoreThink logo, where the logo has it: "Liquid Glass" stands where "more think" does, and under it, small and grey, the version and the word Beta.',
          'Header\'daki ad, OneMoreThink logosundaki elle, logodaki yerinde çiziliyor: "more think" yerine "Liquid Glass" yazıyor; altında da küçük ve gri, sürüm ve Beta sözü.',
        ),
      },
    ],
  },
  {
    version: '3.4.1',
    date: '2026-12-11',
    title: t('Glass reads the page behind it less often while the pointer moves.', 'İmleç hareket ederken cam arkasındaki sayfayı daha seyrek okuyor.'),
    changes: [
      {
        kind: 'improved',
        text: t(
          'While only the pointer moved, every clear glass on the screen took its picture of the page again every 120 ms, for a hover that could change what lay behind it: with many glasses on a page, moving the mouse over an empty part of it took about a hundred pictures a second. Now only glass the pointer is near (or was near a moment ago) takes one; the rest keep the picture they have, which is the same page. On a page of every component, slowed four times, that is 38% fewer pictures, 19% fewer uploads and a third fewer long frames; the screens compared before and after (at rest, hovered, held, opened) are the same.',
          'Yalnız imleç hareket ederken ekrandaki her şeffaf cam, arkasındaki bir hover değişebilir diye sayfanın resmini 120 ms\'de bir yeniden alıyordu: çok camlı bir sayfada farenin boş bir yerde gezinmesi saniyede yüz kadar resim demekti. Artık yalnız imlecin yakınındaki (ya da az önce yakınında olan) cam resim alıyor; diğerleri ellerindeki resmi, yani aynı sayfayı tutuyor. Bütün bileşenlerin olduğu, dört kat yavaşlatılmış bir sayfada %38 daha az resim, %19 daha az yükleme ve üçte bir daha az uzun kare; önce ve sonra karşılaştırılan ekranlar (durağan, üzerine gelinmiş, tutulmuş, açılmış) aynı.',
        ),
      },
      {
        kind: 'improved',
        page: 'slide-to-confirm',
        text: t(
          'A thumb that moves no longer makes the browser lay the page out again on every frame: the track\'s box is read before the frame writes the thumb, not after.',
          'Hareket eden topuz artık her karede tarayıcıya sayfayı yeniden yerleştirtmiyor: rayın kutusu kare topuzu yazmadan önce okunuyor, sonra değil.',
        ),
      },
    ],
  },
  {
    version: '3.4.0',
    date: '2026-12-10',
    title: t('Carousel: a row of slides with its neighbours in view.', 'Carousel: komşuları görünen bir slayt sırası.'),
    heldTitle: t('Fixes for Sweep and Button.', 'Sweep ve Button için düzeltmeler.'),
    changes: [
      {
        kind: 'new',
        page: 'carousel',
        text: t(
          'Carousel is a row of slides you browse by dragging, flicking, a trackpad swipe, the arrow keys or a tap on a neighbour. The current slide sits in the middle and its neighbours wait at the sides, smaller and dimmer the further they are. Under them a pill of dots whose current one is a bar, and round glass buttons, the kit\'s own Button, for previous and next; with an `interval` there is a play button too, and the bar fills as each slide\'s time runs. At the two ends the slides go out of focus and fade away, under a progressive blur. The first time its controls are seen, the play button and the dots come up from below as one body of glass, and the button buds off the pill as a layer buds off Search\'s field; previous and next arrive the same way. The look is that of Arc UI\'s Carousel and the dots are those of Chánh Đại\'s Apple Carousel (both MIT); the behaviour is UI SDK\'s Carousel.',
          'Carousel; sürükleyerek, savurarak, izleme dörtgeninde kaydırarak, ok tuşlarıyla ya da bir komşuya dokunarak gezilen bir slayt sırası. Geçerli slayt ortada durur; komşuları yanlarda, uzaklaştıkça daha küçük ve daha soluk bekler. Altlarında, geçerli olanı bir çubuk olan bir nokta hapı ve önceki ile sonraki için yuvarlak cam butonlar, kitin kendi Button\'ı; bir `interval` verilirse bir oynat butonu da gelir ve çubuk her slaytın süresi boyunca dolar. İki uçta slaytlar bir progressive blur\'un altında bulanıklaşıp söner. Kontrolleri ilk görüldüğünde oynat butonu ile noktalar aşağıdan tek bir cam gövde olarak gelir ve buton, Search\'ün alanından bir katman kopar gibi haptan kopar; önceki ve sonraki de aynı şekilde gelir. Görünüm Arc UI Carousel\'inin, noktalar Chánh Đại\'nin Apple Carousel\'inindir (ikisi de MIT); davranış UI SDK\'nın Carousel\'inden gelir.',
        ),
      },
      {
        kind: 'new',
        page: 'carousel',
        text: t(
          'With `bend` on `GlassCarouselSlides` the two ends are thick glass as well: a slide that passes under an edge is pushed towards the middle and its colours part, like through the rim of a lens, under the same blur and fade. The law of the bend is that of HorizonX\'s Glass Edge Slider, read off its running preview; the numbers are the kit\'s own (`CAROUSEL.bend`), and an object in place of `true` changes some of them.',
          '`GlassCarouselSlides` üzerindeki `bend` ile iki uç ayrıca kalın cam olur: bir kenarın altından geçen slayt ortaya doğru itilir ve bir merceğin kenarından bakılıyormuş gibi renkleri ayrışır, aynı bulanıklığın ve sönmenin altında. Kırılmanın kuralı, çalışan önizlemesinden okunan HorizonX Glass Edge Slider\'ınkidir; sayılar kitin kendisinindir (`CAROUSEL.bend`) ve `true` yerine verilen bir nesne bunların bazılarını değiştirir.',
        ),
      },
      {
        kind: 'new',
        page: 'carousel',
        text: t(
          'A slide the row is sent to (a dot, a neighbour tapped, an arrow key, the rotation) arrives softly: on a critically damped spring of 5 rad/s (`CAROUSEL.glide`), the step of HorizonX\'s Glass Edge Slider, read off its running preview. UI SDK still moves the row, on its own quicker spring; the slides are shown that much behind it, and their size, their dimness and the glass on the ends follow what is shown. A drag let go keeps UI SDK\'s spring, and with reduced motion nothing glides.',
          'Sıranın gönderildiği slayt (bir nokta, dokunulan bir komşu, bir ok tuşu, otomatik oynatma) yumuşakça gelir: 5 rad/s\'lik kritik sönümlü bir yayla (`CAROUSEL.glide`); bu, çalışan önizlemesinden okunan HorizonX Glass Edge Slider\'ın adımıdır. Sırayı yine UI SDK kendi daha hızlı yayıyla hareket ettirir; slaytlar onun o kadar gerisinde gösterilir ve boyutları, solukluğu ve uçlardaki cam gösterileni izler. Bırakılan bir sürükleme UI SDK\'nın yayını korur; azaltılmış harekette hiçbir şey süzülmez.',
        ),
      },
      {
        kind: 'new',
        page: 'carousel',
        text: t(
          '`orientation="vertical"` stands it up: a column of slides that scrolls up and down, as tall as `height` says, with the ends that blur, fade and bend at the top and the bottom. The controls stand beside it, at the middle of its height: play and the dots (one under the other, with a bar that fills downwards) at its start, up and down at its end. They arrive as the row\'s do, the play button budding off the pill\'s top. The page has the example.',
          '`orientation="vertical"` onu ayağa kaldırır: `height` kadar uzun, yukarı aşağı kayan bir slayt sütunu; bulanıklaşan, sönen ve kırılan uçlar üstte ve altta. Kontroller yanında, yüksekliğinin ortasında durur: başında oynat ve noktalar (alt alta, çubuğu aşağı doğru dolar), sonunda yukarı ve aşağı. Satırdakiler gibi gelirler; oynat butonu hapın tepesinden kopar. Örneği sayfada.',
        ),
      },
      {
        kind: 'fixed',
        page: 'sweep',
        text: t(
          'A Slide to Confirm that ends in a sweep: the light its thumb takes as it succeeds was cut off on a straight line a little above the thumb, at the edge of the box marked `data-sweep-keep`, and it showed on a dark page. The picture of the leaning page now fades out over that box\'s padding, so the light fades with it. A control with no box around it is drawn as it was.',
          'Sweep ile biten bir Slide to Confirm: topuzun başarıda aldığı ışık, topuzun biraz üstünde, `data-sweep-keep` ile işaretli kutunun kenarında düz bir çizgide kesiliyordu; koyu sayfada belli oluyordu. Bükülen sayfanın resmi artık o kutunun iç boşluğu boyunca sönüyor, ışık da onunla birlikte. Çevresinde kutu olmayan bir kontrol eskisi gibi çiziliyor.',
        ),
      },
      {
        kind: 'fixed',
        page: 'button',
        text: t(
          'Two glass buttons one over the other, near enough to melt into one body (a press or a pull brings them there): the upper one\'s shadow stopped at a straight line between the two. Each now casts its shadow whole, on both sides of that line. Buttons side by side draw as they did.',
          'Üst üste duran, tek gövdeye eriyecek kadar yakın iki cam buton (bir basış ya da çekiş onları oraya getirir): üsttekinin gölgesi ikisinin arasındaki düz bir çizgide kesiliyordu. Artık her biri gölgesini o çizginin iki yanına da bütün olarak düşürüyor. Yan yana duran butonlar eskisi gibi çiziliyor.',
        ),
      },
      {
        kind: 'improved',
        page: 'button',
        text: t(
          'Clear glass mirrors the page around it on its rim. When a neighbour took another colour, the rim took the new colours whole, on a single frame. It now goes over to them in about half a second, slowly out of the old colours and slowly into the new ones, as a breath (`MIRROR.fade` in `engine.ts`, in milliseconds; 0 is at once, as before). The two small pictures are mixed on the GPU apart from the glass, so the glass itself reads no more than it did, and a picture that shows nothing new starts nothing.',
          'Saydam cam, çevresindeki sayfayı kenarında yansıtır. Bir komşu başka renge geçtiğinde kenar yeni renkleri tek karede, bir anda alıyordu. Artık onlara yaklaşık yarım saniyede geçiyor: eski renklerden yavaşça çıkıp yenilerine yavaşça giriyor, bir nefes gibi (`engine.ts` içinde `MIRROR.fade`, milisaniye; 0 eskisi gibi bir anda). İki küçük resim GPU\'da camdan ayrı karıştırılır; camın kendisi eskisinden fazlasını okumaz, yeni bir şey göstermeyen resim de hiçbir şey başlatmaz.',
        ),
      },
      {
        kind: 'fixed',
        page: 'button',
        text: t(
          'Glass beside a box that scrolls (a button next to a list, or next to a column of slides) went on mirroring what stood there before the scroll, until it was hovered or pressed: of several such buttons one showed the new colours and the others waited. The engine now listens for every glass that mirrors, whatever it is made of (a button, a Select or a menu\'s control, a Search field, a badge, a lens): each takes its picture of the surroundings again once the box has come to rest, none while it scrolls, and they all go over to the new colours together.',
          'Kayan bir kutunun yanındaki cam (bir listenin ya da bir slayt sütununun yanındaki buton), üzerine gelinene ya da basılana kadar kaydırmadan önce orada duranı yansıtmayı sürdürüyordu: böyle birkaç butondan biri yeni renkleri gösterirken diğerleri bekliyordu. Artık motor, neyden yapılmış olursa olsun yansıtan her camı dinliyor (bir buton, bir Select ya da menü kontrolü, bir Search alanı, bir rozet, bir mercek): her biri çevresinin resmini kutu durduğunda yeniden alıyor, kayarken almıyor; hepsi yeni renklere birlikte geçiyor.',
        ),
      },
      {
        kind: 'fixed',
        text: t(
          'The picture of the page that glass bends, and that a page leans in with before a Sweep, now rounds each corner of a box as the page does and sees a mask that is one gradient. A shape rounded on one side only (a dome, a bowl) no longer turns into a pill or a square while the page leans, and a progressive blur keeps its bands in place of one blurred box: both showed on a Carousel when the theme was switched. Boxes whose four corners are alike and given in px, and pages without such masks, are pictured pixel for pixel as before.',
          'Camın büktüğü ve bir Sweep öncesinde sayfanın eğilirken kullandığı sayfa resmi artık bir kutunun her köşesini sayfanın yuvarladığı gibi yuvarlıyor ve tek bir gradyandan oluşan maskeyi görüyor. Yalnızca bir yanı yuvarlak bir şekil (bir kubbe, bir kâse) sayfa eğilirken hapa ya da kareye dönmüyor; kademeli bir bulanıklık da tek bir bulanık kutu yerine kendi bantlarını koruyor: ikisi de tema değiştirilirken bir Carousel üzerinde görünüyordu. Dört köşesi aynı olan ve px ile verilmiş kutular ve böyle maskesi olmayan sayfalar önceki gibi, piksel piksel aynı resmediliyor.',
        ),
      },
      {
        kind: 'fixed',
        text: t(
          'The site\'s Docs panel: the line above llms.txt bent at both ends, because it was the top border of the rounded link under it. It is a straight line now.',
          'Sitenin Doküman paneli: llms.txt üstündeki çizgi iki ucunda kıvrılıyordu, çünkü altındaki yuvarlak köşeli bağlantının üst kenarıydı. Artık düz bir çizgi.',
        ),
      },
    ],
  },
  {
    version: '3.2.13',
    date: '2026-12-10',
    title: t('Checkbox: no stray pixels inside the box.', 'Checkbox: kutunun içinde başıboş piksel yok.'),
    changes: [
      {
        kind: 'fixed',
        page: 'checkbox',
        text: t(
          'On some screens and graphics cards a Checkbox showed a few dark pixels inside its box, on the diagonal towards its top left corner, checked or not. The shader of Checkbox, Switch and Slider asked for the direction of a slope that is flat exactly there, which has no answer, and some GPUs drew the pixel wrong. Those pixels are now drawn as the flat glass they are; every other pixel is unchanged.',
          'Bazı ekranlarda ve ekran kartlarında Checkbox, işaretli olsun olmasın, kutusunun içinde, sol üst köşesine giden köşegende birkaç koyu piksel gösteriyordu. Checkbox, Switch ve Slider\'ın gölgelendiricisi tam orada düz olan bir eğimin yönünü soruyordu; bunun bir cevabı yok ve bazı GPU\'lar o pikseli yanlış çiziyordu. O pikseller artık oldukları gibi, düz cam olarak çiziliyor; diğer bütün pikseller aynı.',
        ),
      },
    ],
  },
  {
    version: '3.2.12',
    date: '2026-12-10',
    title: t('Glass shows a border one side at a time, as the page draws it.', 'Cam kenarlığı sayfanın çizdiği gibi, kenar kenar gösteriyor.'),
    changes: [
      {
        kind: 'fixed',
        text: t(
          'The picture of the page that glass bends read only the top border of a box and drew it on all four sides. A box with only `border-top` came out as a frame, one with only a bottom, left or right border (a divider, a rail, an accent) had no line at all, and a CSS triangle came out as a square. Each side is now drawn in its own width, style and colour, cut on the mitre where two of them meet. A box whose four sides are alike is drawn exactly as before. Thanks to HEOJUNFO.',
          'Camın büktüğü sayfa resmi bir kutunun yalnızca üst kenarlığını okuyup dört kenara birden çiziyordu. Yalnız `border-top` verilen kutu çerçeve olarak çıkıyor, yalnız alt, sol ya da sağ kenarlığı olan (bir ayırıcı, bir ray, bir vurgu) hiç çizilmiyor, CSS üçgeni de kare oluyordu. Artık her kenar kendi kalınlığı, stili ve rengiyle çiziliyor, iki kenarın buluştuğu köşe çapraz kesiliyor. Dört kenarı aynı olan kutu eskisi gibi çiziliyor. Teşekkürler HEOJUNFO.',
        ),
      },
    ],
  },
  {
    version: '3.2.11',
    date: '2026-12-09',
    title: t('Button Group: an item with `reveal` no longer opens and shuts by itself as the page loads.', 'Button Group: `reveal` verilen öğe sayfa yüklenirken artık kendiliğinden açılıp kapanmıyor.'),
    changes: [
      {
        kind: 'fixed',
        page: 'button-group',
        text: t(
          'On a page that sets `interpolate-size: allow-keywords` (this site does), an item with `reveal` opened to its word and shut again by itself as the page loaded, pushing the groups beside it: once the word was measured its width went from `auto` to a number, and with that setting the change is a transition. The word now keeps `interpolate-size: numeric-only` for itself, so a closed item stays closed from the first paint.',
          '`interpolate-size: allow-keywords` kullanan bir sayfada (bu site kullanıyor) `reveal` verilen bir öğe sayfa yüklenirken kendiliğinden kelimesine açılıp kapanıyor, yanındaki grupları da itiyordu: kelime ölçülünce genişliği `auto`dan bir sayıya geçiyor, o ayarla bu değişim bir geçiş oluyordu. Kelime artık kendi içinde `interpolate-size: numeric-only` tutuyor; kapalı bir öğe ilk çizimden itibaren kapalı kalıyor.',
        ),
      },
    ],
  },
  {
    version: '3.2.10',
    date: '2026-12-09',
    title: t('The header no longer carries a Changelog link.', 'Header\'da artık Sürüm notları bağlantısı yok.'),
    changes: [
      {
        kind: 'removed',
        text: t(
          'Changelog is gone from the row of links in the header. It is still in the Docs panel, the phone menu, the sidebar of the docs and the footer.',
          'Sürüm notları header\'daki bağlantı sırasından kaldırıldı. Doküman panelinde, telefon menüsünde, dokümanın yan menüsünde ve alt bilgide duruyor.',
        ),
      },
    ],
  },
  {
    version: '3.2.9',
    date: '2026-12-09',
    title: t('Slider: lensScale makes the held lens smaller.', 'Slider: lensScale basılı merceği küçültüyor.'),
    changes: [
      {
        kind: 'improved',
        page: 'slider',
        text: t(
          '`RangeSlider` takes `lensScale`: the size of the lens while the thumb is held. 1, the default, is the lens it has always had; lower values, down to 0.57, open a smaller one for a tight toolbar or a sidebar, and its bend, rim and shadow shrink with it. The thumb at rest does not change.',
          '`RangeSlider` artık `lensScale` alıyor: tutamak basılıyken merceğin boyutu. Varsayılan 1, her zamanki mercek; 0,57\'ye kadar inen değerler dar bir araç çubuğu ya da kenar çubuğu için daha küçük bir mercek açar, bükmesi, kenarı ve gölgesi de onunla küçülür. Duran tutamak değişmez.',
        ),
      },
    ],
  },
  {
    version: '3.2.8',
    date: '2026-12-09',
    title: t('Tabs: the vertical example speaks Turkish on the Turkish page.', 'Tabs: dikey örnek Türkçe sayfada Türkçe.'),
    changes: [
      {
        kind: 'fixed',
        page: 'tabs',
        text: t(
          'The vertical example on the Tabs page had its tool names and their descriptions in English on the Turkish page too. They follow the page\'s language now.',
          'Tabs sayfasındaki dikey örnekte araç adları ve açıklamaları Türkçe sayfada da İngilizceydi. Artık sayfanın dilini izliyorlar.',
        ),
      },
    ],
  },
  {
    version: '3.2.7',
    date: '2026-12-09',
    title: t('Tabs: the vertical example is on the page, and the billing switch example is gone.', 'Tabs: dikey örnek sayfada, ödeme seçici örneği kaldırıldı.'),
    changes: [
      {
        kind: 'improved',
        page: 'tabs',
        text: t(
          'The Tabs page shows the vertical example under Examples: a list of tools whose lens is dragged up and down.',
          'Tabs sayfası dikey örneği Örnekler başlığı altında gösteriyor: merceği yukarı aşağı sürüklenen bir araç listesi.',
        ),
      },
      {
        kind: 'removed',
        page: 'tabs',
        text: t(
          'The billing switch example under "Your own markup" is removed from the Tabs page. `GlassLens` itself is unchanged, and the steps for putting it on your own markup stay.',
          '"Kendi işaretlemen" başlığı altındaki ödeme seçici örneği Tabs sayfasından kaldırıldı. `GlassLens` aynı duruyor; onu kendi işaretlemene koymanın adımları yerinde.',
        ),
      },
    ],
  },
  {
    version: '3.2.6',
    date: '2026-12-09',
    title: t('Tabs and GlassLens support dragging in a vertical list.', 'Tabs ve GlassLens dikey listede sürüklemeyi destekliyor.'),
    changes: [
      {
        kind: 'improved',
        page: 'tabs',
        text: t(
          '`GlassLens` now follows vertical tab lists when given `orientation="vertical"`, when its container carries `aria-orientation="vertical"` or `data-orientation="vertical"`, or when its options stack in a column: dragging tracks the vertical axis, `touch-action` switches to `pan-x`, and native link drags on `<a role="tab">` items no longer cancel a drag. `GlassTabs` adds `orientation="vertical"` with stacked concentric corners and `ArrowUp` / `ArrowDown` support.',
          '`GlassLens` artık `orientation="vertical"` verildiğinde, kabı `aria-orientation="vertical"` ya da `data-orientation="vertical"` taşıdığında veya seçenekleri bir sütunda dizildiğinde dikey listeleri izliyor: sürükleme dikey ekseni takip ediyor, `touch-action` `pan-x` oluyor ve `<a role="tab">` öğelerindeki tarayıcı bağlantı sürüklemesi artık sürüklemeyi iptal etmiyor. `GlassTabs`, eş merkezli köşeler ve `ArrowUp` / `ArrowDown` desteğiyle `orientation="vertical"` ekliyor.',
        ),
      },
    ],
  },
  {
    version: '3.2.5',
    date: '2026-12-09',
    title: t('Glass no longer shows what a closed details element hides.', 'Cam, kapalı bir details öğesinin gizlediğini artık göstermiyor.'),
    changes: [
      {
        kind: 'fixed',
        text: t(
          'The picture the glass takes of the page included what a closed `<details>` holds, and anything inside an element with `content-visibility: hidden`: the browser keeps boxes for them, but none of it is on screen. Glass over such a place, and a page that leans or turns, showed content the page did not. Of a closed `<details>` only its summary is drawn now, and an element with `content-visibility: hidden` is drawn without what is inside it.',
          'Camın sayfadan aldığı resim, kapalı bir `<details>`\'in içindekileri ve `content-visibility: hidden` olan bir öğenin içindeki her şeyi de içeriyordu: tarayıcı bunların kutularını tutuyor ama hiçbiri ekranda değil. Böyle bir yerin üzerindeki cam, bir de eğilen ya da dönen sayfa, sayfada olmayan içeriği gösteriyordu. Artık kapalı bir `<details>`\'in yalnızca özeti çiziliyor; `content-visibility: hidden` olan bir öğe de içindekiler olmadan çiziliyor.',
        ),
      },
    ],
  },
  {
    version: '3.2.4',
    date: '2026-12-08',
    title: t('Date Reel: the Monday button of the example is purple.', 'Date Reel: örnekteki Pazartesi butonu mor.'),
    changes: [
      {
        kind: 'improved',
        page: 'date-reel',
        text: t(
          'In Date Reel\'s example, the tinted Monday, 9:00 button is purple instead of green.',
          'Date Reel örneğinde renkli Pazartesi, 09:00 butonu yeşil yerine mor.',
        ),
      },
    ],
  },
  {
    version: '3.2.3',
    date: '2026-12-08',
    title: t('Date Reel: no dark box in the band on iPhone, and it follows a change of language without a reload.', 'Date Reel: iPhone\'da bantta koyu bir kare yok ve dil değişince sayfa yenilenmeden ona uyuyor.'),
    changes: [
      {
        kind: 'fixed',
        page: 'date-reel',
        text: t(
          'Date Reel read the page\'s language once, when it mounted: switched without a reload (the language switch in the footer), it kept the old month names and its AM/PM reel, or the lack of one, until the page was reloaded. It now follows `<html lang>` and hands the language to UI SDK, so the months, the clock and the AM/PM reel change with it, and the value stays.',
          'Date Reel sayfanın dilini bir kez, ilk kurulduğunda okuyordu: dil sayfa yenilenmeden değişince (alt bilgideki dil seçimi) ay adları ve ÖÖ/ÖS makarası (ya da makaranın olmaması) sayfa yenilenene kadar eski dilde kalıyordu. Artık `<html lang>`\'ı izliyor ve dili UI SDK\'ya da veriyor; aylar, saat düzeni ve ÖÖ/ÖS makarası onunla birlikte değişiyor, seçili değer korunuyor.',
        ),
      },
      {
        kind: 'fixed',
        page: 'date-reel',
        text: t(
          'On iPhone, a reel turned by the finger showed a dark box in the band, at the start of the reel, for as long as it turned. UI SDK selects the segment\'s text each time its value changes, and iOS draws that selection itself, ignoring the page\'s styles. A reel focused by a press now makes its field fully transparent, which iOS takes as a field with nothing to show; reached by the keyboard, it keeps its focus ring.',
          'iPhone\'da parmakla döndürülen bir makara, döndüğü sürece bantta, makaranın başında koyu bir kare gösteriyordu. UI SDK, segmentin değeri her değiştiğinde metnini seçiyor; iOS da bu seçimi sayfanın stillerine bakmadan kendisi çiziyor. Artık basılarak odaklanan bir makaranın alanı tamamen saydam; iOS bunu gösterilecek bir şeyi olmayan bir alan sayıyor. Klavyeyle gelindiğinde odak halkası yerinde.',
        ),
      },
    ],
  },
  {
    version: '3.2.2',
    date: '2026-12-08',
    title: t('Date Reel\'s page says what its clock is in each language: 24 hours in Turkish, with no AM/PM.', 'Date Reel\'in sayfası saatin her dilde ne olduğunu söylüyor: Türkçede 24 saat, ÖÖ/ÖS yok.'),
    changes: [
      {
        kind: 'fixed',
        page: 'date-reel',
        text: t(
          'Date Reel\'s page spoke of an AM/PM wheel as if every language had one. The wheels follow the page language\'s clock: in Turkish it is 24 hours and there is no AM/PM wheel, as there never was on the Turkish pages; AM/PM is only for a language with a 12 hour clock, such as English. The text of `hourCycle` and `locale` says so too.',
          'Date Reel\'in sayfası ÖÖ/ÖS (AM/PM) makarasından her dilde varmış gibi söz ediyordu. Makaralar sayfanın dilinin saat düzenine uyar: Türkçede saat 24\'lüktür ve ÖÖ/ÖS makarası yoktur, Türkçe sayfalarda da hiç olmadı; AM/PM yalnızca İngilizce gibi 12 saat kullanan bir dilde çıkar. `hourCycle` ve `locale` açıklamaları da bunu söylüyor.',
        ),
      },
    ],
  },
  {
    version: '3.2.1',
    date: '2026-12-08',
    title: t('Components in the header is a link to the docs index, the footer logo goes to onemorethink.dev, and the README and the skill list Input and Date Reel.', 'Header\'daki Bileşenler doküman girişine giden bir bağlantı, alt bilgideki logo onemorethink.dev\'e gidiyor; README ve skill Input ile Date Reel\'i de sayıyor.'),
    changes: [
      {
        kind: 'improved',
        text: t(
          'Components in the header no longer opens a panel: the set has outgrown it. It is a link to the docs index, whose grid shows every component live. The list stays in the sidebar and in the phone menu.',
          'Header\'daki Bileşenler artık bir panel açmıyor: set ona sığmaz oldu. Her bileşeni canlı gösteren ızgaranın bulunduğu doküman girişine giden bir bağlantı. Liste yan menüde ve telefon menüsünde duruyor.',
        ),
      },
      {
        kind: 'fixed',
        text: t(
          'The OneMoreThink logo in the footer goes to onemorethink.dev, the studio\'s own site, instead of this site\'s home page.',
          'Alt bilgideki OneMoreThink logosu bu sitenin ana sayfası yerine stüdyonun kendi sitesine, onemorethink.dev\'e gidiyor.',
        ),
      },
      {
        kind: 'fixed',
        page: 'ai',
        text: t(
          'Input and Date Reel were missing from the table of the set in the README and from the skill\'s tables (which component for which need, and where to import it from). Both are there now.',
          'Input ile Date Reel, README\'deki setin tablosunda ve skill\'in tablolarında (hangi ihtiyaca hangi bileşen, nereden içe aktarılır) yoktu. İkisi de artık orada.',
        ),
      },
    ],
  },
  {
    version: '3.2.0',
    date: '2026-12-08',
    title: t('Date Reel: a date and time picker of wheels that glide on when flicked and land on an entry.', 'Date Reel: savrulunca süzülen ve bir girdiye inen makaralardan bir tarih ve saat seçici.'),
    changes: [
      {
        kind: 'new',
        page: 'date-reel',
        text: t(
          'Date Reel is a date and time picker on UI SDK\'s Date Input: every segment is a wheel, and its input lies over it, so the keyboard, typing and the form are UI SDK\'s. Flick a wheel and it glides on and lands on an entry; drag it past its end and it stretches and comes back; tap an entry to turn it in. The band across the wheels is a flat fill, not glass. Its motion was measured frame by frame on Arc UI\'s Date reel (`DATE_REEL`).',
          'Date Reel, UI SDK\'nın Date Input\'u üzerinde bir tarih ve saat seçici: her segment bir makara ve input\'u onun üstünde duruyor; böylece klavye, yazma ve form UI SDK\'nın. Bir makarayı savur, süzülür ve bir girdiye iner; sonunun ötesine sürükle, esner ve geri gelir; bir girdiye dokun, şeride döner. Makaraların ortasından geçen şerit cam değil, düz bir dolgu. Hareketi Arc UI\'ın Date reel\'inde kare kare ölçüldü (`DATE_REEL`).',
        ),
      },
    ],
  },
  {
    version: '3.1.7',
    date: '2026-12-07',
    title: t('Install commands pin the shadcn CLI, and agents take only how an example calls a component.', 'Kurulum komutları shadcn CLI sürümünü sabitliyor; ajanlar bir örnekten yalnız bileşenin nasıl çağrıldığını alıyor.'),
    changes: [
      {
        kind: 'fixed',
        page: 'ai',
        text: t(
          'Every install command runs `shadcn@4.24.1` instead of `shadcn@latest`, so the CLI an agent runs is one that was checked. The skill, llms.txt and the registry tell agents to copy an example\'s imports, props and composition, and to replace its text, data and links with the user\'s own. Thanks to 2KU77B0N3S, who reported both from a security scan of the skill.',
          'Her kurulum komutu `shadcn@latest` yerine `shadcn@4.24.1` çalıştırıyor; böylece ajanın çalıştırdığı CLI denetlenmiş bir sürüm. Skill, llms.txt ve registry ajanlara bir örneğin içe aktarmalarını, prop\'larını ve yapısını kopyalamasını, metnini, verisini ve bağlantılarını ise kullanıcınınkilerle değiştirmesini söylüyor. İkisini de skill\'in bir güvenlik taramasından bildiren 2KU77B0N3S\'e teşekkürler.',
        ),
      },
      {
        kind: 'fixed',
        page: 'card',
        also: ['button'],
        text: t(
          'The examples no longer link to the project: Card\'s calendar shows two ordinary events, and Button\'s `asChild` example is a link to the docs.',
          'Örnekler artık projeye bağlantı vermiyor: Card\'ın takviminde iki sıradan etkinlik var, Button\'ın `asChild` örneği belgelere giden bir bağlantı.',
        ),
      },
    ],
  },
  {
    version: '3.1.6',
    date: '2026-12-07',
    title: t('A new sponsor: Fatih Kadir Akın.', 'Yeni bir sponsor: Fatih Kadir Akın.'),
    changes: [
      {
        kind: 'new',
        text: t(
          'Fatih Kadir Akın (@f) now sponsors Liquid Glass, shown by GitHub picture and name: under Individual sponsors on the Sponsors page, in the sponsor panel beside every docs page on wide screens, at the end of a docs page where the panel is not shown, and in the README on GitHub. Thank you.',
          'Fatih Kadir Akın (@f) artık Liquid Glass\'ın sponsoru. GitHub profil resmi ve adı Sponsorlar sayfasında Bireysel sponsorlar altında, geniş ekranlarda her doküman sayfasının yanındaki sponsor panelinde, panelin görünmediği yerde doküman sayfasının sonunda ve GitHub\'daki README\'de duruyor. Teşekkürler.',
        ),
      },
    ],
  },
  {
    version: '3.1.5',
    date: '2026-12-06',
    title: t('Input is frosted again, in Search\'s field glass; its example\'s button is blue and its field has no clear button.', 'Input yeniden buzlu, Search\'ün alan camında; örneğinin butonu mavi ve alanında temizle düğmesi yok.'),
    changes: [
      {
        kind: 'fixed',
        page: 'input',
        text: t(
          'The field is made of Search\'s field glass again (`tint` 0.74, 3.5 px of frost, its hairline edge and Card\'s shadow by default): in Button\'s glass it was clear inside, and text read poorly on a busy backdrop.',
          'Alan yeniden Search\'ün alan camından (varsayılan `tint` 0.74, 3.5 px buzlanma, ince kenar çizgisi ve Card\'ın gölgesi): Button\'ın camında içi saydamdı ve hareketli bir arka planda yazı zor okunuyordu.',
        ),
      },
      {
        kind: 'improved',
        page: 'input',
        text: t(
          'The first example\'s Subscribe button is tinted glass in Apple\'s system blue, so the field\'s call to action stands out, and its field has no clear button (`clearable={false}`): Subscribe is the one thing beside it to press.',
          'İlk örnekteki Subscribe butonu artık Apple\'ın sistem mavisinde renkli cam; böylece alanın eylem çağrısı öne çıkıyor. Alanında temizle düğmesi yok (`clearable={false}`): yanında basılacak tek şey Subscribe.',
        ),
      },
    ],
  },
  {
    version: '3.1.4',
    date: '2026-12-06',
    title: t('Input has Button\'s glass; its message tells you when it shows, and on a phone the example\'s button makes room for it.', 'Input, Button\'ın camını aldı; mesajı göründüğünü haber veriyor ve telefonda örneğin butonu ona yer açıyor.'),
    changes: [
      {
        kind: 'improved',
        page: 'input',
        text: t(
          'The field is made of Button\'s glass now, as clear and as full of light as the GlassButton beside it (`tint` 0.6 and no frost by default, where it had Search\'s frosted field glass at 0.74 and 3.5 px), so a field and its button read as one material.',
          'Alan artık Button\'ın camından: yanındaki GlassButton kadar berrak ve ışık dolu (varsayılan `tint` 0.6 ve buzlanma yok; önceden Search\'ün buzlu alan camıydı, 0.74 ve 3.5 px). Böylece bir alan ve butonu tek bir malzeme gibi görünüyor.',
        ),
      },
      {
        kind: 'improved',
        page: 'input',
        text: t(
          'GlassInputError takes `onShownChange`: it is called with `true` as the pill comes in and `false` as it starts to go, on the same frame. The pill floats and takes no room, so this is how what is below it makes room. The first example uses it: on a phone its Subscribe button goes under the field, in the middle, and moves down out of the message\'s way while it shows, its glass going with it.',
          'GlassInputError artık `onShownChange` alıyor: hap gelirken `true`, gitmeye başlarken `false` ile, aynı karede çağrılıyor. Hap süzülür ve yer kaplamaz; altındakinin ona yer açması bununla oluyor. İlk örnek bunu kullanıyor: telefonda Subscribe butonu alanın altına, ortaya iniyor ve mesaj görünürken onun yolundan aşağı kayıyor, camı da onunla birlikte.',
        ),
      },
    ],
  },
  {
    version: '3.1.3',
    date: '2026-12-06',
    title: t('A toast that arrives in one place of the screen clears the toasts standing in another.', 'Ekranın bir yerine gelen toast, başka bir yerde duran toast\'ları kaldırıyor.'),
    changes: [
      {
        kind: 'fixed',
        page: 'toast',
        text: t(
          'With two toasters on the page in different places (one at the top, one at the bottom), a toast arriving in one left the other\'s toasts on the screen, and both stood there at once. Now the newest news wins: as a toast arrives, the toasters standing elsewhere with a queue of their own are cleared, and their toasts leave as they always do. A stack in the same place, the swipe and an update to a toast that is already showing are as they were.',
          'Sayfada farklı yerlerde iki toaster varken (biri üstte, biri altta), birine gelen toast ötekinin toast\'larını ekranda bırakıyordu ve ikisi aynı anda duruyordu. Artık son gelen haber baskın: bir toast gelince başka yerde duran, kendi kuyruğu olan toaster\'lar temizleniyor ve toast\'ları her zamanki gibi gidiyor. Aynı yerdeki yığın, kaydırarak kapatma ve zaten görünen bir toast\'un güncellenmesi olduğu gibi.',
        ),
      },
    ],
  },
  {
    version: '3.1.2',
    date: '2026-12-06',
    title: t('The light on a Tabs lens and a Slide to Confirm thumb peaks sooner and fades faster.', 'Tabs merceğindeki ve Slide to Confirm başparmağındaki ışık daha erken parlayıp daha çabuk sönüyor.'),
    changes: [
      {
        kind: 'improved',
        page: 'tabs',
        also: ['slide-to-confirm'],
        text: t(
          'The light a Tabs lens takes as it lands, and the one a Slide to Confirm thumb takes when the slide ends in success, now peak in about 75 ms and are gone in about 0.7 s, where they took some 200 ms to peak and 1.4 s to fade. They have a timing of their own (`GLOW_BRIEF` in `engine.ts`, asked for with `light(view, { brief: true })`); the light of a press on a button is as it was.',
          'Tabs merceğinin yerine otururken aldığı ışık ve Slide to Confirm başparmağının kaydırma başarıyla bitince aldığı ışık artık yaklaşık 75 ms\'de en parlak hâline geliyor ve 0,7 saniye civarında sönüyor; önceden parlaması 200 ms, sönmesi 1,4 saniye kadar sürüyordu. Kendi zamanlamaları var (`engine.ts` içinde `GLOW_BRIEF`, `light(view, { brief: true })` ile istenir); bir butona basıştaki ışık olduğu gibi kaldı.',
        ),
      },
    ],
  },
  {
    version: '3.1.1',
    date: '2026-12-06',
    title: t('Dialog is laid out as Apple lays out an alert.', 'Dialog, Apple\'ın bir uyarıyı dizdiği gibi diziliyor.'),
    changes: [
      {
        kind: 'improved',
        page: 'dialog',
        text: t(
          'The inside of the pane follows the Alerts page of Apple\'s Human Interface Guidelines, measured on its drawings: the title and the message 22 px in from the edge, the buttons 14 px, as 48 px capsules that share the row in one width with the main action trailing, and corners of 38 px that run with the buttons\' own. Three answers, or two whose words need more than half the row, stack with the main action on top and Cancel at the bottom (`stack` on the footer decides it yourself). The main action is Apple\'s blue, and `destructive` is now Apple\'s red in words on the soft button, for an answer that destroys what the visitor did not set out to destroy. An alert is narrower (20rem), `GlassDialogIcon` puts an icon over the title, and Command-Period closes the pane as Escape does. The trash example now confirms with the main action and offers "Don\'t ask again", and a new example asks with three answers.',
          'Panonun içi, Apple\'ın İnsan Arayüzü Yönergeleri\'ndeki Alerts sayfasını izliyor, çizimleri üzerinden ölçülerek: başlık ve mesaj kenardan 22 px, butonlar 14 px içeride; butonlar satırı eşit genişlikte paylaşan 48 px\'lik kapsüller, ana eylem sonda; 38 px\'lik köşeler de butonların köşeleriyle birlikte akıyor. Üç yanıt ya da sözcükleri satırın yarısından fazlasını isteyen iki yanıt, ana eylem en üstte ve Cancel en altta olacak biçimde alt alta diziliyor (footer\'daki `stack` bunu senin seçmeni sağlıyor). Ana eylem Apple\'ın mavisi; `destructive` artık ziyaretçinin yok etmeye niyetlenmediği bir şeyi yok eden yanıt için yumuşak buton üstünde Apple\'ın kırmızısıyla sözcükler. Uyarı daha dar (20rem), `GlassDialogIcon` başlığın üstüne bir ikon koyuyor ve Command-Nokta panoyu Escape gibi kapatıyor. Çöp örneği artık ana eylemle onaylıyor ve "Bir daha sorma" sunuyor; yeni bir örnek de üç yanıtla soruyor.',
        ),
      },
    ],
  },
  {
    version: '3.1.0',
    date: '2026-12-06',
    title: t('Input: a field whose clear button is a droplet of it.', 'Input: temizle düğmesi kendi damlası olan bir alan.'),
    changes: [
      {
        kind: 'new',
        page: 'input',
        text: t(
          'Input is a text field of frosted glass on UI SDK\'s Input. Type in it and its clear button pinches off its end as a droplet; press it and the text goes, the caret stays, and the droplet melts back in. Submit a value that fails its check and the field shakes while `GlassInputError` rises in under it as a pill, then goes up and out two seconds later: Lué Studio\'s contact form, frame for frame. It takes a Field\'s label, text or an icon around the value (`start`, `end`), three sizes, and every native input prop.',
          'Input, UI SDK\'nın Input\'u üzerinde buzlu camdan bir metin alanı. İçine yazınca temizle düğmesi ucundan bir damla olarak kopar; basınca yazı gider, imleç kalır ve damla geri erir. Kontrolden geçemeyen bir değer gönderilince alan sallanır, `GlassInputError` da altında bir hap olarak belirir ve iki saniye sonra yukarı çıkıp gider: kare kare Lué Studio\'nun iletişim formu. Bir Field\'ın etiketini, değerin etrafında metin ya da ikon (`start`, `end`), üç boyutu ve her yerel input prop\'unu alır.',
        ),
      },
    ],
  },
  {
    version: '3.0.22',
    date: '2026-12-06',
    title: t('Sweep plays the wave alone; on a phone the footer puts Resources beside Docs.', 'Sweep yalnız dalgayı oynatıyor; telefonda alt bilgi Kaynaklar\'ı Doküman\'ın yanına alıyor.'),
    changes: [
      {
        kind: 'removed',
        page: 'sweep',
        text: t(
          'The band is set aside as a look to choose, to come back later, made better: `look` is gone from `sweepPage` and from Action Button\'s `sweep`, and the example on the Sweep page no longer offers Wave and Band. What crosses the screen is the wave. The band still plays by itself where there is no WebGL2, and this site\'s theme switch keeps it.',
          'Bant, seçilecek bir görünüm olarak şimdilik kenara kondu; ileride daha iyi hâliyle dönecek: `look`, `sweepPage`\'den ve Action Button\'ın `sweep`\'inden kalktı; Sweep sayfasındaki örnek de artık Dalga ile Bant arasında seçtirmiyor. Ekrandan geçen şey dalga. Bant, WebGL2 olmayan yerde yine kendiliğinden oynuyor; bu sitenin tema düğmesi de onu koruyor.',
        ),
      },
      {
        kind: 'improved',
        text: t(
          'On a phone the footer no longer runs down one side: Resources sits beside Docs, and Components follows under them.',
          'Telefonda alt bilgi artık tek bir kenardan aşağı uzamıyor: Kaynaklar Doküman\'ın yanında duruyor, Bileşenler de onların altında.',
        ),
      },
    ],
  },
  {
    version: '3.0.21',
    date: '2026-12-06',
    title: t('The first sponsor: ThriveOnDev, at Gold.', 'İlk sponsor: ThriveOnDev, Altın kademede.'),
    changes: [
      {
        kind: 'new',
        text: t(
          'ThriveOnDev is Liquid Glass\'s first sponsor, at the Gold tier. Its logo now stands on the Sponsors page, in the sponsor panel beside every docs page on wide screens, at the end of a docs page where the panel is not shown, and in the README on GitHub. Thank you.',
          'ThriveOnDev, Liquid Glass\'ın ilk sponsoru, Altın kademede. Logosu artık Sponsorlar sayfasında, geniş ekranlarda her doküman sayfasının yanındaki sponsor panelinde, panelin görünmediği yerde doküman sayfasının sonunda ve GitHub\'daki README\'de duruyor. Teşekkürler.',
        ),
      },
    ],
  },
  {
    version: '3.0.20',
    date: '2026-12-05',
    title: t('An icon in a Button Group shows its word; the light on a Tabs lens fades all the way out.', 'Button Group\'taki bir ikon yazısını gösteriyor; Tabs merceğindeki ışık sonuna kadar sönüyor.'),
    changes: [
      {
        kind: 'fixed',
        page: 'tabs',
        text: t(
          'The soft light a lens takes as it lands no longer goes out in one step near its end. The lens was handed back to the flat highlight as soon as it had stopped moving, with some of the light still on it; it now stays until the light has faded.',
          'Merceğin yerine otururken aldığı yumuşak ışık artık sonuna doğru bir adımda kesilmiyor. Mercek, hareketi biter bitmez, üzerinde hâlâ ışık varken düz vurguya geri veriliyordu; artık ışık sönene kadar yerinde kalıyor.',
        ),
      },
      {
        kind: 'improved',
        page: 'button-group',
        text: t(
          'An icon item can show its word: give it `reveal="Back"` and, under the pointer or the keyboard\'s focus, the word comes in beside the icon while the body grows to it and the bodies beside it make room. It goes again after. The change is `GlassReveal` of `glass-layer.tsx`, which the header of a Toast list now uses too. In the first example Back and Snooze do it, and Archive and Report do on a phone, where they are icons.',
          'Bir ikon öğesi yazısını gösterebiliyor: `reveal="Back"` ver; imleç altında ya da klavye odağında yazı ikonun yanına gelir, gövde ona göre büyür ve yanındaki gövdeler yer açar. Sonra yine gider. Geçiş, `glass-layer.tsx` içindeki `GlassReveal`\'dır; bir Toast listesinin başlığı da artık onu kullanıyor. İlk örnekte Back ve Snooze bunu yapıyor; Archive ve Report da ikon oldukları telefonda.',
        ),
      },
      {
        kind: 'improved',
        page: 'toast',
        text: t(
          'The two buttons over an open list change between their word and their icon as a notification centre\'s do. The word and the icon lie one over the other at the button\'s leading edge and fade through each other while the button grows or shrinks to the one it shows, in 320 ms that begin as gently as they end. Before, what a button showed was built anew at every change, so it jumped to the other at once and only the padding moved.',
          'Açık listenin üstündeki iki buton, yazısı ile simgesi arasında bir bildirim merkezindeki gibi geçiyor. Yazı ile simge butonun baş kenarında üst üste duruyor ve buton gösterdiğinin genişliğine büyüyüp küçülürken birbirinin içinden solarak değişiyor: yumuşak başlayıp yumuşak biten 320 ms içinde. Önceden butonun gösterdiği her değişimde baştan kuruluyor, bu yüzden bir anda ötekine atlıyor ve yalnızca iç boşluk hareket ediyordu.',
        ),
      },
    ],
  },
  {
    version: '3.0.19',
    date: '2026-12-05',
    title: t('Slider, Switch and Checkbox no longer need three.js.', 'Slider, Switch ve Checkbox artık three.js istemiyor.'),
    changes: [
      {
        kind: 'improved',
        page: 'slider',
        text: t(
          'Slider, Switch and Checkbox are now drawn in plain WebGL2, as the rest of the kit is. Their renderer no longer needs `three`: the install adds only UI SDK, and a project that used `three` for nothing else can remove it. The picture is the same: the shader is the one three.js built out of the old code, kept statement for statement, and the old and the new renderer were compared pixel by pixel.',
          'Slider, Switch ve Checkbox artık kitin geri kalanı gibi düz WebGL2 ile çiziliyor. Çizicileri `three` paketini istemiyor: kurulum yalnızca UI SDK\'yı ekler, `three`\'yi başka bir şey için kullanmayan proje onu kaldırabilir. Görüntü aynı: gölgelendirici, three.js\'in eski koddan ürettiğinin satır satır korunmuş hâli; eski ve yeni çizici piksel piksel karşılaştırıldı.',
        ),
      },
      {
        kind: 'improved',
        page: 'switch',
        text: t(
          'Drawn in plain WebGL2 and without `three`, like Slider; it looks as it did.',
          'Slider gibi `three` olmadan, düz WebGL2 ile çiziliyor; görünüşü aynı.',
        ),
      },
      {
        kind: 'improved',
        page: 'checkbox',
        text: t(
          'Drawn in plain WebGL2 and without `three`, like Slider; it looks as it did.',
          'Slider gibi `three` olmadan, düz WebGL2 ile çiziliyor; görünüşü aynı.',
        ),
      },
    ],
  },
  {
    version: '3.0.18',
    date: '2026-12-05',
    title: t('Search loses its blue ring, the Action Button example is blue, and Toast\'s bottom example sits on the grid.', 'Search mavi halkasını bırakıyor, Action Button örneği mavi, Toast\'ın alttaki örneği ızgaranın üstünde.'),
    changes: [
      {
        kind: 'fixed',
        page: 'search',
        text: t(
          'The field no longer draws a blue ring around itself. The ring 3.0.16 added for the keyboard showed on every press as well, since a text field counts as focused by the keyboard however it was reached; the caret says where focus is, as before.',
          'Alan artık çevresine mavi bir halka çizmiyor. 3.0.16\'nın klavye için eklediği halka her basışta da görünüyordu, çünkü bir metin alanı nasıl gelinirse gelinsin klavyeyle odaklanmış sayılır; odağın nerede olduğunu eskisi gibi imleç söylüyor.',
        ),
      },
      {
        kind: 'improved',
        page: 'action-button',
        text: t(
          'The button of the first example is blue with white text, and what it sends across the page on a success is now the wave, in the same blue (`colors`), in place of the band.',
          'İlk örneğin butonu mavi, yazısı beyaz; başarıda sayfadan geçirdiği şey de artık bant değil, aynı mavide dalga (`colors`).',
        ),
      },
      {
        kind: 'improved',
        page: 'action-button',
        text: t(
          'The swell at the end of an action is lit: as the success lands the button takes the light of a press at its middle, which holds a moment and fades as it spreads. It is the engine\'s rule for every button that swells by itself (GlassLayer\'s `pulse`), so nothing is set for it.',
          'Bir eylemin sonundaki şişme artık ışıklı: başarı yerine otururken buton, ortasında bir basışın ışığını alıyor; ışık bir an kalıp yayılarak sönüyor. Kendi kendine şişen her buton için motorun kuralı bu (GlassLayer\'ın `pulse`\'ı), ayarlanacak bir şey yok.',
        ),
      },
      {
        kind: 'improved',
        page: 'slide-to-confirm',
        text: t(
          'The thumb is lit as the slide ends in success: where it swells with the check it takes the light of a press, and on a white thumb, which cannot get brighter, the light spills around it.',
          'Kaydırma başarıyla bittiğinde topuz ışık alıyor: onay işaretiyle şiştiği anda bir basışın ışığını alıyor; daha fazla parlayamayan beyaz topuzda ışık çevresine taşıyor.',
        ),
      },
      {
        kind: 'improved',
        text: t(
          'Glass that lands by itself is lit softly as it does, with the light of a choice: the lens of Tabs as it arrives on a tab, and an Accordion item as it opens. Nothing is set for it; menus and lists already light where they were pressed.',
          'Kendi kendine yerine oturan cam, otururken hafifçe ışık alıyor; bir seçimin ışığıyla: bir sekmeye varan Tabs merceği ve açılan Accordion öğesi. Ayarlanacak bir şey yok; menüler ve listeler zaten basıldıkları yerde ışıklanıyor.',
        ),
      },
      {
        kind: 'new',
        page: 'sweep',
        text: t(
          '`SWEEP.sink` (off by default, `tune: { sink: 1 }` for one turn): what was pressed goes in with the page once its sweep has begun, shrinking towards the point as the page beside it does, instead of being left as it is. A slide\'s pull before the sweep is not touched. The landing page\'s slide turns it on: its label, its spinner and its thumb are drawn in with the page. `SWEEP.beat` (ms, 0 by default) makes the blow wait once the work is done: what was pressed shows its success first, and the blow and the wave come as its light fades. The landing page waits 380 ms, and its slide is no longer kept in front of the wave (`under: null`): the wave crosses it as it crosses the page.',
          '`SWEEP.sink` (varsayılan olarak kapalı, tek bir dönüş için `tune: { sink: 1 }`): basılan şey, dönüşü başladıktan sonra olduğu gibi bırakılmak yerine sayfayla birlikte içeri çekilir; yanındaki sayfa gibi noktaya doğru küçülür. Dönüşten önceki kaydırma çekişine dokunulmaz. Ana sayfadaki kaydırma bunu açıyor: yazısı, dönen işareti ve topuzu sayfayla birlikte içeri çekiliyor. `SWEEP.beat` (ms, varsayılan 0) iş bittikten sonra vuruşu bekletir: basılan şey önce başarısını gösterir, vuruş ve dalga onun ışığı sönerken gelir. Ana sayfa 380 ms bekliyor; kaydırması da artık dalganın önünde tutulmuyor (`under: null`): dalga onun üstünden de sayfanın üstünden geçtiği gibi geçiyor.',
        ),
      },
      {
        kind: 'fixed',
        page: 'action-button',
        text: t(
          'A clear Action Button with `sweep` and `from: \'center\'` no longer stays a pill of the page\'s colour in the middle of the band: the ring crosses clear glass as it crosses the page, so its colour shows in the button too. A filled button is kept in front of the ring, as before. `sweepPage` takes `under: null` for the same.',
          '`sweep` ve `from: \'center\'` verilmiş berrak bir Action Button artık bandın ortasında sayfa renginde bir hap olarak kalmıyor: halka berrak camın üstünden de sayfanın üstünden geçtiği gibi geçiyor, rengi butonda da görünüyor. Dolu bir buton eskisi gibi halkanın önünde kalıyor. Aynısı için `sweepPage` `under: null` alıyor.',
        ),
      },
      {
        kind: 'improved',
        page: 'toast',
        text: t(
          'The Types and promises example sends its toasts to the bottom of the screen, at its end.',
          'Türler ve promise\'ler örneği bildirimlerini ekranın altına, sonuna gönderiyor.',
        ),
      },
      {
        kind: 'improved',
        page: 'toast',
        text: t(
          'The example with messages at the bottom of the screen no longer has fields of colour behind it: like the other examples on the page, it sits on the fine grid on the page\'s own colour, centred on the button.',
          'Ekranın altında mesajlar örneğinin arkasında artık renk alanları yok: sayfadaki öbür örnekler gibi, sayfanın kendi renginde, düğmeye ortalanmış ince ızgaranın üstünde duruyor.',
        ),
      },
      {
        kind: 'improved',
        text: t(
          'Docs: with the Quick switch on, the Code tab of that example shows `tempo="quick"` on its component, which is what to write to get the same speed. Off, the code is the file as it is. The Button page no longer has the switch: nothing in its first example changes.',
          'Dokümanlar: Hızlı anahtarı açıkken o örneğin Kod sekmesi bileşenin üstünde `tempo="quick"` gösteriyor; aynı hızı almak için yazılacak olan bu. Kapalıyken kod, dosyanın kendisi. Button sayfasında anahtar artık yok: ilk örneğinde değişen bir şey yok.',
        ),
      },
    ],
  },
  {
    version: '3.0.17',
    date: '2026-12-04',
    title: t('Glass asks the GPU only for the pixels it shows, and the first sweep is made ready ahead.', 'Cam GPU\'dan yalnızca gösterdiği pikselleri istiyor, ilk dönüş de önceden hazırlanıyor.'),
    changes: [
      {
        kind: 'improved',
        text: t(
          'Every glass asks the GPU only for the pixels it shows. A glass was drawn over the whole of its canvas, which is larger than the glass itself (room for its shadow, or the whole track of a thumb). The draw is now cut to the glass and its shadow, and only that part is copied to the screen. On the landing page\'s slide that is about a third of the canvas; on the docs pages, from a fifth of it to most of it by component. Glass that melts into another, droplets and a button\'s halo are drawn whole, as before, and so are Card and Search. Nothing on the screen changes: on every docs page, walked and pressed, each draw cut this way was drawn once more in full, and every pixel outside the cut was empty. This is the GPU\'s work, which slowing the processor does not slow: what it gives on a phone has to be seen on a phone.',
          'Her cam GPU\'dan yalnızca gösterdiği pikselleri istiyor. Cam, kendisinden büyük olan tuvalinin tamamına çiziliyordu (gölgesi için bırakılan pay, ya da bir topuzun bütün rayı). Çizim artık camın kendisiyle gölgesine kadar kesiliyor ve ekrana yalnızca o kısım kopyalanıyor. Ana sayfadaki kaydırmada bu, tuvalin yaklaşık üçte biri; doküman sayfalarında, bileşene göre, beşte birinden çoğuna kadar. Bir başkasına karışan cam, damlalar ve bir düğmenin halesi eskisi gibi bütün çiziliyor; Card ve Search de öyle. Ekranda hiçbir şey değişmiyor: gezilip basılan her doküman sayfasında, bu şekilde kesilen her çizim bir kez de bütün olarak çizildi ve kesimin dışındaki her piksel boş çıktı. Bu GPU\'nun işi; işlemciyi yavaşlatmak onu yavaşlatmıyor: telefonda ne kazandırdığı telefonda görülür.',
        ),
      },
      {
        kind: 'improved',
        page: 'sweep',
        text: t(
          'The page\'s lean (`pullPage`, `sweepPage`, a toast\'s arrival) is drawn only where it shows. While a slide has only just been taken, the lean moves nothing by as much as a fifth of a pixel, and the whole screen was filled with an empty picture on every frame: those frames are no longer drawn, and the others are cut to as far out as the lean reaches. Where it does not show, the shader no longer reads the page\'s picture. What the first sweep needs (the lean\'s shader and its picture of the page, the wave\'s shaders) is made ahead, while the page is idle: `warmSweep()`, which `pullPage` calls by itself `SWEEP.warm` ms after it is called. On a phone slowed six times, the first pull of the landing page\'s slide stopped twice, for 67 to 83 ms, with ten shaders compiled in the middle of it; it now compiles none, and each of the two stops is a single dropped frame. Frame by frame nothing changes: the old shader and the new gave the same pixels on every frame compared, a slide\'s pull, a toast\'s arrival and the theme switch among them.',
          'Sayfanın bükülmesi (`pullPage`, `sweepPage`, bir toast\'ın gelişi) yalnızca göründüğü yere çiziliyor. Kaydırma daha yeni tutulmuşken bükülme hiçbir şeyi pikselin beşte biri kadar bile oynatmaz; buna rağmen her karede bütün ekran boş bir resimle dolduruluyordu: o kareler artık çizilmiyor, öbürleri de bükülmenin vardığı yere kadar kesiliyor. Görünmediği yerde shader artık sayfanın resmini okumuyor. İlk dönüşün ihtiyaç duydukları (bükülmenin shader\'ı ve sayfa resmi, dalganın shader\'ları) sayfa boştayken önceden hazırlanıyor: `warmSweep()`; `pullPage` onu, çağrılmasından `SWEEP.warm` ms sonra kendisi çağırır. Altı kat yavaşlatılmış bir telefonda ana sayfadaki kaydırmanın ilk çekişi iki kez, 67 ile 83 ms arasında duruyordu; ortasında on shader derleniyordu. Artık hiç derlemiyor ve iki duruşun her biri tek bir kaçan kare. Kare kare hiçbir şey değişmiyor: eski shader ile yenisi, karşılaştırılan her karede aynı pikselleri verdi; bir kaydırmanın çekişi, bir toast\'ın gelişi ve tema düğmesi de bunların arasında.',
        ),
      },
    ],
  },
  {
    version: '3.0.16',
    date: '2026-12-04',
    title: t('Action Button says when it failed, Search shows its focus, and text clears its contrast.', 'Action Button başarısızlığı söylüyor, Search odağını gösteriyor, yazılar kontrastını tutturuyor.'),
    changes: [
      {
        kind: 'improved',
        page: 'action-button',
        text: t(
          'New `errorLabel`: after a failed action it takes the label\'s place until the next press, and screen readers hear it too. The failing example uses it, so a failure no longer passes in silence.',
          'Yeni `errorLabel`: başarısız bir eylemden sonra bir sonraki basışa dek etiketin yerini alır, ekran okuyucular da duyar. Başarısız örnek bunu kullanıyor; bir hata artık sessizce geçmiyor.',
        ),
      },
      {
        kind: 'fixed',
        page: 'search',
        text: t(
          'The field shows a focus ring when it is reached by the keyboard. Until now only the caret said where focus was.',
          'Alan, klavyeyle gelindiğinde bir odak halkası gösteriyor. Şimdiye dek odağın nerede olduğunu yalnızca imleç söylüyordu.',
        ),
      },
      {
        kind: 'fixed',
        page: 'tabs',
        text: t(
          'On a phone under 360px the first example takes the small size: its four large segments were cut off at both sides.',
          '360px\'ten dar bir telefonda ilk örnek küçük boyu kullanıyor: dört büyük bölümü iki yandan kesiliyordu.',
        ),
      },
      {
        kind: 'fixed',
        text: t(
          'Text that fell just short of 4.5:1 clears it: code comments in dark mode, the New, Improved and Fixed pills on a hovered or current row, faint text on the muted surface, and the grey captions of the examples on the light stage. The success label of the Sweep example is dark on its green, and the error toast in the Toast example says how to recover.',
          '4.5:1\'in az altında kalan yazılar artık onu geçiyor: koyu temada kod yorumları, üstüne gelinen ya da açık olan satırdaki Yeni, İyileştirildi ve Düzeltildi etiketleri, soluk yüzeydeki silik yazılar ve açık sahnedeki örneklerin gri açıklamaları. Sweep örneğinin başarı etiketi yeşilin üstünde koyu, Toast örneğindeki hata mesajı da nasıl düzeleceğini söylüyor.',
        ),
      },
      {
        kind: 'fixed',
        text: t(
          'Site: the section you are in is marked in the header by weight as well as colour; inline code wraps instead of running out of the changelog on a phone; a long table of contents scrolls inside its column; and on the docs index the name under each example no longer covers the example.',
          'Site: başlıkta bulunduğun bölüm yalnız renkle değil kalınlıkla da belli; satır içi kod telefonda sürüm notlarının dışına taşmak yerine alt satıra geçiyor; uzun bir içindekiler listesi kendi sütununda kayıyor; doküman girişinde de her örneğin altındaki ad artık örneğin üstüne binmiyor.',
        ),
      },
    ],
  },
  {
    version: '3.0.14',
    date: '2026-12-04',
    title: t('The theme switch turns with fewer dropped frames.', 'Tema düğmesi daha az kare kaçırarak dönüyor.'),
    changes: [
      {
        kind: 'improved',
        text: t(
          'The theme switch in the header swaps the colours without working out the style of the whole page a second time. It held every transition off with a stylesheet while the theme changed, and taking that stylesheet away again, two frames into the turn, made the browser restyle every element on the page: on the docs index, about 5,700 of them, for about 100 ms on a phone slowed six times. The transitions the swap starts are now finished as soon as they are made, before a frame is drawn. There, the swap drops 2 frames where it dropped 3, on every press (in both languages); on lighter pages, such as the landing page, it drops as many as before, and the frame the colours change in can last a refresh or two longer. Nothing on the screen changes, frame by frame.',
          'Başlıktaki tema düğmesi renkleri, sayfanın tamamının stilini ikinci kez hesaplatmadan değiştiriyor. Tema değişirken bütün geçişleri bir stil sayfasıyla durduruyordu; dönüşün iki karesi sonra o stil sayfasının kaldırılması, tarayıcıya sayfadaki her öğenin stilini yeniden hesaplatıyordu: belgeler ana sayfasında yaklaşık 5.700 öğe, altı kat yavaşlatılmış bir telefonda yaklaşık 100 ms. Değişimin başlattığı geçişler artık başladıkları anda, bir kare çizilmeden bitiriliyor. Orada renk değişimi her basışta 3 yerine 2 kare kaçırıyor (iki dilde de); açılış sayfası gibi daha hafif sayfalarda eskisi kadar kare kaçırıyor, renklerin değiştiği kare ise bir iki yenileme süresi uzayabiliyor. Ekranda, kare kare, hiçbir şey değişmiyor.',
        ),
      },
    ],
  },
  {
    version: '3.0.13',
    date: '2026-12-04',
    title: t('Slide to Confirm: while the thumb moves, only the part of the track the glass reads is sent to the GPU.', 'Slide to Confirm: topuz hareket ederken GPU\'ya rayın yalnızca camın okuduğu kısmı gidiyor.'),
    changes: [
      {
        kind: 'improved',
        page: 'slide-to-confirm',
        text: t(
          'While the thumb moves, the glass sends the GPU only the part of the track\'s picture it can read: what lies under the thumb, as far as it bends and blurs it. Until now the whole picture went up on every frame. On the landing page\'s slide, pulled on a phone slowed six times, the picture sent during a pull went from about 212 MB to about 82 MB, in as many uploads. Nothing on the screen changes, frame by frame, and every other glass is drawn as before: the engine does this only for glass that asks for it, as the slide now does.',
          'Topuz hareket ederken cam, rayın resminden GPU\'ya yalnızca okuyabildiği kısmı gönderiyor: topuzun altında kalanı, büktüğü ve bulanıklaştırdığı yere kadar. Şimdiye dek her karede resmin tamamı gidiyordu. Altı kat yavaşlatılmış bir telefonda ana sayfadaki kaydırma çekilirken gönderilen resim, aynı sayıda yüklemede, yaklaşık 212 MB\'tan 82 MB\'a indi. Ekranda, kare kare, hiçbir şey değişmiyor; öbür camların hepsi eskisi gibi çiziliyor: motor bunu yalnızca isteyen cam için yapıyor, kaydırmanın artık yaptığı gibi.',
        ),
      },
    ],
  },
  {
    version: '3.0.12',
    date: '2026-12-04',
    title: t('Checkbox no longer leaves a white dot behind when it is unchecked.', 'Checkbox işareti kaldırılınca artık arkasında beyaz bir nokta bırakmıyor.'),
    changes: [
      {
        kind: 'fixed',
        page: 'checkbox',
        text: t(
          'Unchecked, the box no longer keeps a small white dot where the check began: the mark is drawn inside the box\'s clip and not at all once it has faded out. Thanks to Axyl1410 for the fix.',
          'İşareti kaldırılan kutu, onay işaretinin başladığı yerde artık küçük beyaz bir nokta tutmuyor: işaret kutunun kırpmasının içinde çiziliyor, söndükten sonra hiç çizilmiyor. Düzeltme için Axyl1410\'a teşekkürler.',
        ),
      },
    ],
  },
  {
    version: '3.0.11',
    date: '2026-12-04',
    title: t('Sweep: what the page does not show is not looked at.', 'Sweep: sayfanın göstermediğine bakılmıyor.'),
    changes: [
      {
        kind: 'improved',
        page: 'sweep',
        text: t(
          'When a sweep looks for the page\'s own view transition names, as the turn starts and once the new page is there, it no longer goes inside an element that is not displayed: nothing in it is in the transition, whatever its name, and the browser had to work out a style for each of its elements, one by one, while the screen stood still. On a phone that is the docs\' sidebar and their table of contents. Turning the landing page to the docs on a phone, 340 of 2,173 style lookups are gone, and the sweep\'s search for names takes a fifth to a half of the time it did (about 15 ms to 3–6 ms on a phone slowed six times, with the profiler on). The whole frozen frame is a few hundred milliseconds, so this is within its noise. Nothing on the screen changes, frame by frame.',
          'Sweep, dönüş başlarken ve yeni sayfa geldiğinde sayfanın kendi view transition adlarını ararken artık görüntülenmeyen bir öğenin içine girmiyor: adı ne olursa olsun, içindeki hiçbir şey geçişte yer almıyor, ama tarayıcı ekran dururken oradaki her öğenin stilini tek tek hesaplamak zorunda kalıyordu. Telefonda bunlar dokümanların kenar çubuğu ve içindekiler tablosu. Telefonda ana sayfadan dokümanlara dönerken 2.173 stil sorgusundan 340\'ı kalktı; Sweep\'in ad araması eskisinin beşte biri ile yarısı arasında bir sürede bitiyor (altı kat yavaşlatılmış bir telefonda, profiler açıkken yaklaşık 15 ms\'den 3–6 ms\'ye). Donmuş karenin tamamı birkaç yüz milisaniye olduğundan bu, onun gürültüsü içinde kalıyor. Ekranda, kare kare, hiçbir şey değişmiyor.',
        ),
      },
    ],
  },
  {
    version: '3.0.10',
    date: '2026-12-04',
    title: t('Slide to Confirm: one picture of the track a frame while the thumb moves.', 'Slide to Confirm: topuz hareket ederken her karede rayın tek resmi.'),
    changes: [
      {
        kind: 'improved',
        page: 'slide-to-confirm',
        text: t(
          'While the clear thumb moves over a shimmering label, the glass takes one picture of the track a frame where it took two. The band of light is painted into that picture by hand, cut from a picture of the lit label, and that picture of the lit label was taken again on every frame, though the lit label never changes: only the band moves over it. It is now taken once and kept, and taken again only when the label\'s size, text, colour or font, the page\'s language or the theme changes, or a font loads. On the landing page\'s slide, pulled on a phone slowed six times, the pictures taken during a pull went from about 185 to about 110. Nothing on the screen changes, frame by frame.',
          'Berrak topuz ışıldayan bir etiketin üstünde hareket ederken cam, her karede rayın iki yerine tek bir resmini alıyor. Işık bandı o resme elle çiziliyor, aydınlık etiketin bir resminden kesilerek; aydınlık etiketin o resmi her karede yeniden alınıyordu, oysa aydınlık etiket hiç değişmiyor, üstünden yalnızca bant geçiyor. Artık bir kez alınıp saklanıyor; yalnızca etiketin boyu, yazısı, rengi ya da yazı tipi, sayfanın dili veya tema değiştiğinde ya da bir yazı tipi yüklendiğinde yeniden alınıyor. Altı kat yavaşlatılmış bir telefonda ana sayfadaki kaydırma çekilirken alınan resimler yaklaşık 185\'ten 110\'a indi. Ekranda, kare kare, hiçbir şey değişmiyor.',
        ),
      },
    ],
  },
  {
    version: '3.0.9',
    date: '2026-12-04',
    title: t('A Quick speed on Emil Kowalski\'s timings, to pick on every page that has it; keys skip the motion and a second finger changes nothing.', 'Emil Kowalski\'nin sürelerinde bir Hızlı seçeneği, olan her sayfada seçilebiliyor; tuşlar hareketi atlıyor, ikinci parmak hiçbir şeyi değiştirmiyor.'),
    changes: [
      {
        kind: 'improved',
        page: 'popover',
        also: ['button', 'button-group', 'select', 'dropdown-menu', 'menu', 'search', 'accordion', 'action-button'],
        text: t(
          'A `tempo` prop: `quick` plays the same motion on Emil Kowalski\'s timings, `default` (left out) the speed each glass was made with. Select, Dropdown Menu, Popover, Menu and Search open in 250 ms and close in 200; Accordion\'s card opens in 300 ms and closes in 250; a changing label in Button and Button Group comes in over 250 ms on a strong ease-out. `setGlassTempo(\'quick\')` sets it for the whole page, and a prop on one component wins over it. Each of these pages has a Default / Quick switch over its preview. Dialog and Action Button have no switch: they keep Emil Kowalski\'s way by default (the dialog\'s ease-out exit; the action button\'s label and check coming in over 250 ms on a strong ease-out, its swell after a success held that much shorter).',
          'Bir `tempo` prop\'u: `quick` aynı hareketi Emil Kowalski\'nin süreleriyle oynuyor, `default` (verilmezse) her camın yapıldığı hızla. Select, Dropdown Menu, Popover, Menu ve Search 250 ms\'de açılıp 200 ms\'de kapanıyor; Accordion\'ın kartı 300 ms\'de açılıp 250 ms\'de kapanıyor; Button ve Button Group\'ta değişen bir etiket güçlü bir ease-out ile 250 ms\'de geliyor. `setGlassTempo(\'quick\')` bunu bütün sayfa için ayarlıyor, tek bir bileşendeki prop onu geçiyor. Bu sayfaların her birinde önizlemenin üstünde Varsayılan / Hızlı seçimi var. Dialog ve Action Button\'da seçim yok: varsayılan olarak Emil Kowalski\'nin yolunda kalıyorlar (dialog\'un ease-out çıkışı; action button\'ın etiketi ve onay işareti güçlü bir ease-out ile 250 ms\'de geliyor, başarıdan sonraki şişkinliği de o kadar kısa sürüyor).',
        ),
      },
      {
        kind: 'improved',
        page: 'action-button',
        text: t(
          '`sweep` takes `tune`, numbers of `SWEEP` for that button\'s turn alone, as `sweepPage` does. The example plays the band from under the button (`look: \'band\'`, `from: \'center\'`) with the kit\'s settings, its palette turned orange.',
          '`sweep` artık `sweepPage` gibi `tune` da alıyor: yalnız o butonun çevirişi için `SWEEP` sayıları. Örnek, bandı butonun altından (`look: \'band\'`, `from: \'center\'`) kitin ayarlarıyla, paleti turuncuya çevrilmiş olarak oynatıyor.',
        ),
      },
      {
        kind: 'improved',
        page: 'menu',
        text: t(
          'By default the glass opens and closes at Popover\'s time: in place about 590 ms after the press and back in 420 ms after the close (`MENU.open` 0.94, `close` 0.56; Glass HQ\'s 0.42 and 0.32 took about 260 and 240, quicker than any other surface).',
          'Cam varsayılan olarak Popover\'ın süresinde açılıp kapanıyor: basıştan yaklaşık 590 ms sonra yerinde, kapatmadan 420 ms sonra içeride (`MENU.open` 0.94, `close` 0.56; Glass HQ\'nin 0.42 ve 0.32\'si yaklaşık 260 ve 240 ms sürüyordu, öbür yüzeylerin hepsinden hızlı).',
        ),
      },
      {
        kind: 'improved',
        text: t(
          'Select, Dropdown Menu, Popover and Menu open and shut at once from the keyboard (Enter, Space, an arrow, Escape, a choice made with Enter): a key is pressed many times a day, and motion would only make it feel slow. A pointer keeps the whole motion. Moving through a list with the arrows, the highlight is where focus is on the same frame, with no fade behind it.',
          'Select, Dropdown Menu, Popover ve Menu klavyeyle (Enter, Space, bir ok, Escape, Enter ile yapılan bir seçim) anında açılıp kapanıyor: bir tuşa günde defalarca basılır ve hareket onu yalnızca yavaş hissettirir. İmleç bütün hareketi koruyor. Oklarla listede gezerken vurgu, arkasında bir geçiş olmadan, odakla aynı karede.',
        ),
      },
      {
        kind: 'improved',
        page: 'tabs',
        text: t(
          'Chosen with an arrow key, the lens is on the new option at once instead of travelling to it. A press or a drag keeps the travel. A second finger on the options no longer moves the lens or chooses for the first.',
          'Ok tuşuyla seçilince mercek, oraya yolculuk etmek yerine anında yeni seçenekte. Basma ve sürükleme yolculuğu koruyor. Seçeneklerin üstündeki ikinci bir parmak artık merceği oynatmıyor, ilkinin yerine seçim yapmıyor.',
        ),
      },
      {
        kind: 'improved',
        page: 'search',
        text: t(
          'Once open, the field takes a new count of results at once: typing no longer makes it glide under every key. The height is written on the engine\'s frame, so the glass is never a frame behind it. The results no longer scroll the page once they reach their end.',
          'Alan açıkken yeni bir sonuç sayısını anında alıyor: yazarken artık her tuşta kaymıyor. Boy motorun karesinde yazılıyor; cam ondan hiç bir kare geride kalmıyor. Sonuçlar sona varınca artık sayfayı kaydırmıyor.',
        ),
      },
      {
        kind: 'improved',
        page: 'slide-to-confirm',
        text: t(
          'A flick confirms: let go past halfway while the thumb still moves forward at 0.6 px per ms or more, and it confirms as if dragged to the end. A second finger no longer grabs the thumb, and lifting it no longer ends the drag.',
          'Fırlatma da onaylıyor: başparmak hâlâ ms başına 0,6 px ya da daha hızlı ileri giderken yolun yarısını geçip bırakınca, sona kadar sürüklenmiş gibi onaylıyor. İkinci bir parmak artık başparmağı yakalamıyor, kalkınca da sürüklemeyi bitirmiyor.',
        ),
      },
      {
        kind: 'improved',
        page: 'switch',
        text: t(
          'A flick toggles it whichever side the knob is on, and a touch the browser takes for a scroll toggles nothing. A second finger no longer restarts the drag.',
          'Fırlatma, topuz hangi taraftaysa onu çeviriyor; tarayıcının kaydırma sandığı bir dokunuş hiçbir şeyi çevirmiyor. İkinci bir parmak artık sürüklemeyi baştan başlatmıyor.',
        ),
      },
      {
        kind: 'improved',
        page: 'switch',
        text: t(
          'On the docs, the Speed choice above the previews is this switch, orange while Quick is on.',
          'Dokümanlarda ön izlemelerin üstündeki Hız seçimi de bu switch: Hızlı açıkken turuncu.',
        ),
      },
      {
        kind: 'improved',
        page: 'slider',
        text: t(
          'A vertical swipe that starts on the slider scrolls the page again, and leaves the value as it found it. A second finger no longer makes the value jump.',
          'Slider\'ın üstünde başlayan dikey bir kaydırma yeniden sayfayı kaydırıyor ve değeri bulduğu gibi bırakıyor. İkinci bir parmak artık değeri zıplatmıyor.',
        ),
      },
      {
        kind: 'improved',
        page: 'button',
        text: t(
          'Under reduced motion a change fades over 150 ms instead of jumping, and a loading spinner breathes instead of standing still.',
          'Azaltılmış harekette değişim zıplamak yerine 150 ms\'de saydamlaşarak geliyor, yükleme simgesi durmak yerine yavaşça yanıp sönüyor.',
        ),
      },
      {
        kind: 'fixed',
        page: 'dialog',
        text: t(
          'The pane leaves on a strong ease-out instead of an ease-in, so it answers the close at once; still 150 ms.',
          'Panel artık ease-in yerine güçlü bir ease-out ile çıkıyor; kapatmaya anında karşılık veriyor. Süre yine 150 ms.',
        ),
      },
      {
        kind: 'improved',
        page: 'menu',
        text: t(
          'A submenu grows out of the item that opened it instead of its own middle, and leaves in 100 ms (150 in).',
          'Alt menü kendi ortasından değil, onu açan öğeden büyüyor ve 100 ms\'de çıkıyor (girişte 150).',
        ),
      },
      {
        kind: 'improved',
        page: 'toast',
        text: t(
          'A toast swiped away carries on at the speed of the finger instead of stopping for a moment and speeding up again (the drawer curve, not an ease-in).',
          'Kaydırılarak atılan bir bildirim, bir an durup yeniden hızlanmak yerine parmağın hızıyla devam ediyor (ease-in değil, çekmece eğrisi).',
        ),
      },
      {
        kind: 'improved',
        text: t(
          'A surface that opens writes its list\'s place, size, cut and focus on the list itself, as properties that are not inherited: a frame of its motion restyles the list alone, not every item and label inside it. The kit\'s glass no longer flashes grey on a tap, and the close buttons of Popover, Dialog and Toast keep still under reduced motion.',
          'Açılan bir yüzey, listesinin yerini, boyunu, kesimini ve netliğini kalıtılmayan özellikler olarak listenin kendisine yazıyor: hareketinin bir karesi yalnızca listeyi yeniden stilliyor, içindeki her öğeyi ve etiketi değil. Kitin camı dokununca artık gri yanıp sönmüyor; Popover, Dialog ve Toast\'ın düğmeleri azaltılmış harekette küçülmüyor.',
        ),
      },
    ],
  },
  {
    version: '3.0.7',
    date: '2026-12-03',
    title: t('Toast: the frost behind the list\'s header has no edge.', 'Toast: listenin başlığının arkasındaki buzun kenarı yok.'),
    changes: [
      {
        kind: 'improved',
        page: 'toast',
        text: t(
          'The row under an open list\'s header no longer frosts the page in a pill with round ends, which stood behind the name like a card. Its frost grows instead: from nothing 40 px past the row on either side (never past the edge of the screen: it is cut there) and 50 px above it, to twice the toasts\' blur (`blur`) 143 px in from the sides and 120 px in from the top, and it ends 40 px under the row, under the first toast. It is four layers of backdrop blur, each more blurred than the one before it, so the page goes soft gradually instead of a blurred page fading in over a sharp one. The name and the buttons stay where they were, and the name takes the tone of the toasts\' glass. The row draws no glass of its own any more: one canvas and its pictures of the page fewer while a list is open.',
          'Açık bir listenin başlığının altındaki satır, sayfayı artık uçları yuvarlak bir hap biçiminde buzlamıyor; o hap adın arkasında bir kart gibi duruyordu. Buz artık kademeli: satırın iki yanında 40 px (ekranın kenarını hiç geçmeden: orada kesiliyor), üstünde 50 px dışarıda hiçten başlıyor; yanlardan 143 px, üstten 120 px içeride bildirimlerin bulanıklığının (`blur`) iki katına varıyor ve satırın 40 px altında, ilk bildirimin altında bitiyor. Bunu, her biri bir öncekinden daha bulanık dört backdrop blur katmanı yapıyor; böylece keskin bir sayfanın üstünde bulanık bir sayfa belirmiyor, sayfa yavaş yavaş yumuşuyor. Ad ve butonlar yerinde kalıyor, ad bildirimlerin camının tonunu alıyor. Satır artık kendi camını çizmiyor: liste açıkken bir tuval ve onun sayfa resimleri eksik.',
        ),
      },
      {
        kind: 'improved',
        page: 'toast',
        text: t(
          'The page leans in for a toast with a wider ring of blur around the place the toast will stand: 40 px of blur where it had 16 (`ARRIVE.haze`, tuned in the lab with the rest of the arrival). It is the toast\'s own: Sweep\'s lean, the landing page\'s slide and the theme switch keep 16.',
          'Sayfa bir bildirim için içe bükülürken, bildirimin duracağı yerin etrafındaki bulanıklık halkası daha geniş: 16 yerine 40 px bulanıklık (`ARRIVE.haze`, gelişin geri kalanıyla birlikte lab\'de ayarlandı). Bu yalnız bildirimin: Sweep\'in bükülmesi, ana sayfadaki kaydırma ve tema düğmesi 16\'da kalıyor.',
        ),
      },
    ],
  },
  {
    version: '3.0.6',
    date: '2026-12-03',
    title: t('Sweep: the turn weighs less on the new page.', 'Sweep: dönüş yeni sayfaya daha az yük bindiriyor.'),
    changes: [
      {
        kind: 'improved',
        page: 'sweep',
        text: t(
          'While a sweep turns the page, the page\'s own view transition names are held off element by element: the elements that carry one are found as the turn starts and once the new page is there, and marked `data-sweep-unnamed`. A rule on every element did it before, and every element\'s style paid for it, the new page\'s too, while the browser held the screen still to put it up. On a phone slowed six times the frame the screen stands still in, between the blow and the wave, is about 80 ms shorter. Nothing on the screen changes, frame by frame.',
          'Sweep sayfayı döndürürken sayfanın kendi view transition adları artık öğe öğe kapatılıyor: ad taşıyan öğeler dönüş başlarken ve yeni sayfa geldiğinde bulunup `data-sweep-unnamed` ile işaretleniyor. Önceden bunu her öğeye yazılan bir kural yapıyordu ve bedelini, tarayıcı yeni sayfayı ekrana koymak için ekranı dondururken yeni sayfanınki de dahil her öğenin stili ödüyordu. Altı kat yavaşlatılmış bir telefonda, vuruşla dalga arasında ekranın durduğu kare yaklaşık 80 ms kısaldı. Ekranda, kare kare, hiçbir şey değişmiyor.',
        ),
      },
      {
        kind: 'improved',
        text: t(
          'When the landing page\'s slide opens the docs index, only the tiles on the screen put their demo up while the sweep turns the page; the others come one at a time, from the top, once the wave is over and the browser is idle, or as soon as they come within a screen of the view, never before the tiles above them. Before, every demo was put up inside the view transition, and the wave dropped frames while the new page settled. On a phone slowed six times the screen stands still about 60% shorter between the blow and the wave, and the wave runs without a late frame (16 to 20 before). Opened any other way, the page puts every demo up at once, as before.',
          'Ana sayfadaki kaydırıcı doküman ana sayfasını açtığında, sweep sayfayı döndürürken yalnızca ekrandaki karoların demoları kuruluyor; diğerleri dalga bitip tarayıcı boşa çıkınca yukarıdan aşağı birer birer, ya da görünüme bir ekran yaklaştıkları anda geliyor, hiçbiri üstündeki karolardan önce değil. Önceden bütün demolar view transition\'ın içinde kuruluyordu ve yeni sayfa yerleşirken dalga kare atlıyordu. Altı kat yavaşlatılmış bir telefonda vuruşla dalga arasında ekranın durduğu süre yaklaşık %60 kısaldı ve dalga artık hiç geç kare vermeden akıyor (önceden 16-20). Sayfa başka bir yoldan açıldığında bütün demolar eskisi gibi hemen kuruluyor.',
        ),
      },
    ],
  },
  {
    version: '3.0.5',
    date: '2026-12-03',
    title: t('The landing page: the slide pulls no colour behind it.', 'Ana sayfa: kaydırma arkasında renk sürüklemiyor.'),
    changes: [
      {
        kind: 'improved',
        text: t(
          'The slide on the landing page no longer pulls a blue fill behind its thumb: the track stays bare and the glass bends the label as it passes. It is `fill={false}` of Slide to Confirm; the success still takes its colour.',
          'Ana sayfadaki kaydırma artık topuzunun ardında mavi bir dolgu sürüklemiyor: ray çıplak kalıyor, cam üzerinden geçtiği yazıyı büküyor. Bu, Slide to Confirm\'ün `fill={false}` ayarı; başarı anı rengini yine alıyor.',
        ),
      },
    ],
  },
  {
    version: '3.0.4',
    date: '2026-12-03',
    title: t('Sweep: the page turns behind a wave.', 'Sweep: sayfa bir dalganın ardında dönüyor.'),
    changes: [
      {
        kind: 'improved',
        page: 'button',
        text: t(
          'A label or an icon that changes inside a glass button now changes as it does in Action Button: plain text comes in letter by letter, each letter out of a blur and the dark, and an icon rises in as one piece out of a soft blur. Button and Button Group do it by themselves (Save → Saved needs nothing from you); nothing plays for what was there from the start, or under reduced motion. It is `GlassSwap` of `glass-layer.tsx`, exported for a changing label of your own inside glass.',
          'Cam bir butonun içinde değişen yazı ya da ikon artık Action Button\'daki gibi değişiyor: düz yazı harf harf, her harf bulanıklıktan ve karanlıktan çıkarak geliyor; ikon tek parça halinde yumuşak bir bulanıklıktan yükseliyor. Button ve Button Group bunu kendiliğinden yapıyor (Kaydet → Kaydedildi için senin bir şey yapman gerekmiyor); baştan beri orada olan şey için ve hareketi azalt açıkken hiçbir şey oynamıyor. Bu, `glass-layer.tsx` içindeki `GlassSwap`; cam içinde değişen kendi etiketin için dışa açık.',
        ),
      },
      {
        kind: 'improved',
        page: 'sweep',
        text: t(
          'What crosses the screen once the page has been struck is now a wave: it bends and blurs the page along its front, throws particles ahead and leaves its colour on the edges of the screen, and the new page is live right behind it. It is Jakub Antalik\'s Distortion Waves (libraries.dev/waves, MIT), its timeline and shader taken whole into the kit as `glass-wave-model.ts` and `glass-wave-renderer.ts`. Every `sweepPage` call plays it, `from` any side or `center` and in your `colors`, and so do Action Button\'s `sweep` and the slide on this site\'s landing page; the lean and the blow before it are as they were. The wave\'s own numbers go in `SWEEP.wave`. The band that came before is still there, in the kit\'s palette, in Mono or in any colours of yours: `look: \'band\'` on a call (or `SWEEP.look` for the whole app, and on Action Button\'s `sweep`), and the example on the Sweep page plays both. It plays by itself where there is no WebGL2. This site\'s theme switch keeps the band. The example at the top of the Sweep page is now an Action Button with `sweep`: the wave opens from under the button, which swells and turns green as its success lands.',
          'Sayfa vurulduktan sonra ekrandan geçen şey artık bir dalga: cephesi boyunca sayfayı büküyor ve bulandırıyor, önüne parçacıklar saçıyor, rengini ekranın kenarlarında bırakıyor; yeni sayfa hemen ardında canlı duruyor. Bu, Jakub Antalik\'in Distortion Waves\'i (libraries.dev/waves, MIT); zaman çizelgesi ve shader\'ı `glass-wave-model.ts` ve `glass-wave-renderer.ts` olarak olduğu gibi kite alındı. Her `sweepPage` çağrısı onu oynatıyor (`from` hangi kenar ya da `center` olursa olsun, senin `colors` renklerinle); Action Button\'ın `sweep`\'i ve bu sitenin ana sayfasındaki kaydırma da öyle. Ondan önceki bükülme ve vuruş eskisi gibi. Dalganın kendi sayıları `SWEEP.wave` içine yazılır. Önceki bant yerinde duruyor; kitin paletiyle, Mono ile ya da kendi renklerinle: bir çağrıda `look: \'band\'` (bütün uygulama için `SWEEP.look`, Action Button\'ın `sweep`\'inde de var); Sweep sayfasındaki örnek ikisini de oynatıyor. WebGL2 olmayan yerde kendiliğinden oynuyor. Bu sitenin tema düğmesi bandı koruyor. Sweep sayfasının başındaki örnek artık `sweep` verilmiş bir Action Button: dalga butonun altından açılıyor, buton da başarısı gelirken kabarıp yeşile dönüyor.',
        ),
      },
    ],
  },
  {
    version: '3.0.3',
    date: '2026-12-03',
    title: t('Slide to Confirm: the end confirms by itself.', 'Slide to Confirm: son kendiliğinden onaylar.'),
    changes: [
      {
        kind: 'fixed',
        page: 'slide-to-confirm',
        text: t(
          'A thumb carried to the end of the track now confirms there, without waiting for the finger to lift. On some devices a touch that reached the end never sent its release, and the slide, this site\'s landing page among them, stayed at the end unconfirmed. Letting go past `threshold` confirms as before. The track no longer stretches past its end under a finger.',
          'Rayın sonuna kadar götürülen topuz artık orada onaylanıyor; parmağın kalkmasını beklemiyor. Bazı cihazlarda sona varan dokunuş bırakıldığını hiç bildirmiyor, kaydırma da (bu sitenin ana sayfasındaki dahil) onaylanmadan sonda kalıyordu. `threshold` geçildikten sonra bırakmak eskisi gibi onaylar. Ray artık parmağın altında sonunun ötesine uzamıyor.',
        ),
      },
    ],
  },
  {
    version: '3.0.2',
    date: '2026-12-03',
    title: t('The landing page: its turn moves as it did before.', 'Ana sayfa: dönüşü eskisi gibi hareket ediyor.'),
    changes: [
      {
        kind: 'improved',
        text: t(
          'The ring that the landing page\'s slide ends in moves as it did in 3.0.0 again: a narrow colour on the edges of the screen that goes sooner, the band and the ripple as the kit has them. It keeps the kit\'s own palette.',
          'Ana sayfadaki kaydırmanın bittiği halka yine 3.0.0\'daki gibi hareket ediyor: ekranın kenarlarında daha dar ve daha çabuk giden bir renk, bant ve dalga kitteki gibi. Kitin kendi paletini koruyor.',
        ),
      },
      {
        kind: 'fixed',
        text: t(
          'Sweep: a ring that opens from a slide no longer leaves the shape of the slide\'s track clear of its colour. The track has drawn in around the thumb by then, so the ring comes out from under the thumb alone.',
          'Sweep: bir kaydırmadan açılan halka artık kaydırmanın rayının şeklini renginin dışında bırakmıyor. Ray o sırada tutamağın çevresine toplanmış olduğu için halka yalnızca tutamağın altından çıkıyor.',
        ),
      },
    ],
  },
  {
    version: '3.0.1',
    date: '2026-12-03',
    title: t('The landing page: its turn in the kit\'s own colours.', 'Ana sayfa: dönüşü kitin kendi renklerinde.'),
    changes: [
      {
        kind: 'improved',
        text: t(
          'The ring that the landing page\'s slide ends in is drawn in the kit\'s own palette now, not in four colours of the page\'s own. Its colour reaches further in from the edges of the screen and stays there longer, its band is tighter and brighter, and the ripple out of the slide runs longer.',
          'Ana sayfadaki kaydırmanın bittiği halka artık sayfanın kendi dört rengiyle değil, kitin kendi paletiyle çiziliyor. Rengi ekranın kenarlarından daha içeri giriyor ve orada daha uzun kalıyor, bandı daha dar ve daha parlak, kaydırmadan yayılan dalga da daha uzun sürüyor.',
        ),
      },
    ],
  },
  {
    version: '3.0.0',
    date: '2026-12-03',
    title: t('Sweep: a page turns behind a band of colour.', 'Sweep: sayfa bir renk bandının ardında dönüyor.'),
    changes: [
      {
        kind: 'new',
        page: 'sweep',
        text: t(
          'Sweep is the turn of this site\'s landing page, now yours: `sweepPage()` in `glass-sweep.ts`. The page leans in while the work runs and is struck further in when it is done; a band of colour crosses the screen, and the next page is there behind it. You choose where the band comes from (`from`: a side of the screen, or `center`, a ring from under the control) and what it is coloured with (`colors`: four of your own, or the kit\'s palette), for one call or for the whole app on `SWEEP`. The page leans in towards the place the band comes from, so the bend and the light are one thing. A band given colours is a front with a wake: a pale line at the front, the brightest colour right behind it, a wake that deepens towards where it came from, and specks of light in it; the four are read from the back of the wake to its front (deep, vivid, light, pale), and `SWEEP.wake = 0` makes it a crest like the palette\'s. The docs page has both to try: choose a side, start from one of six sets of colours or change each of the four, play, and copy the call. `pullPage()` lets the page lean in while a Slide to Confirm is still being pulled. What was pressed takes no second press until the turn is over. It needs no package, brings its own CSS, and plays nothing under reduced motion, without WebGL or without view transitions.',
          'Sweep bu sitenin ana sayfasındaki dönüş; artık senin: `glass-sweep.ts` içindeki `sweepPage()`. İş sürerken sayfa içe bükülür, iş bitince bir vuruşla daha da içe oturur; ekrandan bir renk bandı geçer ve sıradaki sayfa onun ardında durur. Bandın nereden geleceğini (`from`: ekranın bir kenarı ya da `center`, kontrolün altından açılan bir halka) ve renklerini (`colors`: kendi dört rengin ya da kitin paleti) sen seçersin; tek bir çağrı için ya da `SWEEP` üzerinde bütün uygulama için. Sayfa bandın geldiği yere doğru bükülür: bükülme ile ışık aynı yerden gelir. Renk verilen bant, ardında iz bırakan bir cephedir: önde soluk bir çizgi, hemen ardında en parlak renk, geldiği yere doğru koyulaşan bir iz ve içinde ışık noktaları; dört renk izin gerisinden önüne doğru okunur (koyu, canlı, açık, soluk), `SWEEP.wake = 0` ise onu paletinki gibi bir tepe yapar. Doküman sayfasında ikisi de denenebiliyor: bir kenar seç, altı renk takımından biriyle başla ya da dört rengin her birini değiştir, oynat ve çağrıyı kopyala. `pullPage()`, bir Slide to Confirm daha çekilirken sayfanın bükülmeye başlamasını sağlar. Basılan şey, dönüş bitene kadar ikinci bir basış almaz. Paket istemez, kendi CSS\'ini getirir; hareketi azalt açıkken, WebGL ya da görünüm geçişi yokken hiçbir şey oynatmaz.',
        ),
      },
      {
        kind: 'new',
        page: 'sweep',
        text: t(
          'One turn can differ from the rest: `sweepPage` takes `tune`, any of `SWEEP`\'s numbers for that call alone. Two of them are for such a turn and off by default: `soft`, which lets the old page run into the new one under the band instead of being cut along the crest, and `dusk`, which darkens the page a little while it leans in. A lean that goes all the way in while it waits (`hold` no less than `strike`) softens and brings the band up to strength as it goes. However far the lean reaches, it stays under whatever is marked `data-sweep-above` (`above`).',
          'Tek bir dönüş ötekilerden farklı olabilir: `sweepPage` `tune` alır; `SWEEP` sayılarından dilediğin, yalnızca o çağrı için. Bunlardan ikisi böyle bir dönüş içindir ve varsayılan olarak kapalıdır: `soft`, eski sayfanın tepe boyunca kesilmek yerine bandın altında yenisine karışmasını sağlar; `dusk`, sayfa bükülürken onu biraz karartır. Beklerken sonuna kadar içe giren bir bükülme (`hold`, `strike`\'tan küçük değilse) giderken yumuşar ve bandı da gücüne ulaştırır. Bükülme ne kadar uzağa varırsa varsın `data-sweep-above` ile işaretli şeyin altında kalır (`above`).',
        ),
      },
      {
        kind: 'improved',
        page: 'action-button',
        also: ['sweep'],
        text: t(
          'Action Button takes `sweep`, for the one action that changes everything on the screen (Publish, Pay, Sign in). The page leans in towards where the band will come from while the action runs, the button showing its pending label and spinner meanwhile; on the success a band of colour crosses the screen, and behind it the button has landed and the page is the next one. It is Sweep called from the button: `onAction` is the work, `sweep.change` what turns the page, `from` and `colors` as on Sweep. Where no sweep can play the button behaves as before. The page\'s lean now follows the control it leaves alone, so a button whose label grows while the page leans in is never covered.',
          'Action Button artık `sweep` alıyor; ekrandaki her şeyi değiştiren tek eylem için (Yayınla, Öde, Giriş yap). Eylem sürerken sayfa bandın geleceği yere doğru içe bükülür, buton da bu sırada bekleme etiketini ve döner simgesini gösterir; başarıyla birlikte ekrandan bir renk bandı geçer ve onun ardında buton yerine oturmuş, sayfa da sıradaki sayfa olmuştur. Bu, butondan çağrılan Sweep\'tir: `onAction` iştir, `sweep.change` sayfayı çeviren şeydir, `from` ve `colors` Sweep\'teki gibidir. Dönüşün oynayamadığı yerde buton eskisi gibi davranır. Sayfanın bükülmesi artık dışarıda bıraktığı kontrolü izliyor; böylece sayfa bükülürken etiketi uzayan bir butonun üstü hiç örtülmüyor.',
        ),
      },
      {
        kind: 'improved',
        text: t(
          'This site\'s landing page turns with it. The slide draws the page in a fifth of the way as it is pulled, not all of it, so that the lean has somewhere left to go; when the slide ends a ring opens from where it ended, in four warm colours, and leaves its colour on the edges of the screen for a moment as it passes. It is Sweep with `from: \'center\'`, `colors` and three numbers of its own (`edge`, `tones`, `linger`) given to that one call. Its styles left the site\'s stylesheet for the kit\'s file.',
          'Bu sitenin ana sayfası da onunla dönüyor. Kaydırma çekilirken sayfayı tümüyle değil beşte bir oranında içe çeker; böylece bükülmenin gidecek yeri kalır. Kaydırma bitince, bittiği yerden dört sıcak renkte bir halka açılır ve geçerken rengini bir an ekranın kenarlarında bırakır. Bu, o tek çağrıya `from: \'center\'`, `colors` ve kendine ait üç sayı (`edge`, `tones`, `linger`) verilmiş Sweep\'tir. Stilleri de sitenin stil dosyasından kitin dosyasına taşındı.',
        ),
      },
      {
        kind: 'improved',
        text: t(
          'This site\'s theme switch turns the theme behind a band: it is glimm\'s "Toggle the theme" demo (glimm.dev, MIT), played by Sweep with that demo\'s numbers and its two palettes, one on the way to dark and one on the way to light. With reduced motion on, the theme changes at once, as before.',
          'Bu sitenin tema düğmesi temayı bir bandın ardında çeviriyor: glimm\'in "Toggle the theme" demosu (glimm.dev, MIT); Sweep onu o demonun sayılarıyla ve iki paletiyle oynatıyor, biri koyuya, biri açığa giderken. Hareketi azalt açıkken tema eskisi gibi hemen değişir.',
        ),
      },
      {
        kind: 'fixed',
        page: 'sweep',
        also: ['toast'],
        text: t(
          'A band centred on a control near a side of a tall screen changed its width along a line; it now runs on evenly. An icon drawn for the first time was missing from the picture of a page that leans in (Sweep, and a toast\'s arrival); the picture is taken again as soon as the icon is there.',
          'Dar ve uzun bir ekranda, kenara yakın bir kontrole göre ortalanan bant bir çizgi boyunca genişlik değiştiriyordu; artık kesintisiz ilerliyor. İlk kez çizilen bir simge, içe bükülen sayfanın resminde eksik kalıyordu (Sweep\'te ve bir bildirimin gelişinde); simge hazır olur olmaz resim yeniden alınıyor.',
        ),
      },
    ],
  },
  {
    version: '2.4.8',
    date: '2026-12-03',
    title: t('Toast: at the top right, and the same stack at the bottom.', 'Toast: sağ üstte, altta da aynı yığın.'),
    changes: [
      {
        kind: 'improved',
        page: 'toast',
        text: t(
          'Toasts now arrive at the top right of the screen: `GlassToaster` stands at `side="top"` and `align="end"` unless you say otherwise (it stood at the middle of the bottom edge; `side="bottom" align="center"` keeps it there).',
          'Bildirimler artık ekranın sağ üstünden geliyor: `GlassToaster`, aksini söylemedikçe `side="top"` ve `align="end"` ile durur (önceden alt kenarın ortasındaydı; `side="bottom" align="center"` onu orada tutar).',
        ),
      },
      {
        kind: 'improved',
        page: 'toast',
        text: t(
          'A stack at the bottom of the screen now looks as it does at the top: the newest toast on top and the ones behind it showing 10 px under it, where they used to show over it. The pile stands on its place, so the newest is lifted by the ones under it and nothing reaches past the gap to the edge. Opened, the list reads downwards too, under its header: the newest first, the rest below. The header follows the list as toasts come and go and stays where it was while a list is cleared, a toast on its way out keeps its place, and Show less folds into an arrow that points down, towards the pile.',
          'Ekranın altındaki yığın artık üstteki gibi görünüyor: en yeni bildirim üstte, arkasındakiler onun altından 10 px taşıyor; önceden üstünden taşıyorlardı. Yığın yerinin üstüne oturuyor: en yeni bildirimi altındakiler yukarı kaldırıyor ve hiçbir şey kenardaki boşluğa taşmıyor. Açılınca liste de başlığının altında aşağı doğru okunuyor: önce en yenisi, altında ötekiler. Başlık, bildirimler gelip giderken listeyi izliyor ve liste temizlenirken olduğu yerde kalıyor; giden bildirim yerini koruyor, Daha az göster de yığına doğru, aşağı bakan bir oka katlanıyor.',
        ),
      },
      {
        kind: 'improved',
        page: 'toast',
        text: t(
          'The header of an open list now stands on a row that frosts the page behind it, with the blur the toasts and Dialog\'s pane have (10.25 px, set by `blur`): a row 44 px tall with round ends and nothing else of glass, no tint, no line, no bend, no light and no shadow. The list\'s name reads on it over text and colour, in the tone of the page.',
          'Açık listenin başlığı artık arkasındaki sayfayı buzlayan bir satırın üstünde duruyor; bulanıklık, bildirimlerin ve Dialog panosunun bulanıklığı (10,25 px, `blur` ile ayarlanır): 44 px boyunda, uçları yuvarlak bir satır ve camdan başka hiçbir şey taşımıyor; ton yok, çizgi yok, bükme yok, ışık yok, gölge yok. Listenin adı, sayfanın tonunda, yazının ve rengin üstünde okunuyor.',
        ),
      },
      {
        kind: 'fixed',
        page: 'toast',
        text: t(
          'On a page that sets `interpolate-size: allow-keywords` (this site does), the toasts behind the newest were measured as tall as the newest: after a one-line toast arrived, the two-line toasts behind it stood cut to its height in the open list, their text against the edge, and a short toast behind a tall one stood too tall. UI SDK measures a toast by setting its height to `auto` for a moment; with that setting the toast\'s height began a transition towards `auto`, and what was read was the height it started from. The stack now keeps `interpolate-size: numeric-only` for itself, so every toast is measured at its own height.',
          '`interpolate-size: allow-keywords` kullanan bir sayfada (bu site kullanıyor) en yeni bildirimin arkasındakiler onun boyunda ölçülüyordu: tek satırlık bir bildirim gelince arkasındaki iki satırlık bildirimler açık listede onun boyuna kesiliyor, yazıları kenara yapışıyordu; uzun bir bildirimin arkasındaki kısa bildirim de fazla uzun duruyordu. UI SDK bir bildirimi, boyunu bir an için `auto` yaparak ölçüyor; o ayarla bildirimin boyu `auto`ya doğru bir geçişe başlıyor ve okunan değer geçişin başladığı boy oluyordu. Yığın artık kendi içinde `interpolate-size: numeric-only` tutuyor; her bildirim kendi boyunda ölçülüyor.',
        ),
      },
      {
        kind: 'improved',
        text: t(
          'The Save Children band above the header now stands on the landing page only; the docs, the changelog and the sponsors page begin with the header.',
          'Başlığın üstündeki Çocukları kurtar bandı artık yalnızca ana sayfada duruyor; doküman, sürüm notları ve sponsorlar sayfası başlıkla başlıyor.',
        ),
      },
    ],
  },
  {
    version: '2.4.7',
    date: '2026-12-03',
    title: t('The landing page: nothing of the old page stays behind the band.', 'Ana sayfa: bandın ardında eski sayfadan bir şey kalmıyor.'),
    changes: [
      {
        kind: 'fixed',
        text: t(
          'After the band had crossed, the landing page\'s text could stay on the docs for about half a second, unbending as it faded. The turn ends once the band\'s front has left the screen, while the page\'s lean, which is a picture of the landing page, was kept until the page had been let go: only the turn\'s cut kept the docs clear of it. It showed whenever the page was let go over longer than the band takes to cross, as it now is. The lean ends with the turn now: when the band has crossed, on a press, a scroll or a key that ends it early, and when the docs arrive late.',
          'Bant geçtikten sonra ana sayfanın yazısı dokümanın üstünde yarım saniye kadar kalabiliyor, düzelerek soluyordu. Dönüş, bandın ön kenarı ekrandan çıkınca bitiyor; sayfanın bükülmesi ise ana sayfanın bir resmi ve sayfa bırakılana kadar tutuluyordu: dokümanı ondan yalnızca dönüşün kesimi koruyordu. Sayfa, bandın geçişinden uzun sürede bırakıldığında görünüyordu; şimdi öyle bırakılıyor. Bükülme artık dönüşle birlikte bitiyor: bant geçtiğinde, dönüşü erken bitiren bir basışta, kaydırmada ya da tuşta ve doküman geç geldiğinde.',
        ),
      },
      {
        kind: 'improved',
        text: t(
          'The turn has new numbers, tuned by hand. The slide draws the page in, late in the pull and soft around the slide, and the page no longer stands still once the slide has ended: it goes on leaning in for the second and a half it waits, is struck further in when the docs are there (a sixth of a second), and as the band comes a ripple leaves the slide through the landing page. The page is let go over 1.2 s while the band crosses in 1.7 s. The band is wider and brighter, and its ends trail further behind its middle.',
          'Dönüşün sayıları elle yeniden ayarlandı. Kaydırma sayfayı içe çekiyor, çekişin sonuna doğru ve kaydırmanın çevresinde yumuşayarak; kaydırma bitince de sayfa artık yerinde durmuyor: beklediği bir buçuk saniye boyunca bükülmeyi sürdürüyor, doküman hazır olunca bir vuruşla daha da içe oturuyor (saniyenin altıda biri) ve bant gelirken kaydırmadan çıkan bir dalga ana sayfanın içinden geçiyor. Bant 1,7 saniyede geçerken sayfa 1,2 saniyede bırakılıyor. Bant daha geniş ve daha parlak; uçları ortasının daha gerisinden geliyor.',
        ),
      },
      {
        kind: 'new',
        page: 'toast',
        text: t(
          '`leanPage`, the lean alone in `glass-gather.ts`, can go further and can ripple. `lean()` takes up to 2 (1 is as far as a toast draws the page in), and `ripple(along, strength)` places the crest of the ripple yourself: how far out of the point it is, as a share of the field, and how strong. A toast\'s own lean is as it was.',
          '`glass-gather.ts` içindeki yalın bükülme `leanPage` artık daha ileri gidebiliyor ve dalga da çıkarabiliyor. `lean()` 2\'ye kadar değer alıyor (1, bir bildirimin sayfayı çektiği kadardır); `ripple(along, strength)` ise dalganın tepesini senin yerleştirmeni sağlıyor: noktadan ne kadar uzakta olduğunu alanın payı olarak, bir de gücünü veriyorsun. Bildirimin kendi bükülmesi olduğu gibi duruyor.',
        ),
      },
    ],
  },
  {
    version: '2.4.6',
    date: '2026-12-03',
    title: t('Slide to Confirm: the label shimmers.', 'Slide to Confirm: etiket ışıldıyor.'),
    changes: [
      {
        kind: 'improved',
        page: 'slide-to-confirm',
        text: t(
          'The label of the slide is now dim, and a band of light crosses it from left to right every two seconds (motion-primitives\' Text Shimmer at its defaults: light grey to black on a light page, grey to white on a dark one). It shimmers at rest and goes on while the thumb is dragged: the clear glass bends the band with the label it passes, and the fill covers both behind the thumb, where the label is written on it as before. It stops once the track has drawn in around the thumb, and does not run on an error, on a disabled slide, while the slide is out of view, or with reduced motion (the label is then plain, as it was). The reference moves a gradient clipped to the text, which a browser paints again on every frame; here the lit label lies under a mask shaped like the band, and the two move against each other, so only two transforms are animated, which a browser can run without painting anything again. The glass\'s picture of the track cannot see a mask, so the band is painted into it by hand, and that picture is taken on every frame while the glass is held clear over the label. No new dependency. `shimmer={false}` leaves the label plain.',
          'Kaydırmanın etiketi artık soluk duruyor ve üzerinden iki saniyede bir soldan sağa bir ışık bandı geçiyor (motion-primitives\'in Text Shimmer\'ı, varsayılan değerleriyle: açık sayfada açık griden siyaha, koyu sayfada griden beyaza). Etiket dururken de, topuz sürüklenirken de ışıldıyor: berrak cam, üstünden geçtiği etiketle birlikte bandı da büküyor; topuzun arkasında dolgu ikisini de örtüyor ve etiket orada eskisi gibi dolgunun üstünde yazıyor. Ray topuzun çevresine çekilince ışıltı duruyor; hata yazısında, devre dışı kaydırmada, kaydırma görünür değilken ve hareketi azalt açıkken çalışmıyor (etiket o zaman eskisi gibi düz). Referans, yazıya kırpılmış bir geçişi kaydırıyor; tarayıcı bunu her karede yeniden boyuyor. Burada aydınlık etiket, bant biçiminde bir maskenin altında duruyor ve ikisi birbirine karşı hareket ediyor; yalnızca iki transform canlanıyor, tarayıcı bunu hiçbir şeyi yeniden boyamadan yürütebiliyor. Camın ray resmi maskeyi göremediği için bant o resme elle çiziliyor; cam etiketin üstünde berrak tutulduğu sürece resim her karede yeniden alınıyor. Yeni bağımlılık yok. `shimmer={false}` etiketi düz bırakır.',
        ),
      },
    ],
  },
  {
    version: '2.4.5',
    date: '2026-12-03',
    title: t('Toast: a toast no longer widens the page on a phone.', 'Toast: bildirim telefonda sayfayı artık genişletmiyor.'),
    changes: [
      {
        kind: 'fixed',
        page: 'toast',
        text: t(
          'On an iPhone a toast made the page wider than the screen for as long as it stood there: the toast came out wider than it should, and the picture the page leans in with sat a few pixels off the page under it. The toast\'s glass kept its canvas\'s width to steps of 128 px, as glass that grows sideways does, and the columns it had to spare reached past the right edge of the screen (17 px on a screen 375 px wide). iOS counts that into the width of the page, even from what is pinned to the viewport. A toast keeps its width, so its canvas now ends 8 px past it (GlassLayer\'s `slack` takes `fixedWidth` for glass like this), which is also that much less to draw. The stack is its own layout too (`contain: layout`): a toast that lands a little larger than its size, or is swiped off to the side, is no part of the page\'s width either.',
          'iPhone\'da bir bildirim, durduğu sürece sayfayı ekrandan geniş yapıyordu: bildirim olması gerekenden geniş çıkıyor, sayfanın içe büküldüğü resim de altındaki sayfadan birkaç piksel kayık duruyordu. Bildirimin camı, yana doğru büyüyen camlar gibi tuvalinin genişliğini 128 px\'lik adımlarda tutuyordu ve yedekte kalan sütunlar ekranın sağ kenarını aşıyordu (375 px genişliğindeki bir ekranda 17 px). iOS bunu, görüntü alanına sabitlenmiş bir şeyden gelse bile sayfanın genişliğine sayıyor. Bildirimin genişliği değişmiyor; tuvali artık ondan 8 px ötede bitiyor (GlassLayer\'ın `slack` değeri böyle camlar için `fixedWidth` alıyor), çizilecek alan da o kadar küçüldü. Yığın artık kendi yerleşimi de (`contain: layout`): boyundan biraz büyük konan ya da yana kaydırılıp atılan bir bildirim de sayfanın genişliğine katılmıyor.',
        ),
      },
    ],
  },
  {
    version: '2.4.4',
    date: '2026-12-03',
    title: t('Toast: a toast goes where it stands.', 'Toast: bildirim durduğu yerde gidiyor.'),
    changes: [
      {
        kind: 'improved',
        page: 'toast',
        text: t(
          'A toast that is closed no longer shrinks as it fades. It goes where it stands, as a notification does when its cross is pressed: within a seventh of a second what it says blurs away (10 px, and already a fifth of that on the first frame), and the glass fades as it grows to 103% of its size, so the page shows sharp through it before it has gone. The cross in its corner is gone on that first frame. Every toast goes this way: closed from its corner or with one of its buttons, left by itself, or cleared with the list; one that is swiped away does too, on its way off to the side. With reduced motion it only fades.',
          'Kapatılan bildirim artık solarken küçülmüyor. Çarpısına basılan bir bildirimin yaptığı gibi durduğu yerde gidiyor: saniyenin yedide biri içinde yazısı bulanıklaşarak kayboluyor (10 px; daha ilk karede bunun beşte biri), cam da boyunun %103\'üne büyürken soluyor; cam daha gitmeden sayfa arkasında net görünüyor. Köşedeki çarpı o ilk karede kayboluyor. Her bildirim böyle gidiyor: köşesinden ya da butonlarından biriyle kapatılan, kendiliğinden giden, listeyle birlikte temizlenen; kaydırılan da yana giderken aynı biçimde. Hareketi azalt açıksa yalnızca soluyor.',
        ),
      },
    ],
  },
  {
    version: '2.4.3',
    date: '2026-12-02',
    title: t('The landing page: the page leans in as the slide is pulled.', 'Ana sayfa: kaydırma çekilirken sayfa bükülmeye başlıyor.'),
    changes: [
      {
        kind: 'improved',
        text: t(
          'The landing page no longer waits for the slide to reach the end before it leans in. The page is drawn in towards the slide as the thumb is pulled, further the further it goes, and goes back with the thumb when it is let go early; at the end of the track the turn takes the lean from where the slide left it. One picture of the page is taken for a pull, as the thumb first moves. The slide is left out of that picture now: its spinner, which turns unseen all the time, had the picture taken again every 120 ms while the page waited for the docs.',
          'Ana sayfa artık bükülmek için kaydırmanın sona varmasını beklemiyor. Topuz çekildikçe sayfa kaydırmaya doğru toplanıyor, topuz ilerledikçe daha çok; erken bırakılırsa topuzla birlikte geri dönüyor. Rayın sonunda dönüş, bükülmeyi kaydırmanın bıraktığı yerden devralıyor. Bir çekiş için sayfanın tek resmi alınıyor, topuz ilk kıpırdadığında. Kaydırma artık o resmin dışında: hiç görünmeden sürekli dönen döner simgesi, sayfa dokümanı beklerken resmi 120 ms\'de bir yeniden aldırıyordu.',
        ),
      },
    ],
  },
  {
    version: '2.4.2',
    date: '2026-12-02',
    title: t('Sponsors: a page, and a place for them in the docs.', 'Sponsorlar: bir sayfa ve dokümanda onlara ayrılan yer.'),
    changes: [
      {
        kind: 'new',
        text: t(
          'Liquid Glass can now be sponsored through GitHub Sponsors, and the site says where a sponsor stands. The new Sponsors page lists the three tiers (Platinum, Gold, Silver) with what each one gets and who holds it; every docs page carries a sponsor panel beside it on wide screens and closes with the sponsors\' logos and a line on who makes the kit. The repository has a Sponsor button (`.github/FUNDING.yml`) and a Sponsors section in its README.',
          'Liquid Glass artık GitHub Sponsors üzerinden desteklenebiliyor ve site bir sponsorun nerede durduğunu söylüyor. Yeni Sponsorlar sayfası üç kademeyi (Platin, Altın, Gümüş), her birinin ne aldığını ve kimde olduğunu listeliyor; her doküman sayfasının yanında geniş ekranlarda bir sponsor paneli duruyor, sayfa da sponsorların logoları ve kiti kimin yaptığını söyleyen bir satırla bitiyor. Depoda bir Sponsor düğmesi (`.github/FUNDING.yml`) ve README\'de bir Sponsors bölümü var.',
        ),
      },
    ],
  },
  {
    version: '2.4.1',
    date: '2026-12-02',
    title: t('The landing page: the slide turns the page behind a band.', 'Ana sayfa: kaydırma, sayfayı bir bandın arkasında çeviriyor.'),
    changes: [
      {
        kind: 'improved',
        text: t(
          'Sliding the landing page\'s slide to the end now turns the page instead of swapping it. While the docs load, the page leans in towards the slide; then a band of colour comes down the screen and the docs are there behind it, with the landing page still ahead of it. The swap is a view transition (the View Transitions API): both pages are the browser\'s own pictures, the old one cut to what is still ahead of the band, and the docs take presses as soon as the band\'s front has left the screen. A press, a scroll or a key ends it at once. The motion is glimm\'s (glimm.dev, MIT), with its numbers; its ripple under the band is left out, because a picture the browser holds cannot be bent. Under reduced motion, without WebGL, or in a browser without view transitions the page turns as it did before.',
          'Ana sayfadaki kaydırmayı sona götürmek artık sayfayı değiştirmek yerine çeviriyor. Doküman yüklenirken sayfa kaydırmaya doğru toplanıyor; sonra ekranın üstünden bir renk bandı iniyor ve doküman onun arkasında duruyor, ana sayfa hâlâ bandın önünde. Değişim bir görünüm geçişi (View Transitions API): iki sayfa da tarayıcının kendi resmi, eskisi bandın önünde kalan kısma kesiliyor ve bandın ön kenarı ekrandan çıkar çıkmaz doküman basışları alıyor. Bir basış, bir kaydırma ya da bir tuş geçişi hemen bitiriyor. Hareket glimm\'in (glimm.dev, MIT), kendi sayılarıyla; bandın altındaki dalgası alınmadı, çünkü tarayıcının tuttuğu bir resim bükülemez. Azaltılmış harekette, WebGL yokken ya da görünüm geçişi olmayan bir tarayıcıda sayfa eskisi gibi dönüyor.',
        ),
      },
      {
        kind: 'new',
        page: 'toast',
        text: t(
          '`glass-gather.ts`, the page effect that comes with Toast, has a second way in. `leanPage(point)` is the lean alone, with no ripple after it, held for as long and as far as its caller says (`lean(0…1)`, `still()`, `end()`): for a page that waits on something it was asked for. Both it and `gatherPage` take `keep`, an element left as it is, live, while the page leans in around it: what was pressed, when it is glass (glass is in no picture of the page).',
          'Toast ile gelen sayfa efekti `glass-gather.ts`\'e ikinci bir giriş eklendi. `leanPage(point)` yalnızca toplanmadır, ardından dalga gelmez; çağıranın söylediği kadar süre ve söylediği kadar içeride tutulur (`lean(0…1)`, `still()`, `end()`): kendisinden istenen bir şeyi bekleyen sayfa için. Hem o hem `gatherPage`, `keep` alır: sayfa etrafında toplanırken olduğu gibi, canlı bırakılan bir eleman; yani basılan şey, cam olduğunda (cam, sayfanın hiçbir resminde yoktur).',
        ),
      },
    ],
  },
  {
    version: '2.4.0',
    date: '2026-12-02',
    title: t('Toast.', 'Toast.'),
    changes: [
      {
        kind: 'new',
        page: 'toast',
        text: t(
          'Toast: news that arrives on the page. The page around where a toast will stand leans in towards it for a third of a second, the toast comes up out of it on the spring Dialog\'s pane rises on, and a ripple runs out as the page lets go. Toasts pile up behind the newest one; a press opens the pile into a list under a header of two glass buttons, Show less and a cross that opens into Clear, as a notification centre has them. They are swiped away with the glass following the finger, and carry their type\'s icon, an action and a close button in the corner. The lean is ported from glimm\'s page effect and moves a picture of the page, so it runs wherever WebGL2 does; `gather={false}` leaves the page still. The queue, the timers, the swipe, the keyboard and the announcements come from UI SDK.',
          'Toast: sayfaya gelen haber. Bildirimin duracağı yerin etrafındaki sayfa saniyenin üçte biri boyunca ona doğru içe bükülür, bildirim oradan Dialog\'un panosunun yükseldiği yayla çıkar ve sayfa kendini bırakırken dışarı bir dalga yayılır. Bildirimler en yenisinin arkasında yığılır; yığına basınca, bir bildirim merkezindeki gibi iki cam butonlu bir başlığın altında listeye açılır: Daha az göster ve Temizle\'ye açılan bir çarpı. Cam parmağı izlerken kaydırılarak gönderilirler; türlerinin ikonunu, bir eylemi ve köşede bir kapatma düğmesini taşır. Bükülme glimm\'in sayfa efektinden taşındı ve sayfanın bir resmini hareket ettirir; yani WebGL2 olan her yerde çalışır. `gather={false}` sayfayı yerinde bırakır. Kuyruk, zamanlayıcılar, kaydırma, klavye ve duyurular UI SDK\'dan gelir.',
        ),
      },
    ],
  },
  {
    version: '2.3.8',
    date: '2026-12-02',
    title: t('Select, Dropdown Menu, Popover and Menu: no picture of the page while it scrolls.', 'Select, Dropdown Menu, Popover ve Menu: sayfa kayarken sayfanın resmi çekilmiyor.'),
    changes: [
      {
        kind: 'fixed',
        text: t(
          'The glass of a control that opens (Select, Dropdown Menu, Popover, Menu, a Button Group\'s menu) no longer pictures the page again while the page scrolls. 2.3.3 said so, but this glass still took a new picture of what lies behind it every 120 ms for as long as the scroll lasted, though it rides along with the page and nothing behind it changes. Now it takes none during the scroll and one once the scroll has ended, in the same queue as every other glass on the page: one at a time. A box that scrolls by itself elsewhere on the page is as before.',
          'Açılan bir kontrolün camı (Select, Dropdown Menu, Popover, Menu, Button Group\'un menüsü) sayfa kayarken artık sayfanın resmini yeniden çekmiyor. 2.3.3 bunu söylüyordu, ama bu cam kaydırma sürdükçe arkasındakinin resmini her 120 ms\'de bir yeniden çekiyordu; oysa sayfayla birlikte gidiyor ve arkasında hiçbir şey değişmiyor. Artık kaydırma boyunca hiç çekmiyor, kaydırma bitince bir tane çekiyor; sayfadaki öbür camlarla aynı sırada, teker teker. Sayfanın başka bir yerinde kendi içinde kayan bir kutu için değişen bir şey yok.',
        ),
      },
    ],
  },
  {
    version: '2.3.7',
    date: '2026-12-02',
    title: t('A page on building a whole screen, Hugeicons in the examples, and an install that brings everything.', 'Bütün bir ekran kurmak üzerine bir sayfa, örneklerde Hugeicons ve her şeyi getiren bir kurulum.'),
    changes: [
      {
        kind: 'new',
        page: 'layout',
        text: t(
          'A new page, Building a screen, for the case no component page covers: many controls at once, in an editor or a dashboard. It says where the glass goes (the controls, not the panels), gives every row one height (40 or 48 px, and the `size` that makes it), asks for icons on toolbar actions, sets one scale of gaps (and why glass buttons stay 8 px apart) and tells Select, Dropdown Menu, Menu, Popover and Dialog apart in a line each. It shows a toolbar done well and done badly, and ends with a list to check before you finish: a mistake and its fix on each line. The skill ships the page as a reference and `llms.txt` points to it, so an assistant asked for a whole interface reads it first.',
          'Hiçbir bileşen sayfasının anlatmadığı durum için yeni bir sayfa, Ekran kurmak: bir editörde ya da bir panoda aynı anda pek çok kontrol. Camın nereye konduğunu (panellere değil, kontrollere), her satıra tek boy verilmesini (40 ya da 48 px ve onu veren `size`), araç çubuğu eylemlerinde ikon kullanmayı, tek bir boşluk ölçeğini (ve cam butonların neden 8 px ayrı durduğunu) söylüyor; Select, Dropdown Menu, Menu, Popover ve Dialog\'u birer satırda ayırıyor. İyi ve kötü kurulmuş birer araç çubuğu gösteriyor ve bitirmeden önce bakılacak bir listeyle bitiyor: her satırda bir hata ve düzeltmesi. Skill sayfayı kaynak olarak taşıyor, `llms.txt` ona yönlendiriyor; bütün bir arayüz istenen asistan önce onu okuyor.',
        ),
      },
      {
        kind: 'improved',
        text: t(
          'The examples and the site now use Hugeicons in place of lucide-react: an icon is written `<HugeiconsIcon icon={PlayIcon} />`, from `@hugeicons/react` and `@hugeicons/core-free-icons`. The kit itself still ships no icons and takes any inline SVG; copy an example and it now asks for these two packages.',
          'Örnekler ve site artık lucide-react yerine Hugeicons kullanıyor: ikon `<HugeiconsIcon icon={PlayIcon} />` diye yazılıyor, `@hugeicons/react` ve `@hugeicons/core-free-icons` paketlerinden. Kitin kendisi hâlâ ikon getirmiyor ve satır içi her SVG\'yi alıyor; bir örneği kopyalarsan artık bu iki paketi ister.',
        ),
      },
      {
        kind: 'fixed',
        page: 'installation',
        text: t(
          'The command that installs everything (`/r/liquid-glass.json`) now does: it left out the slider, the switch and the checkbox, and every component imported from its own file (Select, Dropdown Menu, Popover, Menu, Search, Dialog, Accordion). The item is now built from the list of components, so a new one joins it by itself.',
          'Her şeyi kuran komut (`/r/liquid-glass.json`) artık gerçekten her şeyi kuruyor: kaydırıcıyı, anahtarı ve onay kutusunu, bir de kendi dosyasından içe aktarılan bileşenleri (Select, Dropdown Menu, Popover, Menu, Search, Dialog, Accordion) dışarıda bırakıyordu. Öğe artık bileşen listesinden kuruluyor; yeni gelen kendiliğinden katılıyor.',
        ),
      },
    ],
  },
  {
    version: '2.3.6',
    date: '2026-12-02',
    title: t('Tabs: the label\'s colour is cut to the lens.', 'Tabs: etiketin rengi merceğin biçimine kesiliyor.'),
    changes: [
      {
        kind: 'improved',
        page: 'tabs',
        text: t(
          'A label now changes colour at the edge of the lens, not over time. Wherever the lens covers a label it reads in the selected colour, while the glass is clear too, and everywhere else in its own: a label the lens is half over is two colours, split along the glass. Before, the label the lens left faded over 0.2 s and labels under the clear lens stayed in their unselected colour. With GlassLens on your own markup the same holds wherever the selected colour reads on the track at least as well as the label\'s own; a dark label on a white pill over a dark track keeps its own colour under clear glass, as before.',
          'Etiketin rengi artık zamanla değil, merceğin kenarında değişiyor. Mercek bir etiketin neresini örtüyorsa orası, cam berrakken de, seçili renkte; geri kalanı kendi renginde okunuyor: merceğin yarısına geldiği etiket, camın kenarından bölünmüş iki renkte. Önceden merceğin ayrıldığı etiket 0,2 saniyede soluyor, berrak merceğin altındaki etiketler seçili olmayan renklerinde kalıyordu. GlassLens\'i kendi işaretlemende kullanırken de aynısı geçerli; yeter ki seçili renk zeminde en az etiketin kendi rengi kadar okunsun. Koyu zemindeki beyaz hapın koyu etiketi, berrak camın altında eskisi gibi kendi renginde kalıyor.',
        ),
      },
    ],
  },
  {
    version: '2.3.5',
    date: '2026-12-01',
    title: t('Card: no line on light glass, a white rim on dark.', 'Card: açık camda çizgi yok, koyu camda beyaz bir kenar.'),
    changes: [
      {
        kind: 'improved',
        page: 'card',
        text: t(
          'Card\'s edge is retuned. Light glass loses its line: the 0.5 px black hairline at 8% is gone, and the shadow alone sets the card off the page. Dark glass draws a brighter one, white at 45% and about 1 px wide in place of 8% at 0.5 px, with a faint dark outline on its very edge. The tint, the frost and the shadow are as they were. `optics.borderAlpha` sets your own line, on both.',
          'Card\'ın kenarı yeniden ayarlandı. Açık camda çizgi kalktı: %8\'lik, 0.5 px siyah çizgi artık yok, kartı sayfadan yalnız gölgesi ayırıyor. Koyu camdaki çizgi belirginleşti: %8 ve 0.5 px yerine %45 beyaz ve yaklaşık 1 px; en dış kenarında da silik, koyu bir dış çizgi var. Ton, buz ve gölge olduğu gibi. `optics.borderAlpha` kendi çizgini kurar, ikisinde de.',
        ),
      },
    ],
  },
  {
    version: '2.3.4',
    date: '2026-12-01',
    title: t('Accordion: pills that open into cards.', 'Accordion: karta açılan haplar.'),
    changes: [
      {
        kind: 'improved',
        page: 'accordion',
        text: t(
          'Accordion is now a list of glass pills that each expand into a card: the pill grows in width and height over 0.45 s while the others make room, its label leaves and the content rises in. `GlassAccordionPrevious` and `GlassAccordionNext` step from card to card without closing one, `GlassAccordionClose` or Escape hands the card back to its pill, and focus follows the card. The items now go inside `GlassAccordionList`. The motion and the behaviour are those of Chánh Đại\'s Apple Accordion (MIT), on UI SDK\'s accordion and the kit\'s engine.',
          'Accordion artık her biri bir karta genişleyen cam haplardan bir liste: hap 0,45 saniyede eni ve boyuyla büyür, diğerleri yer açar, etiketi çekilir ve içerik yükselerek gelir. `GlassAccordionPrevious` ve `GlassAccordionNext` kartı kapatmadan karttan karta geçer, `GlassAccordionClose` ya da Escape kartı hapına geri verir, odak da kartı izler. Öğeler artık `GlassAccordionList` içine girer. Hareket ve davranış Chánh Đại\'nin Apple Accordion\'ından (MIT) alındı; UI SDK\'nın accordion\'u ve kitin motoru üzerinde.',
        ),
      },
      {
        kind: 'improved',
        page: 'accordion',
        text: t(
          'The block of tiles that part is still here, as `variant="tiles"`. Unchanged otherwise: add the prop to an accordion you already have to keep it as it was.',
          'Ayrılan karolardan blok hâlâ burada: `variant="tiles"`. Başka hiçbir şeyi değişmedi: elindeki accordion\'u olduğu gibi tutmak için bu prop\'u ekle.',
        ),
      },
    ],
  },
  {
    version: '2.3.3',
    date: '2026-12-01',
    title: t('Accordion runs smoothly on a phone.', 'Accordion telefonda akıcı çalışıyor.'),
    changes: [
      {
        kind: 'fixed',
        page: 'accordion',
        text: t(
          'Accordion no longer hitches on a mid-range phone. A tap made every tile picture the page behind it again at once, the tiles did it several more times after they had come to rest, and a tile whose answer wrapped to more lines ran out of its picture half way and took another. Now nothing is pictured while the tiles move: a tile reads the picture it has, with room above and below only and twice as much of it, a sticky header nearby no longer counts as the page having moved, and once every tile is at rest they take their new pictures one at a time. Its canvas grows in steps instead of on every frame, and scrolling past an accordion draws nothing. On a phone-sized page with the processor slowed six times, four toggles went from 84 pictures of the page to 16, all of them after the motion, and from 11 frames later than 34 ms to 1. The motion and the look are unchanged.',
          'Accordion artık orta sınıf bir telefonda takılmıyor. Her dokunuşta bütün karolar arkalarındaki sayfanın resmini aynı anda baştan çekiyordu, durduktan sonra bunu birkaç kez daha yapıyorlardı, cevabı daha çok satıra sarılan karo da resminin dışına yolun ortasında çıkıp bir tane daha çekiyordu. Artık karolar hareket ederken hiç resim çekilmiyor: karo elindeki resimden okuyor; resimdeki pay yalnızca üstte ve altta, öncekinin iki katı; yakındaki yapışkan bir başlık artık sayfa kaymış sayılmıyor; bütün karolar durunca da yeni resimlerini sırayla, tek tek çekiyorlar. Karonun tuvali her karede değil, adım adım büyüyor; accordion\'un yanından kaydırıp geçmek de hiçbir şey çizdirmiyor. Telefon boyutunda bir sayfada, işlemci altı kat yavaşlatılmışken dört aç-kapa 84 sayfa resminden 16\'ya (hepsi hareket bittikten sonra), 34 ms\'den geç gelen kare sayısı da 11\'den 1\'e indi. Hareket ve görünüm değişmedi.',
        ),
      },
      {
        kind: 'fixed',
        page: 'accordion',
        text: t(
          'A tile\'s glass is drawn on the frame its tile changes. The springs ran on a loop of their own, after the glass had drawn, so the glass showed the height and the corners of the frame before: for a moment it was shorter than its opening tile and taller than its closing one. They now run on the engine\'s frame, before it draws.',
          'Karonun camı, karonun değiştiği karede çiziliyor. Yaylar kendi döngülerinde, cam çizildikten sonra çalışıyordu; cam da bir önceki karenin yüksekliğini ve köşelerini gösteriyordu: bir an için açılan karosundan kısa, kapanan karosundan uzun kalıyordu. Artık motorun karesinde, o çizmeden önce çalışıyorlar.',
        ),
      },
      {
        kind: 'improved',
        text: t(
          'Glass with no light of its own (Card, Dialog\'s pane, Accordion\'s tiles) no longer takes a picture of what surrounds it for a reflection it never shows. It took one each time it was measured: a walk of the page for nothing.',
          'Kendi ışığı olmayan cam (Card, Dialog\'un camı, Accordion\'un karoları) hiç göstermediği bir yansıma için artık çevresinin resmini çekmiyor. Her ölçüldüğünde bir tane çekiyordu: sayfa boşuna dolaşılıyordu.',
        ),
      },
      {
        kind: 'improved',
        text: t(
          'Scrolling a page no longer makes the glass on it picture the page again. Clear glass (Button, Dialog, Select, Dropdown Menu, Popover, Menu, Search, Button Group) took a new picture of what lies behind it every 120 ms for as long as the page scrolled, though it rides along with the page and nothing behind it changes. Now it takes none while the page scrolls and one once the scroll has ended, one glass at a time; a box that scrolls elsewhere on the page (a code block) is nothing to a button\'s glass at all.',
          'Sayfayı kaydırmak artık üzerindeki camlara sayfanın resmini baştan çektirmiyor. Berrak cam (Button, Dialog, Select, Dropdown Menu, Popover, Menu, Search, Button Group) sayfa kaydığı sürece her 120 ms\'de arkasındakinin yeni bir resmini çekiyordu; oysa sayfayla birlikte gidiyor ve arkasında hiçbir şey değişmiyor. Artık sayfa kayarken hiç çekmiyor, kaydırma bitince bir kez çekiyor, camlar sırayla; sayfanın başka bir yerinde kayan bir kutu (bir kod bloğu) ise düğmenin camını hiç ilgilendirmiyor.',
        ),
      },
      {
        kind: 'improved',
        page: 'button',
        text: t(
          'For a spring of your own on a host\'s size: GlassLayer\'s `slack` also takes `{ x, y }`, room one way alone for glass that only travels that way, and the engine has `drive(step)`, which steps your spring at the start of each frame, so the glass is drawn as its host is on that same frame.',
          'Bir host\'un boyutuna kendi yayını yazanlar için: GlassLayer\'ın `slack` değeri `{ x, y }` de alıyor, yalnızca tek yönde giden cam için o yönde pay; motorda da `drive(step)` var: yayını her karenin başında adımlıyor, cam da host\'unun o karedeki haliyle çiziliyor.',
        ),
      },
    ],
  },
  {
    version: '2.3.2',
    date: '2026-12-01',
    title: t('Tabs: the glass opens where you press.', 'Tabs: cam bastığın yerde açılıyor.'),
    changes: [
      {
        kind: 'improved',
        page: 'tabs',
        text: t(
          'Press and hold another option and glass appears there, under the pointer: it grows out of the press, already clear, while the selected highlight fades. Let go and it settles as the new selection; drag it first and it follows the pointer. A press that is cancelled lets the glass go back into the point it grew from, and the highlight returns. Before, the glass opened over the selected option, away from the press. A quick click still sends the lens travelling, and GlassLens does the same for your own options, in a column too.',
          'Başka bir seçeneğe basılı tuttuğunda cam orada, imlecin altında beliriyor: bastığın noktadan, baştan berrak olarak büyüyor; seçili vurgu da o sırada soluyor. Bırakınca yeni seçim olarak oturuyor; önce sürüklersen imleci izliyor. Yarıda kesilen basışta cam büyüdüğü noktaya geri çekiliyor ve vurgu geri geliyor. Önceden cam, basılan yerden uzakta, seçili seçeneğin üstünde açılıyordu. Hızlı tıklamada mercek yine yolculuk ediyor; GlassLens aynısını kendi seçeneklerinde de yapıyor, alt alta dizilmiş olsalar bile.',
        ),
      },
    ],
  },
  {
    version: '2.3.1',
    date: '2026-12-01',
    title: t('Accordion opens without a stutter.', 'Accordion takılmadan açılıyor.'),
    changes: [
      {
        kind: 'fixed',
        page: 'accordion',
        text: t(
          'Accordion no longer stutters as it opens and closes. Every tile pictured the whole page behind it again on each frame of the spring, four tiles at a time. Now a tile takes that picture once, a little wider than itself, and reads from it while it moves; it takes another only when it comes to rest or travels past it. The motion and the look are unchanged.',
          'Accordion artık açılıp kapanırken takılmıyor. Her karo, yayın her karesinde arkasındaki bütün sayfanın resmini baştan çekiyordu; dört karo birden. Artık karo o resmi bir kez, kendinden biraz geniş çekiyor ve hareket ederken ondan okuyor; yenisini yalnızca durduğunda ya da resmin dışına çıktığında çekiyor. Hareket ve görünüm değişmedi.',
        ),
      },
      {
        kind: 'improved',
        page: 'button',
        text: t(
          'GlassLayer takes `slack` and `except`. `slack` (px) is for glass you move or resize over a still page: its picture of the page is taken that much wider, and the glass reads from it for as long as it stays inside. `except` is a CSS selector of elements left out of what the glass bends, for glass that moves alongside it.',
          'GlassLayer `slack` ve `except` alıyor. `slack` (px), duran bir sayfanın üstünde taşıdığın ya da boyutunu değiştirdiğin cam için: sayfanın resmi o kadar geniş çekiliyor ve cam içinde kaldığı sürece ondan okuyor. `except`, camın büktüğü şeyin dışında bırakılan öğelerin CSS seçicisi; yanında hareket eden camlar için.',
        ),
      },
    ],
  },
  {
    version: '2.3.0',
    date: '2026-12-01',
    title: t('Accordion.', 'Accordion.'),
    changes: [
      {
        kind: 'new',
        page: 'accordion',
        text: t(
          'Accordion: a block of glass tiles that part to let one open. The tile steps 10 px away from its neighbours and its corners round, with the corners that face it; its height opens on a spring that goes a little past its size, and sinks as far under it when it closes, while the answer clears from a blur. The tiles wear the glass of Dialog\'s pane. One item or several open, `bounce={false}` for a height that only settles, and `hiddenUntilFound` so find in page can open an answer. The open items, the keyboard, the headings and ARIA come from UI SDK.',
          'Accordion: biri açılsın diye ayrılan cam karolardan bir blok. Karo komşularından 10 px uzaklaşır, köşeleri ve ona bakan köşeler yuvarlanır; boyu kendini biraz aşan bir yayla açılır, kapanırken o kadar altına çöker, cevap da bulanıktan netleşir. Karolar Dialog\'un panosunun camını taşır. Tek ya da birkaç öğe açık olabilir; `bounce={false}` yalnızca oturan bir boy içindir, `hiddenUntilFound` ile sayfada bul bir cevabı açabilir. Açık öğeler, klavye, başlıklar ve ARIA UI SDK\'dan gelir.',
        ),
      },
      {
        kind: 'improved',
        page: 'button',
        text: t(
          'The example on the Button page shows `tint` in five steps, 0, 0.25, 0.5, 0.75 and 1, each over a flat disc of its own. It showed only the two ends.',
          'Button sayfasındaki örnek `tint` değerini beş adımda gösteriyor: 0, 0.25, 0.5, 0.75 ve 1; her biri kendi düz renkli diskinin üstünde. Eskiden yalnızca iki ucu gösteriyordu.',
        ),
      },
      {
        kind: 'improved',
        page: 'card',
        text: t(
          'A glass whose corners differ keeps each its own. The glass took the top left corner for all four; now `rounded-t-3xl` on a Card, or any radius set corner by corner, is drawn as it is written.',
          'Köşeleri farklı olan bir cam artık her birini ayrı tutuyor. Cam dört köşe için de sol üst köşeyi alıyordu; artık bir Card üzerindeki `rounded-t-3xl` ya da köşe köşe verilen herhangi bir yarıçap yazıldığı gibi çiziliyor.',
        ),
      },
      {
        kind: 'improved',
        page: 'card',
        text: t(
          'Card\'s glass is whiter on a light page: its tint covers 85% in place of 60%, so what is on the card reads over any colour behind it. The dark card keeps its 62% grey, and a `tint` of yours still applies to both.',
          'Card\'ın camı açık sayfada daha beyaz: tonu %60 yerine %85 örtüyor; böylece kartın üstündeki, arkasındaki her rengin üstünde okunuyor. Koyu kart %62 grisini koruyor; verdiğin `tint` yine ikisine de uygulanıyor.',
        ),
      },
      {
        kind: 'fixed',
        page: 'button',
        text: t(
          'The `tint` of clear glass covers it to its edge when the glass lies on a picture. Over a photo or a coloured block, the rim took what was under the glass for a neighbour and mirrored it over the tint, so only the middle looked tinted. The rim now mirrors what differs from what the glass lies on: a neighbour beside it shows as before, and glass on a plain page has not changed.',
          'Berrak camın `tint`\'i, cam bir resmin üstünde dururken de onu kenarına kadar örtüyor. Bir fotoğrafın ya da renkli bir bloğun üstünde kenar, camın altındakini komşu sanıp tint\'in üstüne yansıtıyordu; yalnızca orta tint\'li görünüyordu. Kenar artık camın üstünde durduğu şeyden farklı olanı yansıtıyor: yanındaki komşu eskisi gibi görünür, düz bir sayfadaki cam değişmedi.',
        ),
      },
    ],
  },
  {
    version: '2.2.2',
    date: '2026-12-01',
    title: t('Button Group is a toolbar, and Dialog can ask a question.', 'Button Group bir araç çubuğu oldu, Dialog da soru sorabiliyor.'),
    changes: [
      {
        kind: 'improved',
        page: 'button-group',
        text: t(
          'Button Group is now a toolbar, on UI SDK. Tab stops in it once, on the item focused last; the arrow keys move between its items (up and down in a vertical group), Home and End go to the ends. Nested groups share that one tab stop. A disabled item stays reachable with the arrow keys and does nothing when pressed, and `disabled` on the group does the same for all of them; `loop={false}` stops the arrow keys from wrapping. The glass has not changed. Button Group now needs `@ui-sdk/core` and `@ui-sdk/react`: the install command adds them.',
          'Button Group artık UI SDK üstünde bir araç çubuğu. Tab onda bir kez durur: en son odaklanan öğede. Ok tuşları öğeler arasında gezer (dikey grupta yukarı ve aşağı), Home ve End uçlara gider. İç içe gruplar bu tek Tab durağını paylaşır. Devre dışı bir öğe ok tuşlarıyla erişilebilir kalır ve basılınca bir şey yapmaz; gruptaki `disabled` aynısını hepsi için yapar, `loop={false}` ok tuşlarının başa dönmesini durdurur. Cam değişmedi. Button Group artık `@ui-sdk/core` ve `@ui-sdk/react` paketlerine ihtiyaç duyar: kurulum komutu onları ekler.',
        ),
      },
      {
        kind: 'fixed',
        page: 'button-group',
        text: t(
          'The separator of a horizontal group is drawn again. Its height was a share of a row that has no height of its own, which came to nothing; it is now half an item tall, in each size.',
          'Yatay grubun ayracı yeniden çiziliyor. Boyu, kendi yüksekliği olmayan bir satırın payıydı ve sıfıra iniyordu; artık her boyutta bir öğenin yarısı kadar.',
        ),
      },
      {
        kind: 'improved',
        page: 'dialog',
        text: t(
          'Dialog can be an alert dialog. `alert` on `GlassDialog` is for a question that must be answered: a press outside does not close it, focus starts on the first Close part, and screen readers hear an `alertdialog`. `createConfirm()` asks it from code, `if (await ask()) remove()`, and `variant="destructive"` on a Close part paints the answer that deletes red. The pane and its glass are the same.',
          'Dialog artık bir uyarı dialog\'u olabiliyor. `GlassDialog` üzerindeki `alert`, yanıtlanması gereken bir soru içindir: dışarı basmak onu kapatmaz, odak ilk Close parçasında başlar ve ekran okuyucular bir `alertdialog` duyar. `createConfirm()` soruyu koddan sorar, `if (await ask()) remove()`; bir Close parçasındaki `variant="destructive"` de silen yanıtı kırmızıya boyar. Pano ve camı aynı.',
        ),
      },
    ],
  },
  {
    version: '2.2.1',
    date: '2026-11-30',
    title: t('A new glass for Card, and one for everything that opens over the page.', 'Card için yeni bir cam, sayfanın üstüne açılan her şey için bir başkası.'),
    changes: [
      {
        kind: 'improved',
        page: 'card',
        text: t(
          'Card has a new default glass, tuned in the lab beside Glisse\'s (MIT). The tint is lighter: 60% white on a light page and 62% of a dark grey (rgb(40 40 40)) on a dark one, in place of 70% white and black. The frost is 3 px in place of 5, what shows through is 1.5 times as vivid, and the rim\'s bend stays close to the edge instead of reaching half way in. The 1.3 px white line gives way to a 0.5 px hairline at 8%, black on light glass and white on dark. `tint` and `blur` still set your own, and a `tint` of yours applies to both themes.',
          'Card\'ın varsayılan camı yenilendi; labda Glisse\'in camının (MIT) yanında ayarlandı. Ton daha hafif: açık sayfada %60 beyaz, koyu sayfada %62 koyu gri (rgb(40 40 40)); eskiden %70 beyaz ve siyahtı. Buz 5 yerine 3 px, arkadan görünen 1.5 kat daha canlı, kenardaki büküm de kartın yarısına kadar uzanmak yerine kenarın yanında kalıyor. 1.3 px beyaz çizginin yerini %8\'lik, 0.5 px bir çizgi aldı; açık camda siyah, koyu camda beyaz. `tint` ve `blur` hâlâ kendi değerini kurar; verdiğin `tint` iki temaya da uygulanır.',
        ),
      },
      {
        kind: 'improved',
        page: 'dialog',
        also: ['select', 'dropdown-menu', 'popover', 'menu'],
        text: t(
          'Everything that opens over the page wears one glass, tuned over a page of text: Dialog\'s pane, the list of a Select, a Dropdown Menu, a Popover, and a Menu with its submenus. A 10 px frost in place of 5 lets the lines behind sit back, so what is on the surface reads; 11% of the sharp page still shows through it. The tint is 60%, white on a light page and black on a dark one, what shows through is 1.5 times as vivid, and the bend stays close to the edge. The line at the edge is 0.3 px: black at 8% on light glass, white at 79% on dark. The controls these surfaces open from keep Button\'s glass, and `tint`, `blur` and `optics` on `GlassDialogContent` still set your own.',
          'Sayfanın üstüne açılan her şey artık tek bir cam taşıyor; yazı dolu bir sayfanın üstünde ayarlandı: Dialog\'un panosu, Select\'in listesi, Dropdown Menu, Popover ve alt menüleriyle Menu. 5 yerine 10 px buz arkadaki satırları geride bırakır, yüzeydeki yazı okunur; keskin sayfanın %11\'i yine de içinden görünür. Ton %60; açık sayfada beyaz, koyu sayfada siyah. Arkadan görünen 1.5 kat daha canlı, büküm de kenarın hemen yanında kalır. Kenardaki çizgi 0.3 px: açık camda %8 siyah, koyu camda %79 beyaz. Bu yüzeyleri açan kontroller Button\'ın camını korur; `GlassDialogContent` üzerindeki `tint`, `blur` ve `optics` hâlâ kendi değerini kurar.',
        ),
      },
      {
        kind: 'improved',
        page: 'search',
        text: t(
          'Search\'s rim is a button\'s: the faint white line it drew just inside its edge, under the rim light, is gone, so the light on its rim is as thin as on a Button. The dark hairline on its very edge stays.',
          'Search\'ün kenarı artık bir butonunki gibi: kenarın hemen içine, kenar ışığının altına çizdiği soluk beyaz çizgi kalktı; kenarındaki ışık bir Button\'daki kadar ince. En dış kenardaki koyu ince çizgi duruyor.',
        ),
      },
      {
        kind: 'improved',
        page: 'card',
        text: t(
          '`GlassOptics` has a third way to bend, `bendMode: \'bezel\'`: straight in from the rim, as light bends through a rounded bezel, by Glisse\'s own formula (github.com/0kzh/glisse, MIT). `bendDepth` is then the bevel\'s width as a share of half the glass, `refraction` how far it bends, and `zoom` and `rimShine` come with it; a bevel as wide as half the glass makes a lens. No component uses it by default. `optics.dark.tintColor` gives dark glass a tint colour of its own.',
          '`GlassOptics`\'e üçüncü bir büküm geldi, `bendMode: \'bezel\'`: ışığın yuvarlak bir pahtan geçerken büküldüğü gibi kenardan dümdüz içeri, Glisse\'in kendi formülüyle (github.com/0kzh/glisse, MIT). O zaman `bendDepth` pahın genişliğinin camın yarısına oranı, `refraction` ne kadar büküldüğüdür; `zoom` ve `rimShine` da onunla gelir. Camın yarısı kadar geniş bir pah bir mercek yapar. Hiçbir bileşen onu varsayılan olarak kullanmaz. `optics.dark.tintColor` koyu cama kendi ton rengini verir.',
        ),
      },
    ],
  },
  {
    version: '2.2.0',
    date: '2026-11-30',
    title: t('Dialog.', 'Dialog.'),
    changes: [
      {
        kind: 'new',
        page: 'dialog',
        text: t(
          'Dialog: a pane of glass that rises over the whole page. The page dims and waits; the pane comes up in the middle of the screen in Card\'s frosted glass, a little past its size, then settled, and sinks back faster than it came. It comes with a title, a description, a footer and Close parts, forms that close it once they are valid (`method="dialog"`), `inline` to keep it inside a frame, and a controller to open it from a menu item or from code. The inert page, the focus trap, Escape, the outside press and ARIA come from UI SDK.',
          'Dialog: bütün sayfanın üstüne yükselen bir cam pano. Sayfa kararıp bekler; pano ekranın ortasında Card\'ın buzlu camıyla yükselir, boyunu biraz aşıp yerine oturur ve geldiğinden hızlı geri çekilir. Başlık, açıklama, alt satır ve Close parçalarıyla, geçerli olduklarında onu kapatan formlarla (`method="dialog"`), onu bir çerçevenin içinde tutan `inline` ile ve bir menü öğesinden ya da koddan açmak için bir controller ile gelir. Etkisiz sayfa, odak tuzağı, Escape, dışarı basma ve ARIA UI SDK\'dan gelir.',
        ),
      },
    ],
  },
  {
    version: '2.1.2',
    date: '2026-11-28',
    title: t('Search: the field says when its results are closed.', 'Search: alan, sonuçları kapalıyken bunu söylüyor.'),
    changes: [
      {
        kind: 'fixed',
        page: 'search',
        text: t(
          'The field told screen readers its results were open at all times (`aria-expanded="true"`), also when it was empty or after Escape had emptied it. It now follows the glass: `true` while the results show, `false` when the field has closed over them.',
          'Alan, ekran okuyuculara sonuçlarının her zaman açık olduğunu söylüyordu (`aria-expanded="true"`); boşken de, Escape alanı boşalttıktan sonra da. Artık camı izliyor: sonuçlar görünürken `true`, alan üzerlerine kapanınca `false`.',
        ),
      },
    ],
  },
  {
    version: '2.1.1',
    date: '2026-11-28',
    title: t('Search: an example with other things to find.', 'Search: bulunacak başka şeylerle bir örnek.'),
    changes: [
      {
        kind: 'improved',
        page: 'search',
        text: t(
          'The example looks in other content: the people are companions of the Prophet (Bilal ibn Rabah, Muadh ibn Jabal, Musab ibn Umayr, Umar ibn al-Khattab), the apps are Quran, Prayer times and Qibla next to Calendar, Maps and Notes, and the files and actions follow them.',
          'Örnek başka bir içerikte arıyor: kişiler sahabeler (Bilal ibn Rabah, Muadh ibn Jabal, Musab ibn Umayr, Umar ibn al-Khattab), uygulamalar Calendar, Maps ve Notes\'un yanında Quran, Prayer times ve Qibla; dosyalar ve eylemler de onlara uyuyor.',
        ),
      },
    ],
  },
  {
    version: '2.1.0',
    date: '2026-11-28',
    title: t('Search: one field that looks in several layers.', 'Search: birkaç katmanda arayan tek alan.'),
    changes: [
      {
        kind: 'new',
        page: 'search',
        text: t(
          'Search (`GlassSearch`): a search field that looks in several layers at once. Left empty under focus or the pointer, it pulls its end back and lets its layers out as a string of droplets that grow, spread and let go of each other; typed in, they melt back, the best match completes the text and the field grows down into its results, with the layers that answered as chips. A layer can answer later (`search`), and its results join the list when they arrive. Behaviour is UI SDK\'s Command.',
          'Search (`GlassSearch`): aynı anda birkaç katmanda arayan arama alanı. Odak ya da imleç altında boş kalınca ucunu geri çeker ve katmanlarını büyüyen, yayılan ve birbirinden kopan bir damla dizisi olarak salar; yazınca damlalar geri erir, en iyi eşleşme yazıyı tamamlar ve alan aşağı doğru sonuçlarına büyür, cevap veren katmanlar da çip olarak dizilir. Bir katman sonradan cevap verebilir (`search`); sonuçları geldiklerinde listeye katılır. Davranış UI SDK\'nın Command\'ından gelir.',
        ),
      },
      {
        kind: 'improved',
        text: t(
          '`GlassLayer` draws a row of droplets: with more than one `data-glass-drop` child they bud off the body\'s end as a chain, each to the place its own element has (four at most), and tells each element where its droplet is (`--glass-drop-x`, `--glass-drop-size`, `--glass-drop-out`) so its content rides with the glass. `restHeight` shades glass that grows as if it were still the height it has at rest, so its rim, bend and shadow stay the same size. `optics.outlineAlpha` (with `outlineColor` and `outlineWidth`) draws a hairline on the very edge of clear glass, outside the rim line.',
          '`GlassLayer` bir sıra damla çizer: birden fazla `data-glass-drop` çocuğu varsa gövdenin ucundan zincir hâlinde ayrılır, her biri kendi öğesinin durduğu yere gider (en fazla dört); her öğeye damlasının nerede olduğunu da söyler (`--glass-drop-x`, `--glass-drop-size`, `--glass-drop-out`), böylece içeriği camla birlikte gider. `restHeight`, büyüyen camı durduğu hâlin yüksekliğindeymiş gibi gölgelendirir; kenarı, bükmesi ve gölgesi aynı boyda kalır. `optics.outlineAlpha` (`outlineColor` ve `outlineWidth` ile) berrak camın en dış kenarına, kenar çizgisinin dışına ince bir çizgi çizer.',
        ),
      },
    ],
  },
  {
    version: '2.0.9',
    date: '2026-11-28',
    title: t('A shorter landing page: slide the glass to open the docs.', 'Daha kısa bir ana sayfa: camı kaydır, doküman açılsın.'),
    changes: [
      {
        kind: 'improved',
        text: t(
          'The landing page holds one glass now: a Slide to Confirm in the hero, the page\'s call to action, opens the docs. The components are a line of names under it, each one its page; the live tiles moved to the docs index.',
          'Ana sayfada artık tek bir cam var: hero\'daki Slide to Confirm sayfanın çağrısı, kaydırınca doküman açılıyor. Bileşenler altında bir isim satırı, her biri kendi sayfasına gidiyor; canlı kutular doküman girişine taşındı.',
        ),
      },
    ],
  },
  {
    version: '2.0.8',
    date: '2026-11-28',
    title: t('The sitemap lists the pages, and only the pages.', 'Site haritası sayfaları, yalnızca sayfaları listeliyor.'),
    changes: [
      {
        kind: 'fixed',
        text: t(
          'The sitemap also listed the anchors and filters of the changelog and the Markdown files, which search engines read as copies of the same page. It now holds one address per page.',
          'Site haritası sürüm notlarının çapalarını ve filtrelerini, bir de Markdown dosyalarını listeliyordu; arama motorları bunları aynı sayfanın kopyası olarak okuyordu. Artık her sayfa için tek adres var.',
        ),
      },
    ],
  },
  {
    version: '2.0.7',
    date: '2026-11-28',
    title: t('Every page opens at its own address, with no redirect on the way.', 'Her sayfa kendi adresinde açılıyor, yolda yönlendirme yok.'),
    changes: [
      {
        kind: 'fixed',
        text: t(
          'A page such as /docs/button used to send the browser on to /docs/button/ before it opened. It now opens where it is, so an old onemorethink.dev link arrives in one step instead of two.',
          '/docs/button gibi bir sayfa açılmadan önce tarayıcıyı /docs/button/ adresine gönderiyordu. Artık olduğu yerde açılıyor; eski bir onemorethink.dev bağlantısı iki adım yerine tek adımda varıyor.',
        ),
      },
      {
        kind: 'fixed',
        text: t(
          'An address that does not exist showed the home page. It now shows the "Page not found" page.',
          'Var olmayan bir adres ana sayfayı gösteriyordu. Artık "Sayfa bulunamadı" sayfasını gösteriyor.',
        ),
      },
    ],
  },
  {
    version: '2.0.6',
    date: '2026-11-28',
    title: t('Search engines find the site at its new address.', 'Arama motorları siteyi yeni adresinde buluyor.'),
    changes: [
      {
        kind: 'improved',
        text: t(
          'Every page says which address it lives at when it is shared, and the home page tells search engines the name of the site, the code it documents and who publishes it.',
          'Her sayfa paylaşıldığında hangi adreste durduğunu söylüyor; ana sayfa da arama motorlarına sitenin adını, anlattığı kodu ve yayıncısını bildiriyor.',
        ),
      },
    ],
  },
  {
    version: '2.0.5',
    date: '2026-11-27',
    title: t('The site moved to liquidglass.onemorethink.dev.', 'Site liquidglass.onemorethink.dev adresine taşındı.'),
    changes: [
      {
        kind: 'improved',
        text: t(
          'Docs, install commands, the registry and the llms files now use liquidglass.onemorethink.dev. The old onemorethink.dev addresses for the docs, the registry and the llms files redirect to the same page here; onemorethink.dev itself is now the OneMoreThink page.',
          'Dokümanlar, kurulum komutları, registry ve llms dosyaları artık liquidglass.onemorethink.dev adresini kullanıyor. Dokümanların, registry\'nin ve llms dosyalarının eski onemorethink.dev adresleri buradaki aynı sayfaya yönleniyor; onemorethink.dev\'in kendisi artık OneMoreThink sayfası.',
        ),
      },
      {
        kind: 'improved',
        text: t(
          'The header carries the name as text, "Liquid" light and "Glass" heavy. The drawn logo stays in the footer.',
          'Başlıkta ad artık yazıyla duruyor: "Liquid" ince, "Glass" kalın. Çizilmiş logo altbilgide kalıyor.',
        ),
      },
      {
        kind: 'removed',
        text: t('The brand page is gone; its address redirects to the home page.', 'Marka sayfası kaldırıldı; adresi ana sayfaya yönleniyor.'),
      },
    ],
  },
  {
    version: '2.0.4',
    date: '2026-11-25',
    title: t('Card: the rows behind it run edge to edge.', 'Card: arkasındaki sıralar kenardan kenara uzanıyor.'),
    changes: [
      {
        kind: 'improved',
        page: 'card',
        text: t(
          'In the Card example the rows of colour run from one side of the stage to the other, with no padding at the sides, and fade in at both ends through an SVG mask instead of a progressive blur.',
          'Card örneğinde renk sıraları sahnenin bir yanından öbür yanına, yanlarda boşluk olmadan uzanıyor ve iki uçta kademeli bulanıklık yerine bir SVG maskeyle beliriyor.',
        ),
      },
    ],
  },
  {
    version: '2.0.3',
    date: '2026-11-25',
    title: t('Card: far less to paint, upload and copy on every frame.', 'Card: her karede boyanan, yüklenen ve kopyalanan çok daha az.'),
    changes: [
      {
        kind: 'improved',
        page: 'card',
        text: t(
          'A Card kept room under its glass for a drop shadow it does not cast (its shadow is CSS): close to half of its canvas was empty, and was still painted, uploaded, shaded and copied on every frame. Glass that casts no shadow now keeps no room for one. The rows that went were all empty.',
          'Card, camının altında atmadığı bir gölge için yer tutuyordu (gölgesi CSS): tuvalinin yarıya yakını boştu ve yine de her karede boyanıyor, yükleniyor, gölgelendiriliyor ve kopyalanıyordu. Gölge atmayan cam artık gölge için yer tutmuyor. Giden satırların hepsi boştu.',
        ),
      },
      {
        kind: 'improved',
        page: 'card',
        text: t(
          'Glass frosted all over never reads the page at full size: every reading is a few mip levels up. The page is now painted that much smaller to begin with (a quarter or a sixteenth of the pixels), so there is that much less to paint, upload and build mipmaps from, which counts most on a phone. A 176 px live card on a double-density screen sent 256,000 pixels of the page to the GPU on every frame and now sends 11,000. Against the full picture the glass differs by 3 levels in 255 at most.',
          'Baştan sona buzlu cam, sayfayı hiçbir zaman tam boyutta okumaz: her okuma birkaç mip seviyesi yukarıdandır. Sayfa artık baştan o kadar küçük boyanıyor (piksellerin dörtte biri ya da on altıda biri); boyanacak, yüklenecek ve mipmap\'i kurulacak o kadar az şey kalıyor. Bu en çok telefonda fark eder. Çift yoğunluklu ekranda 176 px\'lik canlı bir kart her karede sayfanın 256.000 pikselini GPU\'ya yolluyordu, şimdi 11.000. Tam resimle karşılaştırıldığında cam 255 üzerinden en çok 3 seviye farklı.',
        ),
      },
    ],
  },
  {
    version: '2.0.2',
    date: '2026-11-25',
    title: t('The engine does less: nothing at rest, and far less for the GPU.', 'Motor daha az iş yapıyor: boştayken hiç, çizerken GPU\'ya çok daha az.'),
    changes: [
      {
        kind: 'fixed',
        page: 'menu',
        also: ['popover'],
        text: t(
          'A Menu or a Popover that was shut asked the engine for a new frame on every frame, for as long as it was on the page: the loop never stopped, and the browser went through a whole frame of its own each time with nothing moving. It now says once that it has landed, and the page is still again.',
          'Kapalı duran bir Menu ya da Popover, sayfada olduğu sürece her karede motordan yeni bir kare istiyordu: döngü hiç durmuyor, hiçbir şey kıpırdamazken tarayıcı her seferinde baştan sona bir kare işliyordu. Artık yerine oturduğunu bir kez söylüyor ve sayfa yeniden duruyor.',
        ),
      },
      {
        kind: 'fixed',
        page: 'badge',
        text: t(
          'Once its glass has drawn, a Badge hides its plain CSS look, but the marquee in that look kept running unseen. It ran on the main thread, so on every frame of anything else on the page the browser worked out all of the page\'s layers again: several milliseconds a frame, on every page with a Badge. The hidden marquee now stops; without WebGL2 it runs as before.',
          'Camı çizildikten sonra Badge düz CSS görünümünü gizler, ama o görünümdeki kayan yazı görünmeden çalışmaya devam ediyordu. Ana iş parçacığında çalıştığı için, sayfadaki başka herhangi bir şeyin her karesinde tarayıcı sayfanın bütün katmanlarını yeniden hesaplıyordu: Badge olan her sayfada kare başına birkaç milisaniye. Gizlenen kayan yazı artık duruyor; WebGL2 yoksa eskisi gibi çalışıyor.',
        ),
      },
      {
        kind: 'improved',
        page: 'card',
        text: t(
          'The frost of a Card is 32 readings of the page for every pixel of the glass, most of what the GPU does for it. On large frosted glass (a canvas of about 0.3 megapixels or more, so mostly on high-density screens) the frost is now worked out first, into a picture a half or a third of the size, and the glass reads it; along the rim it is still worked out in full. Measured on one GPU, that is about a fifth less GPU time on a 0.36 megapixel card and three quarters less on a 1.9 megapixel one. The two pictures differ by 5 levels in 255 at most; smaller cards are drawn exactly as before.',
          'Card\'ın buzlanması, camın her pikseli için sayfadan 32 okuma demek; GPU\'nun onun için yaptığı işin çoğu bu. Büyük buzlu camda (tuvali yaklaşık 0,3 megapiksel ve üstü, yani çoğunlukla yüksek yoğunluklu ekranlarda) buzlanma artık önce yarı ya da üçte bir boyutunda bir resme hesaplanıyor ve cam onu okuyor; kenar boyunca yine tam hesaplanıyor. Tek bir GPU\'da ölçüldüğünde bu, 0,36 megapiksellik kartta yaklaşık beşte bir, 1,9 megapiksellik kartta dörtte üç daha az GPU süresi. İki resim arasındaki fark 255 üzerinden en çok 5 seviye; daha küçük kartlar eskisiyle birebir aynı çiziliyor.',
        ),
      },
      {
        kind: 'fixed',
        page: 'slider',
        also: ['switch', 'checkbox'],
        text: t(
          'Slider, Switch and Checkbox share one WebGL canvas, and it was resized to each control before that control was drawn: with controls of different sizes on screen, every control got a new drawing buffer on every frame, the costliest call on such a page by far. The canvas now only grows, and each control is drawn into a corner of it.',
          'Slider, Switch ve Checkbox tek bir WebGL tuvalini paylaşır; bu tuval her kontrol çizilmeden önce onun boyutuna getiriliyordu: ekranda farklı boyutlarda kontroller varken her kontrol her karede yeni bir çizim arabelleği alıyordu, böyle bir sayfadaki açık ara en pahalı çağrı buydu. Tuval artık yalnızca büyüyor ve her kontrol onun bir köşesine çiziliyor.',
        ),
      },
      {
        kind: 'improved',
        text: t(
          'The engine asks nothing of the GPU for a frame that would come out as the one already on the canvas, sends only the uniforms that changed, and writes a new picture of the page into the texture it has instead of having one allocated each time. The canvases those pictures are painted on are kept per size, no longer resized for every glass in turn.',
          'Motor, tuvaldekinin aynısı çıkacak bir kare için GPU\'dan hiçbir şey istemiyor, yalnızca değişen uniform\'ları gönderiyor ve sayfanın yeni resmini her seferinde yeni bir doku ayırtmak yerine elindeki dokuya yazıyor. Bu resimlerin boyandığı tuvaller boyuta göre saklanıyor; artık sırayla her cam için yeniden boyutlanmıyor.',
        ),
      },
      {
        kind: 'improved',
        page: 'select',
        also: ['dropdown-menu', 'popover', 'menu'],
        text: t(
          'The control of a surface that opens keeps its picture of the page while the page scrolls under it, as a Button does, instead of painting the page again on every frame of a scroll. Reading the page for any glass also leaves out sooner what lies outside it.',
          'Açılan bir yüzeyin kontrolü, sayfa altından kayarken sayfanın resmini bir Button gibi koruyor; kaydırmanın her karesinde sayfayı yeniden boyamıyor. Herhangi bir cam için sayfa okunurken camın dışında kalanlar da artık daha erken eleniyor.',
        ),
      },
      {
        kind: 'fixed',
        text: t(
          'The site, the README and the introduction said one WebGL2 shader draws every component. Slider, Switch and Checkbox are drawn by a renderer of their own, built on three.js, so the line now reads "React components drawn in WebGL2", and the introduction says which components that renderer draws.',
          'Site, README ve giriş sayfası bütün bileşenleri tek bir WebGL2 gölgelendiricisinin çizdiğini söylüyordu. Slider, Switch ve Checkbox ise three.js üzerine kurulu kendi çizicisiyle çiziliyor; cümle artık "WebGL2 ile çizilen React bileşenleri" ve giriş sayfası o çizicinin hangi bileşenleri çizdiğini söylüyor.',
        ),
      },
    ],
  },
  {
    version: '2.0.1',
    date: '2026-11-25',
    title: t('Button: an example with every prop side by side.', 'Button: bütün prop\'ların yan yana durduğu bir örnek.'),
    changes: [
      {
        kind: 'improved',
        page: 'button',
        text: t(
          'The Examples section is back on this page with one example, "Every prop, side by side": one row per prop (`material`, `tint`, `size`, `icon`, `pull`), with clear and tinted buttons of different colours next to each other, close enough to melt into one another when you pull one.',
          'Örnekler bölümü tek bir örnekle bu sayfaya geri geldi, "Bütün prop\'lar yan yana": her prop için bir satır (`material`, `tint`, `size`, `icon`, `pull`), farklı renklerde berrak ve renkli butonlar yan yana, birini çekince birbirine kaynaşacak kadar yakın.',
        ),
      },
    ],
  },
  {
    version: '2.0.0',
    date: '2026-11-24',
    title: t('Buttons melt into each other as they come near.', 'Butonlar birbirine yaklaşınca kaynaşıyor.'),
    changes: [
      {
        kind: 'improved',
        page: 'button',
        also: ['action-button', 'button-group'],
        text: t(
          'Cohesion: two buttons that come near each other melt into one body, as two drops of liquid do (the fusion of Liquid Glass Studio, MIT). Within reach the sides that face each other lean out, nearer still a bridge forms between them, and it thins and lets go as they part, whatever brings them together: a pull, a swell, the layout. Each glass keeps its own canvas and draws its side of the bridge; across it the two share their bevel, bend, tint and shadow, so the line where they meet does not show. Joined, hold one and part of the light of the press runs on into the other (a little of it by default, `light` in `COHESION`). Pull the round button towards the wide one in the "Hold and drag" example to see it. The engine does it for every button (`COHESION` in `engine.ts`); a card, a menu or a lens never melts.',
          'Kohezyon: birbirine yaklaşan iki buton, iki damla sıvı gibi tek gövdede kaynaşıyor (Liquid Glass Studio\'daki kaynaşma, MIT). Erime girince birbirine bakan kenarlar dışa doğru uzanıyor, daha da yaklaşınca aralarında bir köprü oluşuyor, ayrılırken köprü incelip kopuyor. Onları neyin yaklaştırdığı fark etmiyor: çekiş, şişme ya da yerleşim. Her cam kendi tuvalini koruyor ve köprünün kendi yarısını çiziyor; köprü boyunca ikisi kenar eğimini, bükülmeyi, rengi ve gölgeyi paylaşıyor, bu yüzden buluştukları çizgi görünmüyor. Birleşince birini basılı tut, basışın ışığının bir kısmı ötekine de akar (varsayılan olarak azı; `COHESION` içinde `light`). Görmek için "Basılı tutup çek" örneğindeki yuvarlak butonu geniş olana doğru çek. Motor bunu her buton için yapıyor (`engine.ts` içinde `COHESION`); kart, menü ya da mercek asla kaynaşmıyor.',
        ),
      },
      {
        kind: 'fixed',
        page: 'button',
        text: t(
          'The rim of clear glass mirrors a picture of what lies around it, taken now and then. Taken while a neighbour was still lit by a press (or swollen), it could keep that light on the rim after it had gone, until the pointer came back over the glass. While anything on the page moves or is lit, the glass now keeps the picture it has, and takes a new one at once when all is still.',
          'Şeffaf camın kenarı, çevresinin arada bir çekilen bir resmini yansıtır. Bu resim, bir komşu hâlâ basışın ışığıyla yanarken (ya da şişmişken) çekilirse, o ışık söndükten sonra da kenarda kalabiliyordu; imleç camın üzerine geri gelene kadar. Sayfada bir şey hareket ederken ya da yanarken cam artık elindeki resmi koruyor ve her şey durunca hemen yenisini çekiyor.',
        ),
      },
    ],
  },
  {
    version: '1.7.4',
    date: '2026-11-24',
    title: t('No magenta line as a Menu opens in Safari.', 'Safari\'de Menu açılırken mor çizgi yok.'),
    changes: [
      {
        kind: 'fixed',
        page: 'menu',
        also: ['dropdown-menu'],
        text: t(
          'Menu: in Safari on iPhone, a thin magenta line could show down the right side of the list for a frame or two as it came into focus. The list comes out of a blur while the glass, still smaller than the list, cuts it to its own shape, and WebKit draws a blur of under about a pixel and a half on a list cut that way with that line. The blur now ends at two device pixels instead of thinning to nothing. A Dropdown Menu with `over` brings its list in the same way, and its blur ends there too.',
          'Menu: iPhone\'da Safari\'de liste netleşirken bir iki kare boyunca listenin sağ kenarında ince, mor bir çizgi görünebiliyordu. Liste bir bulanıklıktan çıkıyor; bu sırada listeden henüz küçük olan cam onu kendi şekline kesiyor. WebKit böyle kesilmiş bir listede bir buçuk pikselden küçük bir bulanıklığı o çizgiyle çiziyor. Bulanıklık artık hiçe incelmek yerine iki cihaz pikselinde bitiyor. `over` ile açılan Dropdown Menu da listesini aynı yolla getiriyor; onun bulanıklığı da artık orada bitiyor.',
        ),
      },
    ],
  },
  {
    version: '1.7.3',
    date: '2026-11-24',
    title: t('A Menu out of a button group, and no line where the glass leaves its control.', 'Buton grubundan açılan Menu ve camın kontrolünden ayrıldığı yerde çizgi yok.'),
    changes: [
      {
        kind: 'improved',
        page: 'menu',
        text: t(
          'Menu opens out of a button group: `GlassMenuTrigger asChild` puts the trigger on an item of a GlassButtonGroup, and the whole group\'s glass grows into the menu. The three dots of the Button Group example are now a Menu.',
          'Menu artık bir buton grubundan açılabiliyor: `GlassMenuTrigger asChild` tetikleyiciyi bir GlassButtonGroup öğesine koyar ve menüye doğru bütün grubun camı büyür. Button Group örneğindeki üç nokta artık bir Menu.',
        ),
      },
      {
        kind: 'improved',
        page: 'menu',
        text: t(
          'The Menu page and its tile on the landing page now open with the menu button itself: the three dots that grow into a menu with a submenu. The four buttons that open to four sides moved down to "On any side".',
          'Menu sayfası ve açılış sayfasındaki karosu artık doğrudan menü butonuyla açılıyor: alt menülü bir menüye doğru büyüyen üç nokta. Dört yana açılan dört buton aşağıya, "Her yana" bölümüne taşındı.',
        ),
      },
      {
        kind: 'fixed',
        also: ['select', 'dropdown-menu', 'popover'],
        page: 'menu',
        text: t(
          'Menu, Select, Dropdown Menu and Popover: while the glass was on its way out of its control or back in, a thin dark line could show across it at the edge of the control, and the control\'s own box could look lighter than the rest. The glass is drawn there by two canvases, the control\'s and the surface\'s, that meet at the control\'s edge: each was cut at the same line, so both were half drawn along it and the page showed through, and the light of the press lit the control\'s side alone. The control\'s canvas now reaches a pixel under the surface\'s, and the surface\'s takes the same light.',
          'Menu, Select, Dropdown Menu ve Popover: cam kontrolünden çıkarken ya da geri dönerken, kontrolün kenarında camın üzerinde ince, koyu bir çizgi görünebiliyor ve kontrolün kendi kutusu camın geri kalanından açık görünebiliyordu. Cam orada iki tuvalle çiziliyor, kontrolünkü ve yüzeyinki; ikisi kontrolün kenarında buluşuyor. İkisi de aynı çizgiden kesildiği için o çizgi boyunca ikisi de yarım çiziliyor ve sayfa aradan görünüyordu; basışın ışığı da yalnız kontrol tarafını yakıyordu. Kontrolün tuvali artık yüzeyinkinin bir piksel altına uzanıyor ve yüzeyinki de aynı ışığı alıyor.',
        ),
      },
      {
        kind: 'improved',
        also: ['menu', 'select', 'dropdown-menu', 'popover'],
        text: t(
          'Select, Dropdown Menu, Popover and Menu: on the way out the content fades sooner, ahead of the glass. Popover and an over-the-control Dropdown Menu take it in 0.12 s instead of 0.24 s, Select and Dropdown Menu no longer keep it until the glass is nearly back in: it is gone in 0.07 s, and Menu no longer waits for the glass to shrink: its content is gone in 0.12 s.',
          'Select, Dropdown Menu, Popover ve Menu: kapanırken içerik camın önünde, daha çabuk saydamlaşıyor. Popover ve kontrolün üzerinde açılan Dropdown Menu bunu 0,24 sn yerine 0,12 sn\'de, Select ve Dropdown Menu içeriği artık cam neredeyse geri girene kadar tutmuyor, 0,07 sn\'de söndürüyor; Menu de artık camın küçülmesini beklemiyor, içeriği 0,12 sn\'de gidiyor.',
        ),
      },
      {
        kind: 'improved',
        page: 'menu',
        text: t(
          'Menu: the moment its glass is a button again, the button swells once as under a hover and lets go, as Select, Dropdown Menu and Popover already did.',
          'Menu: camı yeniden düğme olduğu anda düğme, üzerine gelinmiş gibi bir kez şişip bırakıyor; Select, Dropdown Menu ve Popover zaten böyle yapıyordu.',
        ),
      },
      {
        kind: 'improved',
        text: t(
          'Docs: a component changed since the last one was added now says so with an Updated pill beside its name, in the sidebar and on its page.',
          'Dokümantasyon: son bileşen eklendiğinden beri değişen bir bileşenin adının yanında, kenar çubuğunda ve kendi sayfasında artık Güncellendi yazıyor.',
        ),
      },
    ],
  },
  {
    version: '1.7.2',
    date: '2026-11-24',
    title: t('Controls that open something: hold, pull, let go.', 'Bir şey açan kontroller: basılı tut, çekiştir, bırak.'),
    changes: [
      {
        kind: 'improved',
        also: ['menu', 'select', 'dropdown-menu', 'popover'],
        text: t(
          'Select, Dropdown Menu, Popover and Menu: the control that opens the surface is now held like a button. Press and hold it and it stays shut: it swells, lights up and, dragged, comes after the pointer and stretches as any button does (`PULL` in `engine.ts`). The surface opens when you let go on the control, and its opening starts from wherever the pull has the glass at that moment. Let go away from the control and nothing opens. Before, a mouse press opened a menu or a list at once, so there was nothing to hold. A press on an open control still closes it at once, and touch and the keyboard are as they were. Choosing an item by pressing the control, dragging to the item and letting go is gone.',
          'Select, Dropdown Menu, Popover ve Menu: yüzeyi açan kontrol artık bir buton gibi basılı tutulabiliyor. Basılı tuttuğunda kapalı kalır: şişer, ışıklanır; sürüklersen her buton gibi imlecin peşinden gelir ve esner (`engine.ts` içindeki `PULL`). Yüzey, kontrolün üzerinde bıraktığında açılır ve açılış, çekişin camı o an getirdiği yerden başlar. Kontrolün uzağında bırakırsan hiçbir şey açılmaz. Önceden fareyle basmak menüyü ya da listeyi hemen açıyordu, yani basılı tutacak bir şey yoktu. Açık bir kontrole basmak onu yine hemen kapatır; dokunma ve klavye eskisi gibidir. Kontrole basıp bir öğeye sürükleyerek bırakıp seçmek artık yok.',
        ),
      },
      {
        kind: 'improved',
        text: t(
          'The light of a press now follows one rule, kept in the engine. A button is lit by the flash of a press (`GLOW` in `engine.ts`): light comes up where the press lands, stays for a moment even on a quick click, then fades as it spreads; Space and Enter start it at the centre. Button, Action Button and Button Group take it now, as the controls of Select, Dropdown Menu, Popover and Menu do. A surface is lit by the soft light of 1.7.1 alone (`LIGHT`), where the press lands and for as long as it is held: Card, and the list or the menu a control opens. A surface that holds choices also lights up around a choice pressed in it, with a wide, soft light that stays inside the glass: the lists of Select, Dropdown Menu and Popover had it, and a Menu, its submenus and any card with rows take it now, from the engine. On every surface a control opens, the soft light is now measured from the surface itself, so it lands where the press does; before, it was measured from the control and mostly missed. The press that opens a Menu lights its button and fades there, without widening over the menu. A view tells the engine that it is a button (`button: true`); everything else is a surface.',
          'Basış ışığı artık motorda duran tek bir kurala bağlı. Buton, basışın parlamasıyla ışıklanır (`engine.ts` içindeki `GLOW`): ışık basışın indiği yerde yanar, hızlı bir tıklamada bile bir an kalır, sonra yayılarak söner; Space ve Enter onu ortadan başlatır. Button, Action Button ve Button Group artık bu ışığı alıyor; Select, Dropdown Menu, Popover ve Menu kontrolleri zaten alıyordu. Yüzey ise yalnızca 1.7.1\'in yumuşak ışığıyla (`LIGHT`) ışıklanır: basışın indiği yerde, basılı tutulduğu sürece. Card ve bir kontrolün açtığı liste ya da menü böyledir. Seçenek tutan yüzey ayrıca, içinde basılan seçeneğin çevresinde camın içinde kalan geniş, yumuşak bir ışıkla yanar: Select, Dropdown Menu ve Popover listelerinde bu vardı; Menu, alt menüleri ve satırlı kartlar da artık motordan alıyor. Bir kontrolün açtığı her yüzeyde yumuşak ışık artık yüzeyin kendisinden ölçülüyor, yani bastığın yere düşüyor; önceden kontrolden ölçülüyor ve çoğu zaman ıskalıyordu. Menu\'yü açan basış butonunu yakar ve ışık orada söner, menünün üzerine yayılmaz. Bir cam motora buton olduğunu söyler (`button: true`); geri kalan her şey yüzeydir.',
        ),
      },
      {
        kind: 'improved',
        text: t(
          'Pulled glass now draws its own stretch. Before, the whole picture was pulled out of shape with the button: the round ends went oval and what showed through the glass stretched with it. Now the glass stays a pill with round ends, as long and as thin as the pull makes it, and bends what really lies behind it, which stays where it is. A round button becomes a short pill. Button, Action Button, Button Group and the controls of Select, Dropdown Menu, Popover and Menu all do. The label still stretches with the button. A frame of a pull costs what it did (measured: 0.5 to 0.7 ms either way).',
          'Çekilen cam artık esnemesini kendisi çiziyor. Önceden bütün görüntü butonla birlikte geriliyordu: yuvarlak uçlar ovalleşiyor, camın içinden görünen de onunla uzuyordu. Artık cam, uçları yuvarlak bir hap olarak kalır, çekişin yaptığı kadar uzun ve ince; arkasında gerçekten ne varsa onu büker, arkadaki de yerinde durur. Yuvarlak buton kısa bir hapa dönüşür. Button, Action Button, Button Group ile Select, Dropdown Menu, Popover ve Menu kontrolleri böyle çalışır. Etiket yine butonla birlikte esner. Çekişin bir karesi eskisi kadar tutar (ölçüldü: iki durumda da 0,5–0,7 ms).',
        ),
      },
    ],
  },
  {
    version: '1.7.1',
    date: '2026-11-24',
    title: t('Glass lights up where it is pressed.', 'Cam, basıldığı yerde ışıklanıyor.'),
    changes: [
      {
        kind: 'improved',
        text: t(
          'Glass now lights up from within where it is pressed. Press a control and the light comes up where the press landed and stays there for as long as you hold; Space and Enter light the middle. Let go and it sinks back. The light follows nothing, and a pointer that only rests on the glass lights nothing. The light is white laid over the glass, strongest where the press landed and gone at its radius, and it never leaves the glass. Button, Action Button, Button Group, Badge, Slide to Confirm, Card, Slider, Switch and Checkbox take it, and the Tabs lens while it is held. Select, Dropdown Menu, Popover and Menu take it too, and keep the light of their own on top of it: the press that opens one lights it where it landed. On the first three that light widens with the surface as it opens; on Menu it stays where it is and fades. Its numbers are `LIGHT` in `engine.ts`; `on: false` there turns it off. The light is that of Glass HQ\'s liquid-glass (MIT).',
          'Cam artık basıldığı yerde içten ışıklanıyor. Bir kontrole bastığında ışık bastığın yerde yanar ve basılı tuttuğun sürece orada kalır; Space ve Enter camın ortasını yakar. Bırakınca söner. Işık hiçbir şeyi izlemez; yalnızca üzerinde duran imleç de hiçbir şeyi yakmaz. Işık, camın üzerine bindirilen beyazdır: bastığın yerde en güçlüdür, yarıçapının ucunda biter ve camın dışına taşmaz. Button, Action Button, Button Group, Badge, Slide to Confirm, Card, Slider, Switch ve Checkbox bu ışığı alır; Tabs merceği de basılı tutulurken. Select, Dropdown Menu, Popover ve Menu de bu ışığı alır ve bunun üstüne kendi ışıklarını korur: birini açan basış onu bastığın yerde yakar. İlk üçünde bu ışık yüzey açılırken onunla birlikte genişler; Menu\'de olduğu yerde kalır ve söner. Sayıları `engine.ts` içindeki `LIGHT` sabitindedir; oradaki `on: false` ışığı kapatır. Işık, Glass HQ\'nun liquid-glass kütüphanesindekidir (MIT).',
        ),
      },
    ],
  },
  {
    version: '1.7.0',
    date: '2026-11-24',
    title: t('Menu.', 'Menu.'),
    changes: [
      {
        kind: 'new',
        page: 'menu',
        text: t(
          'Menu: a menu its button grows into. The button\'s own glass pours towards where the menu lies (below, above or beside it), the edge that faces the menu ahead of the rest, and runs the same way back to close; a close turned round half way carries on from where it is. It comes with submenus, checkbox and radio items, groups with a label and shortcuts. Keyboard, typeahead, focus, positioning and ARIA come from UI SDK. The motion is that of Glass HQ\'s liquid-glass (MIT), ported onto the kit\'s own engine.',
          'Menu: butonunun büyüyerek dönüştüğü menü. Butonun kendi camı menünün durduğu yere (alta, üste ya da yana) akar; menüye bakan kenar önden gider. Kapanış aynı yolu geri gider; yarı yolda geri çevrilen kapanış bulunduğu yerden devam eder. Alt menüler, onay ve seçim öğeleri, etiketli gruplar ve kısayollarla gelir. Klavye, harfle arama, odak, konumlandırma ve ARIA UI SDK\'dan gelir. Hareket, Glass HQ\'nun liquid-glass kütüphanesindekidir (MIT); kitin kendi motoruna taşındı.',
        ),
      },
      {
        kind: 'improved',
        page: 'menu',
        text: t(
          '`GlassPopup` has a third way out: `useGlassPopup({ opening: \'grow\' })` grows a control\'s glass into the surface it opens, wherever that surface lies. One shape on one spring, drawn by one canvas once the label has gone, and the page behind is read once per opening. Its numbers are `MENU` in `engine.ts`. Select, Dropdown Menu and Popover keep their own motion.',
          '`GlassPopup`\'a üçüncü bir açılış geldi: `useGlassPopup({ opening: \'grow\' })`, kontrolün camını açtığı yüzeye, yüzey nerede duruyorsa oraya doğru büyütür. Tek yay üzerinde tek şekil; etiket gittikten sonra tek bir tuval çizer, arkadaki sayfa da her açılışta bir kez okunur. Sayıları `engine.ts` içindeki `MENU` sabitindedir. Select, Dropdown Menu ve Popover kendi hareketlerini korur.',
        ),
      },
    ],
  },
  {
    version: '1.6.13',
    date: '2026-11-24',
    title: t('Reflections: softer, stronger, closer to the rim.', 'Yansımalar: daha yumuşak, daha güçlü, kenara daha yakın.'),
    changes: [
      {
        kind: 'improved',
        text: t(
          'What the rim of clear glass mirrors of its neighbours has been retuned. A neighbour now shows more strongly just inside the rim, as a soft wash of its colour rather than a picture of itself. The wash is shallower (about half as deep) and fades evenly inwards. The rim also looks less far, so a neighbour has to be nearer to show. The values are `MIRROR` in `engine.ts`.',
          'Şeffaf camın kenarının komşularından yansıttığı görüntü yeniden ayarlandı. Komşu artık kenarın hemen içinde daha güçlü görünüyor; kendi resmi gibi değil, renginin yumuşak bir ışığı olarak. Bu ışık daha sığ (yaklaşık yarı derinlikte) ve içeri doğru eşit biçimde sönüyor. Kenar da daha yakına bakıyor: komşunun görünmesi için daha yakın olması gerekiyor. Değerler `engine.ts` içindeki `MIRROR` sabitinde.',
        ),
      },
    ],
  },
  {
    version: '1.6.12',
    date: '2026-11-24',
    title: t('Buttons: hold one and pull.', 'Butonlar: basılı tut, çekiştir.'),
    changes: [
      {
        kind: 'improved',
        page: 'button',
        text: t(
          'A new `pull` prop on Button and GlassLayer. A pointer that holds the glass and drags away pulls it after itself: it follows a little way through a rubber band, stretches along the pull and thins across it, and swings back like gel when let go. Small glass (up to 72 px) follows from the point it was pressed at, larger glass once the pointer is past its edge. It is for buttons, and on by default on all of them: Button, Action Button and Button Group (`pull={false}` on Button or GlassLayer keeps one in its place). No other glass is pulled. The engine does it; its numbers are `PULL` in `engine.ts`, and `on: false` there turns it off everywhere. The motion is that of Glass HQ\'s liquid-glass (MIT), ported onto the kit\'s engine.',
          'Button ve GlassLayer\'a yeni bir `pull` prop\'u geldi. Camı basılı tutup uzağa sürükleyen imleç onu peşinden çeker: cam bir lastik bantla biraz gelir, çekiş yönünde uzar, karşı yönde incelir; bırakınca jöle gibi yerine yaylanır. Küçük cam (72 px\'e kadar) basıldığı noktadan itibaren imleci izler, daha büyüğü imleç kenarını geçince. Butonlar içindir ve hepsinde varsayılan olarak açıktır: Button, Action Button ve Button Group (Button ya da GlassLayer üzerindeki `pull={false}` birini yerinde tutar). Başka hiçbir cam çekilmez. İşi motor yapar; sayıları `engine.ts` içindeki `PULL` sabitindedir, oradaki `on: false` hepsini kapatır. Hareket, Glass HQ\'nun liquid-glass kütüphanesindekinin (MIT) kit motoruna aktarılmış hâli.',
        ),
      },
    ],
  },
  {
    version: '1.6.11',
    date: '2026-11-24',
    title: t('Dropdown Menu: icons come back with the label, the list stays inside the glass.', 'Dropdown Menu: ikonlar yazıyla birlikte geri geliyor, liste camın içinde kalıyor.'),
    changes: [
      {
        kind: 'fixed',
        page: 'dropdown-menu',
        text: t(
          'With `over`, an icon on the control (the three dots of a Button Group, an icon beside a label) now comes back with the letters, out of the same blur and dark, instead of fading in on its own ahead of them.',
          '`over` ile kontroldeki ikon (Button Group\'un üç noktası, yazının yanındaki ikon) artık harflerle birlikte, aynı bulanıklıktan ve karanlıktan geri geliyor; onlardan önce kendi başına belirmiyor.',
        ),
      },
      {
        kind: 'fixed',
        page: 'dropdown-menu',
        text: t(
          'With `over`, the list no longer has its corners cut off while the surface is still round: it shrinks a little more until it fits inside the glass.',
          '`over` ile yüzey henüz yuvarlakken listenin köşeleri artık kesilmiyor: liste cama sığana dek biraz daha küçük kalıyor.',
        ),
      },
      {
        kind: 'improved',
        page: 'dropdown-menu',
        text: t(
          'The light of the press that opens a surface spills past its edge as a much fainter glow, on every popup.',
          'Yüzeyi açan basışın ışığı, bütün açılır yüzeylerde kenarından çok daha hafif bir parıltıyla taşıyor.',
        ),
      },
      {
        kind: 'improved',
        page: 'dropdown-menu',
        text: t(
          'With `over`, the content no longer leaves the surface empty and white while it goes back in: it shrinks with the glass and fades over 0.24 s, nearly to the end.',
          '`over` ile içerik, yüzey geri girerken onu artık boş ve beyaz bırakmıyor: camla birlikte küçülüyor ve 0,24 sn içinde, neredeyse sonuna kadar soluyor.',
        ),
      },
    ],
  },
  {
    version: '1.6.10',
    date: '2026-11-24',
    title: t('Action Button: a whole end after the merge.', 'Action Button: birleşmeden sonra uç tam.'),
    changes: [
      {
        kind: 'fixed',
        page: 'action-button',
        text: t(
          'With the pointer on the button, its end was cut off in a straight line for a few frames just after the droplet melted in: the swell that greets the merge pushed the droplet, not yet fully in, past the edge of the glass\'s canvas. The swell now waits until the two are one body, and the canvas makes room whenever the glass swells past it.',
          'İmleç butonun üstündeyken, damla gövdeye karıştıktan hemen sonra butonun ucu birkaç kare boyunca düz bir çizgiyle kesiliyordu: birleşmeyi karşılayan şişme, henüz tam erimemiş damlayı camın tuvalinin kenarından dışarı itiyordu. Şişme artık ikisi tek gövde olana dek bekliyor, tuval de cam ne zaman dışına taşsa ona yer açıyor.',
        ),
      },
    ],
  },
  {
    version: '1.6.9',
    date: '2026-11-24',
    title: t('Action Button: it answers when the action lands.', 'Action Button: eylem bitince karşılık veriyor.'),
    changes: [
      {
        kind: 'improved',
        page: 'action-button',
        text: t(
          'The moment the action succeeds, the glass swells as it does under a hover and a press together. It stays swollen until the new label and the check are in, waits a moment, then settles. The label and the check stretch with it as it swells, a little more in height than in width, and are even again while it waits. GlassLayer has a new `pulse` prop for it: change its value and the glass answers once (`pulseHold` sets how long it stays swollen), and content with `scale: var(--glass-bend, 1)` follows it.',
          'Eylem başarıyla bittiği anda cam, üstüne gelinip basılmış gibi şişiyor. Yeni etiket ve onay işareti yerine gelene dek şişik kalıyor, bir an bekliyor, sonra yerine oturuyor. Etiket ve onay işareti de şişerken onunla birlikte esniyor (boyuna, enine olduğundan biraz daha fazla), cam beklerken yeniden düz duruyor. GlassLayer\'a bunun için yeni bir `pulse` prop\'u geldi: değeri değişince cam bir kez karşılık verir (`pulseHold` ne kadar şişik kalacağını belirler), `scale: var(--glass-bend, 1)` verilen içerik de onu izler.',
        ),
      },
      {
        kind: 'improved',
        page: 'action-button',
        text: t(
          'The glass also swells once, as it does under the pointer, when the droplet melts in and when it splits off again.',
          'Cam, damla gövdeye karışırken ve yeniden ayrılırken de imlecin altındaki gibi bir kez şişiyor.',
        ),
      },
      {
        kind: 'improved',
        page: 'action-button',
        text: t(
          'Merged, the spinner and the check sit by the label as an icon in a button does: close after the text, with a little less room on their side than on the label\'s (20 px to 24 px on the large size). The merged button is narrower for it.',
          'Birleşik hâlde döner simge ve onay işareti, bir butondaki ikon gibi etiketin yanında duruyor: yazının hemen ardında, kendi taraflarında etiket tarafındakinden biraz daha az boşlukla (büyük boyda 24 px\'e karşı 20 px). Birleşik buton da bu kadar daralıyor.',
        ),
      },
      {
        kind: 'fixed',
        page: 'action-button',
        text: t(
          'As the droplet melts in, the button\'s end no longer grows taller than the rest for a moment and shrinks back: the bridge now only fills the dip between the droplet and the body.',
          'Damla gövdeye karışırken butonun ucu artık bir anlığına gövdeden uzun olup geri küçülmüyor: köprü yalnızca damla ile gövde arasındaki çukuru dolduruyor.',
        ),
      },
      {
        kind: 'fixed',
        page: 'action-button',
        text: t(
          'The blur of a label changing letter by letter is no longer cut off in a box around the text: it has room on every side and fades out softly.',
          'Harf harf değişen etiketin bulanıklığı artık yazının çevresinde bir kutu gibi kesilmiyor: her yanında yer var ve yumuşakça sönüyor.',
        ),
      },
    ],
  },
  {
    version: '1.6.8',
    date: '2026-11-23',
    title: t('Popover and Dropdown Menu: a softer close.', 'Popover ve Dropdown Menu: daha yumuşak kapanış.'),
    changes: [
      {
        kind: 'improved',
        page: 'action-button',
        text: t(
          'The label now changes letter by letter as the state changes, each letter coming out of a blur and the dark. A label that is not plain text rises in as one piece, as before.',
          'Durum değişirken etiket artık harf harf değişiyor; her harf bulanıklıktan ve karanlıktan çıkıyor. Düz metin olmayan etiketler eskisi gibi tek parça yükseliyor.',
        ),
      },
      {
        kind: 'improved',
        page: 'popover',
        text: t(
          'Closing is no longer the opening played backwards. The content fades first, then the surface slides back into the button and slows as it lands, with no throw and no flash at the end, and the button\'s label comes back letter by letter. A press on a Close part now lights the surface where it lands, and the light goes into the button with it.',
          'Kapanış artık açılışın tersine oynatılması değil. Önce içerik soluyor, ardından yüzey butona geri girip yaklaşırken yavaşlıyor; sonda savrulma ve parlama yok, butonun yazısı da harf harf geri geliyor. Bir Close parçasına basmak artık yüzeyi basılan yerden aydınlatıyor ve ışık yüzeyle birlikte butona giriyor.',
        ),
      },
      {
        kind: 'improved',
        page: 'popover',
        text: t(
          'The popover now opens around its button and comes up into place from below. `over="edge"` on `GlassPopoverContent` brings back the opening from the button\'s edge, and the new `from` prop on `GlassPopover` picks the way: `from="top"` brings back the drop from above.',
          'Popover artık butonunun çevresine açılıyor ve yerine aşağıdan çıkıyor. `GlassPopoverContent` üzerinde `over="edge"` butonun kenarından açılışı geri getirir; `GlassPopover` üzerindeki yeni `from` prop\'u da yönü seçiyor: `from="top"` yukarıdan inişi geri getirir.',
        ),
      },
      {
        kind: 'improved',
        page: 'dropdown-menu',
        text: t(
          'With `over="center"`, the menu closes the same softer way and the button\'s label comes back letter by letter. `over="edge"` is new: the menu grows from the button\'s own edge. The new `from` prop picks whether it comes down from above (the default) or up from below.',
          '`over="center"` ile menü de aynı yumuşak hareketle kapanıyor ve butonun yazısı harf harf geri geliyor. `over="edge"` yeni: menü butonun kendi kenarından büyür. Yeni `from` prop\'u yukarıdan mı (varsayılan) aşağıdan mı geleceğini seçiyor.',
        ),
      },
      {
        kind: 'fixed',
        page: 'dropdown-menu',
        text: t(
          'The soft close now ends still: once the surface is back in, the button no longer swells and settles for a moment. It showed most on a small button, such as the three dots of a Button Group. Popover closes the same way.',
          'Yumuşak kapanış artık durarak bitiyor: yüzey geri girdikten sonra buton bir anlığına şişip inmiyor. En çok küçük butonda görünüyordu, örneğin bir Button Group\'un üç noktasında. Popover da aynı şekilde kapanıyor.',
        ),
      },
      {
        kind: 'removed',
        text: t(
          'The stage that stood in for the Examples sections on the component pages is gone, heading included. The pages now show only what is there.',
          'Bileşen sayfalarında Örnekler bölümlerinin yerinde duran alan, başlığıyla birlikte kaldırıldı. Sayfalar artık yalnızca var olanı gösteriyor.',
        ),
      },
    ],
  },
  {
    version: '1.6.7',
    date: '2026-11-23',
    title: t('Action Button: no twitch after the merge.', 'Action Button: birleşmeden sonra seğirme yok.'),
    changes: [
      {
        kind: 'fixed',
        page: 'action-button',
        text: t(
          'With the pointer still on the button, its end no longer jumps out and back for a moment just after the droplet has melted in.',
          'İmleç butonun üstündeyken, damla gövdeye karıştıktan hemen sonra butonun ucu artık bir anlığına dışarı çıkıp geri dönmüyor.',
        ),
      },
    ],
  },
  {
    version: '1.6.6',
    date: '2026-11-23',
    title: t('A brand page.', 'Marka sayfası.'),
    changes: [
      {
        kind: 'new',
        text: t(
          'The new Brand page (linked in the footer) holds the logo and its symbol as SVG and PNG, the clear space and smallest sizes, the logo on the site\'s colours, the palette, the type and what not to do with the logo.',
          'Yeni Marka sayfası (alt bilgide) logoyu ve sembolünü SVG ve PNG olarak, güvenli alanı ve en küçük boyutları, logonun sitenin renkleri üstündeki hâlini, paleti, yazı tiplerini ve logoyla yapılmaması gerekenleri bir arada sunuyor.',
        ),
      },
    ],
  },
  {
    version: '1.6.5',
    date: '2026-11-23',
    title: t('The site moved to onemorethink.dev.', 'Site onemorethink.dev adresine taşındı.'),
    changes: [
      {
        kind: 'improved',
        text: t(
          'Docs, install commands, the registry and the llms files now use onemorethink.dev. The old address redirects to the same page.',
          'Dokümanlar, kurulum komutları, registry ve llms dosyaları artık onemorethink.dev adresini kullanıyor. Eski adres aynı sayfaya yönlendiriyor.',
        ),
      },
    ],
  },
  {
    version: '1.6.4',
    date: '2026-11-23',
    title: t('A new logo.', 'Yeni logo.'),
    changes: [
      {
        kind: 'improved',
        text: t(
          'The header, the phone menu and the footer now carry the new logo in place of the written name, and the browser tab shows its hand.',
          'Üst bilgi, telefon menüsü ve alt bilgi artık yazılı ad yerine yeni logoyu taşıyor, tarayıcı sekmesinde de logonun eli görünüyor.',
        ),
      },
    ],
  },
  {
    version: '1.6.3',
    date: '2026-11-23',
    title: t('Dropdown Menu: it can open around its button.', 'Dropdown Menu: butonunun çevresinde açılabiliyor.'),
    changes: [
      {
        kind: 'new',
        page: 'dropdown-menu',
        text: t(
          'With `over="center"`, the button or Button Group unfolds into the menu and the menu settles around it, the way Popover opens. The examples now use it. Without the prop, the opening has not changed.',
          '`over="center"` ile buton ya da Button Group menüye dönüşüyor ve menü, Popover\'ın açıldığı gibi çevresine oturuyor. Örnekler artık bunu kullanıyor. Bu prop verilmezse açılış değişmiyor.',
        ),
      },
    ],
  },
  {
    version: '1.6.2',
    date: '2026-11-23',
    title: t('Popover: the content and the glass move as one.', 'Popover: içerik ve cam tek parça hareket ediyor.'),
    changes: [
      {
        kind: 'improved',
        page: 'popover',
        text: t(
          'The content now follows the width and the height of the glass, so it takes the glass\'s swing instead of resting inside it while it still moves. It fades up gradually as it comes into focus, and closing is quicker.',
          'İçerik artık camın genişliğini ve yüksekliğini izliyor; cam hâlâ hareket ederken içinde durmak yerine onun salınımına katılıyor. Netleşirken kademeli olarak beliriyor ve kapanış daha hızlı.',
        ),
      },
    ],
  },
  {
    version: '1.6.1',
    date: '2026-11-23',
    title: t('Select and Dropdown Menu: no square behind the control as it opens.', 'Select ve Dropdown Menu: açılırken kontrolün arkasında kare çıkmıyor.'),
    changes: [
      {
        kind: 'fixed',
        page: 'select',
        text: t(
          'Opening a Select no longer shows a faint square around its control. While the list swells out, the control\'s glass and the list\'s are two canvases that meet along the control\'s box; they overlapped by a pixel, and by more while the control was still swollen from the hover, so the shadow there was drawn twice. They now meet on one line and draw in the same space.',
          'Select açılırken kontrolün çevresinde artık silik bir kare görünmüyor. Liste şişerken kontrolün camı ile listenin camı, kontrolün kutusu boyunca birleşen iki ayrı canvas; bunlar bir piksel, kontrol hover\'dan hâlâ şişkinken daha da fazla üst üste biniyordu ve oradaki gölge iki kez çiziliyordu. Artık tek bir çizgide birleşiyor ve aynı uzayda çiziliyorlar.',
        ),
      },
      {
        kind: 'fixed',
        page: 'dropdown-menu',
        text: t(
          'The same square is gone from Dropdown Menu, and from a Button Group that opens one.',
          'Aynı kare Dropdown Menu\'den ve menü açan Button Group\'tan da kalktı.',
        ),
      },
    ],
  },
  {
    version: '1.6.0',
    date: '2026-11-23',
    title: t('Popover.', 'Popover.'),
    changes: [
      {
        kind: 'new',
        page: 'popover',
        text: t(
          'Popover: a small surface its button unfolds into, right where the button is. It grows from the button\'s edge, thrown a little way by its own weight, and settles with the content coming into focus inside. The button, the card and the light are Select\'s. Positioning, focus, Escape and ARIA come from UI SDK.',
          'Popover: butonun bulunduğu yerde yayılarak dönüştüğü küçük yüzey. Butonun kenarından büyür, kendi ağırlığıyla hafifçe savrulur ve yerine oturur, içerik içeride netleşir. Buton, kart ve ışık Select\'inkidir. Konumlandırma, odak, Escape ve ARIA UI SDK\'dan gelir.',
        ),
      },
      {
        kind: 'improved',
        page: 'popover',
        text: t(
          '`GlassPopup` has a second way out: `useGlassPopup({ opening: \'morph\' })` turns any control into the surface it opens, for a menu of your own. Popover is built on it; Select and Dropdown Menu keep their stretch.',
          '`GlassPopup`\'a ikinci bir açılış geldi: `useGlassPopup({ opening: \'morph\' })`, kendi menün için herhangi bir kontrolü açtığı yüzeye dönüştürür. Popover bunun üstüne kurulu; Select ve Dropdown Menu esnemelerini korur.',
        ),
      },
      {
        kind: 'improved',
        page: 'popover',
        text: t(
          'Popover answers its own closing: as the surface comes back in, the button swells, lights up and is thrown the other way before it settles. The light reaches the label and the content too.',
          'Popover kendi kapanışına tepki veriyor: yüzey geri girerken buton şişiyor, parlıyor ve yerine oturmadan önce ters yöne savruluyor. Işık etiketi ve içeriği de etkiliyor.',
        ),
      },
    ],
  },
  {
    version: '1.5.12',
    date: '2026-11-23',
    title: t('Action Button: start over without a jump.', 'Action Button: baştan başlarken sıçramıyor.'),
    changes: [
      {
        kind: 'improved',
        page: 'action-button',
        text: t(
          'A new `resetKey` prop returns the button to idle whenever its value changes: the droplet splits off again and the label morphs back, from a success or in the middle of an action (whose result is then dropped). "Start over" in the preview uses it; it used to rebuild the button, which snapped back to its first shape.',
          'Yeni `resetKey` prop\'u, değeri her değiştiğinde butonu boşta durumuna döndürüyor: damla yeniden ayrılıyor, etiket eski hâline dönüşüyor; başarıdan sonra da, eylemin ortasında da (o eylemin sonucu artık butona yansımıyor). Önizlemedeki "Start over" bunu kullanıyor; eskiden butonu baştan kuruyordu ve buton ilk biçimine birden atlıyordu.',
        ),
      },
    ],
  },
  {
    version: '1.5.11',
    date: '2026-11-23',
    title: t('Slide to Confirm: the check waits for the track, and the thumb greets it.', 'Slide to Confirm: tik rayı bekliyor, topuz da onu karşılıyor.'),
    changes: [
      {
        kind: 'improved',
        page: 'slide-to-confirm',
        text: t(
          'A success now shows only once the track has drawn in around the thumb, however soon `onConfirm` settles: the glass takes its colour and the icon turns into the check then, not while the track is still moving. As the check appears the thumb swells and settles, on the same springs a button swells with under the pointer. On a bare track (`fill={false}`) the landed thumb keeps its clear-glass icon colour until the lens is half frosted over, so the icon never sits dark on dark glass.',
          'Başarı artık `onConfirm` ne kadar çabuk sonuçlanırsa sonuçlansın, ray topuzun çevresine oturduktan sonra görünüyor: cam rengini o zaman alıyor, ikon da o zaman tike dönüşüyor; ray hâlâ hareket ederken değil. Tik belirirken topuz, bir butonun imleç altında şiştiği yaylarla büyüyüp yerine oturuyor. Dolgusuz rayda (`fill={false}`) sona oturan topuz, mercek yarı buzlanana dek berrak camdaki ikon rengini koruyor; ikon böylece koyu camda koyu kalmıyor.',
        ),
      },
    ],
  },
  {
    version: '1.5.10',
    date: '2026-11-23',
    title: t('Slide to Confirm is introduced by the alarm.', 'Slide to Confirm artık alarmla tanıtılıyor.'),
    changes: [
      {
        kind: 'improved',
        page: 'slide-to-confirm',
        text: t(
          'The alarm (your own clock, a Snooze button and a bare slide whose thumb mirrors it) is now the preview at the top of the page and the component\'s tile on the home page. The short "Send" track with its fill and pending action moves to the Examples.',
          'Alarm (kendi saatin, bir Snooze butonu ve topuzu onu yansıtan dolgusuz bir ray) artık sayfanın başındaki önizleme ve bileşenin ana sayfadaki kutusu. Dolgulu ve beklemeli kısa "Send" rayı Örnekler\'e taşındı.',
        ),
      },
      {
        kind: 'fixed',
        page: 'slide-to-confirm',
        text: t(
          'The thumb\'s shadow is no longer cut off at the sides: the glass now has room for all of it, at every size. And after a theme switch the thumb re-reads its colours, so a held thumb no longer shows the old theme\'s page through it.',
          'Topuzun gölgesi artık yanlardan kesilmiyor: cam, her boyutta gölgenin tamamına yer bırakıyor. Tema değiştikten sonra topuz renklerini yeniden okuyor; tutulan topuzun içinden artık eski temanın zemini görünmüyor.',
        ),
      },
      {
        kind: 'removed',
        text: t('The version pill beside the wordmark in the header. The version still sits in the footer and on the changelog.', 'Üst bilgide logonun yanındaki sürüm rozeti. Sürüm, alt bilgide ve sürüm notlarında durmaya devam ediyor.'),
      },
    ],
  },
  {
    version: '1.5.9',
    date: '2026-11-23',
    title: t('Slide to Confirm: the mirror is yours to turn on, and the track can go bare.', 'Slide to Confirm: ayna artık isteğe bağlı, ray da dolgusuz olabiliyor.'),
    changes: [
      {
        kind: 'improved',
        page: 'slide-to-confirm',
        text: t(
          'The thumb\'s rim no longer mirrors the page around the track unless you ask: the new `mirror` prop turns it on, and a colourful neighbour then lights the rim that faces it while the thumb is held, with the icon inside glowing. `fill={false}` leaves the track bare, with no fill behind the thumb. A new example shows both: an alarm with your own clock, a plain orange Snooze button and a bare slide whose thumb mirrors it.',
          'Topuzun kenarı artık sen istemedikçe rayın çevresindeki sayfayı yansıtmıyor: yeni `mirror` prop\'u bunu açar; topuz tutulurken renkli bir komşu kendisine bakan kenarı aydınlatır, içindeki ikon da ışıldar. `fill={false}` rayı dolgusuz bırakır; topuzun arkasında dolgu olmaz. Yeni bir örnek ikisini birlikte gösteriyor: kendi saatini gösteren bir alarm, düz turuncu bir Snooze butonu ve topuzu onu yansıtan dolgusuz bir ray.',
        ),
      },
      {
        kind: 'fixed',
        page: 'slide-to-confirm',
        text: t(
          'When `onConfirm` settles at once, the icon no longer disappears and comes back before the check. The success now starts as the thumb lands, and a custom `icon` swaps straight to the check: it shrinks, blurs and fades while the check comes in the same way reversed.',
          '`onConfirm` hemen sonuçlandığında ikon artık tikten önce kaybolup geri gelmiyor. Başarı topuz sona oturur oturmaz başlıyor ve özel bir `icon` doğrudan tike dönüşüyor: küçülüp bulanıklaşarak sönerken tik aynı yolla, tersinden geliyor.',
        ),
      },
      {
        kind: 'improved',
        page: 'slide-to-confirm',
        text: t(
          'The Examples section is back on this page, with the alarm as its one example; the full-width payment and the coloured fills are gone.',
          'Örnekler bölümü bu sayfada geri geldi; tek örneği alarm. Tam genişlikte ödeme ve renkli dolgu örnekleri kaldırıldı.',
        ),
      },
    ],
  },
  {
    version: '1.5.8',
    date: '2026-11-23',
    title: t('A clear badge mirrors what is around it.', 'Şeffaf rozet çevresini yansıtır.'),
    changes: [
      {
        kind: 'improved',
        page: 'badge',
        text: t(
          'A clear badge (`tint` at 0.6 or below) now mirrors its surroundings on its rim, as clear buttons do; a badge in its own colour looks the same as before. The first example is now a plain outlined card with one orange badge on its corner.',
          'Şeffaf rozet (`tint` 0.6 ya da altı) artık şeffaf butonlar gibi çevresini kenarında yansıtıyor; kendi renginde bir rozet eskisi gibi görünür. İlk örnek artık köşesinde tek bir turuncu rozet olan sade çerçeveli bir kart.',
        ),
      },
    ],
  },
  {
    version: '1.5.7',
    date: '2026-11-23',
    title: t('Clear glass mirrors what is around it.', 'Şeffaf cam çevresini yansıtır.'),
    changes: [
      {
        kind: 'improved',
        text: t(
          'The rim of clear glass now mirrors its surroundings. A neighbour of another colour than the surface the glass sits on shows on the rim that faces it: an orange button above a clear control lights its top edge orange, as a soft crescent that is deepest where the neighbour is nearest and thins out round the sides. Tinted glass, and a lens frosted over at rest (the Tabs lens, the Slide to Confirm thumb), mirror nothing until they turn clear. For this the engine takes a small picture of the page around each clear glass, and only when the glass is measured again: nothing extra runs at rest, on scroll or while the cursor moves. `optics.mirror` scales the reflection; 0 turns it off.',
          'Şeffaf camın kenarı artık çevresini yansıtıyor. Camın oturduğu yüzeyden farklı renkte bir komşu, kendisine bakan kenarda görünür: şeffaf bir kontrolün üstündeki turuncu buton, kontrolün üst kenarını turuncu aydınlatır; komşunun en yakın olduğu yerde en derin, yanlara doğru incelen yumuşak bir hilal olarak. Renkli cam ve dururken buzlu olan mercekler (Tabs merceği, Slide to Confirm topuzu) şeffaflaşana dek hiçbir şey yansıtmaz. Motor bunun için her şeffaf camın çevresindeki sayfanın küçük bir resmini çeker, o da yalnız cam yeniden ölçüldüğünde: dururken, kaydırırken ya da imleç gezerken fazladan hiçbir şey çalışmaz. `optics.mirror` yansımayı ölçekler; 0 kapatır.',
        ),
      },
      {
        kind: 'improved',
        page: 'button-group',
        text: t(
          'In the first example Snooze stands apart, in clear glass: it bends the grid behind it, and its rim mirrors the white glass on either side.',
          'İlk örnekte Snooze ayrı duruyor ve şeffaf camdan: arkasındaki ızgarayı büküyor, kenarı da iki yanındaki beyaz camı yansıtıyor.',
        ),
      },
      {
        kind: 'fixed',
        text: t(
          'The blue edge every glass carried on its far side is gone. It was a fixed colour that came from nowhere on the page, and it stood out most on a dark one. That side of the rim light is now plain white; on clear glass it takes the colour of what is around the glass.',
          'Her camın uzak tarafında taşıdığı mavi kenar kalktı. Sayfadaki hiçbir şeyden gelmeyen sabit bir renkti ve en çok koyu sayfada göze batıyordu. Kenar ışığının o tarafı artık düz beyaz; şeffaf camda rengini camın çevresinden alıyor.',
        ),
      },
    ],
  },
  {
    version: '1.5.6',
    date: '2026-11-23',
    title: t('One frame loop, however often a list opens.', 'Liste kaç kez açılırsa açılsın, tek kare döngüsü.'),
    changes: [
      {
        kind: 'fixed',
        text: t(
          'Opening and closing a Select, a Dropdown Menu or the menu on a Button Group no longer slows the page down. Each time a list went back into its control, the engine started a second frame loop beside the one already running. On a page where some glass never rests (a Badge), those loops never ended, so every open and close made each frame do more work: interactions grew slower and the fans louder. The engine now keeps to one loop, whatever wakes it.',
          'Select, Dropdown Menu ya da Button Group üzerindeki menüyü açıp kapatmak artık sayfayı yavaşlatmıyor. Liste kontrolüne her geri döndüğünde motor, çalışan döngünün yanında ikinci bir kare döngüsü başlatıyordu. Camın hiç durmadığı bir sayfada (bir Badge) bu döngüler hiç bitmiyor, her açıp kapatma her karenin işini artırıyordu: etkileşimler yavaşlıyor, fanlar hızlanıyordu. Motor artık onu ne uyandırırsa uyandırsın tek döngüde kalıyor.',
        ),
      },
    ],
  },
  {
    version: '1.5.5',
    date: '2026-11-23',
    title: t('One card on a phone.', 'Telefonda tek kart.'),
    changes: [
      {
        kind: 'fixed',
        page: 'card',
        text: t(
          'The first example shows one card where two do not fit side by side, centred on the two rows of colour. On a phone the cards used to stack, and the rows ran through the gap between them.',
          'İlk örnek, iki kartın yan yana sığmadığı yerde tek kart gösteriyor; kart iki renk şeridinin ortasında duruyor. Telefonda kartlar eskiden alt alta diziliyor, şeritler aralarındaki boşluktan geçiyordu.',
        ),
      },
    ],
  },
  {
    version: '1.5.4',
    date: '2026-11-23',
    title: t('A choice lights its own spot.', 'Seçim, kendi yerini aydınlatıyor.'),
    changes: [
      {
        kind: 'improved',
        page: 'select',
        text: t(
          'Choosing an option lights the glass around that option only, and the light leaves with the list: a list on its way back into the button is no longer lit whole. Pressing the button to close the list lights the button alone. Dropdown Menu gets the same.',
          'Bir seçenek seçmek artık yalnızca o seçeneğin çevresindeki camı aydınlatıyor; ışık listeyle birlikte gidiyor: butona geri dönen liste artık baştan sona parlamıyor. Listeyi kapatmak için butona basmak yalnızca butonu aydınlatıyor. Dropdown Menu da aynısını alıyor.',
        ),
      },
    ],
  },
  {
    version: '1.5.3',
    date: '2026-11-23',
    title: t('A press lets light into the glass.', 'Basış, cama ışık salıyor.'),
    changes: [
      {
        kind: 'improved',
        page: 'select',
        text: t(
          'Pressing the button lets light into the glass where the press lands. The light paints nothing: it brightens the glass\'s own colour; it lights the glass around that spot evenly, the near end of the list included, stays inside the button but spills a little past the edge of the open list, spreads and fades. Opened from the keyboard, it starts at the button\'s centre. The press that opens the list carries its light into it: the light grows with the list until it covers it whole, then fades. Presses that land before the last light has faded add up, so it grows brighter the more you press. Choosing an option lights the list where it lands, more softly. Dropdown Menu does the same. The list is now one surface from start to finish: it leaves the button already wearing the card\'s glass and the card\'s shadow, instead of the button\'s glass turning into a card once the neck lets go.',
          'Butona basmak, basılan noktadan camın içine ışık salıyor. Işık üstüne bir şey boyamıyor: camın kendi rengini parlatıyor; ışık o noktanın çevresindeki camı, listenin yakın ucu dahil, eşit aydınlatıyor, butonun dışına taşmıyor ama açık listenin kenarından biraz dışarı yansıyor, yayılıp sönüyor. Klavyeyle açılınca butonun ortasından başlıyor. Listeyi açan basışın ışığı listeyle birlikte büyüyor: bütün listeyi kaplayıp sönüyor. Önceki ışık sönmeden gelen basışlar üst üste biniyor; bastıkça daha çok parlıyor. Bir seçenek seçmek, listeyi basılan yerde daha sönük aydınlatıyor. Dropdown Menu da aynısını yapıyor. Liste artık baştan sona tek bir yüzey: butondan, kartın camını ve kartın gölgesini taşıyarak çıkıyor; eskiden butonun camı, boyun koptuktan sonra karta dönüşüyordu.',
        ),
      },
      {
        kind: 'improved',
        page: 'select',
        text: t(
          'The list closes faster, and the bridge between the button and the list is thinner. Dropdown Menu gets the same.',
          'Liste daha hızlı kapanıyor; butonla liste arasındaki köprü daha ince. Dropdown Menu da aynısını alıyor.',
        ),
      },
    ],
  },
  {
    version: '1.5.2',
    date: '2026-11-22',
    title: t('Lighter on every frame.', 'Her karede daha hafif.'),
    changes: [
      {
        kind: 'fixed',
        page: 'select',
        text: t(
          'Opening no longer stutters. The page behind the glass is uploaded once per opening instead of on every frame, the popup measures the page once per frame instead of after each of its own style writes, and it no longer reads its colours and sizes again while the list comes in. The drawing loop also stops once the motion has died out, where it used to run for seconds after. Closing is lighter too: it uploaded the page some twenty times as the button settled, and now does so once, when the motion ends. Dropdown Menu gets the same.',
          'Açılış artık takılmıyor. Camın arkasındaki sayfa her karede değil, açılış başına bir kez yükleniyor; açılır yüzey sayfayı kendi her stil yazısından sonra değil, kare başına bir kez ölçüyor; liste gelirken renklerini ve ölçülerini baştan okumuyor. Çizim döngüsü de hareket bitince duruyor; eskiden saniyelerce sürüyordu. Kapanış da hafifledi: buton yerine otururken sayfayı yirmi kadar kez yüklüyordu, artık hareket bitince bir kez yüklüyor. Dropdown Menu da aynısını alıyor.',
        ),
      },
      {
        kind: 'improved',
        text: t(
          'Scrolling costs far less. A clear glass that scrolls with the page keeps its picture of what lies behind it instead of reading the page again on every frame; it reads it again when a sticky or fixed element reaches it. If a script moves what lies behind as the page scrolls (parallax), `live` on Card or GlassLayer keeps the glass in step.',
          'Kaydırma artık çok daha ucuz. Sayfayla birlikte kayan şeffaf cam, arkasındakinin resmini her karede baştan okumak yerine saklıyor; yapışkan ya da sabit bir öğe ona ulaşınca yeniden okuyor. Sayfa kayarken arkadakini bir betik oynatıyorsa (paralaks), Card ya da GlassLayer üzerindeki `live` camı onunla aynı adımda tutuyor.',
        ),
      },
      {
        kind: 'improved',
        text: t(
          'Less work per frame for every component, with the same picture: a frame that would come out exactly as the one on screen is not drawn, a cursor moving far from a glass no longer redraws it, pixels outside the glass leave the shader early, an empty front layer is no longer uploaded, a hover or a state change no longer uploads a picture that came out the same, and colours are resolved once.',
          'Her bileşen için kare başına daha az iş, görüntü aynı: ekrandakiyle birebir aynı çıkacak kare çizilmiyor, camdan uzakta gezen imleç onu yeniden çizdirmiyor, camın dışındaki pikseller gölgelendiriciden erken çıkıyor, boş ön katman artık yüklenmiyor, üstüne gelme ya da durum değişimi aynı çıkan resmi yeniden yüklemiyor, renkler bir kez çözülüyor.',
        ),
      },
      {
        kind: 'fixed',
        text: t(
          'Slider, Switch and Checkbox now rest. Their drawing loop used to run on every frame for as long as the page was open, and three.js\'s own frame loop with it; both now stop when nothing moves and start again on a press, a key, a theme change or a cursor that changes their light. A cursor moving far from a control no longer redraws it.',
          'Slider, Switch ve Checkbox artık dinleniyor. Çizim döngüleri sayfa açık kaldıkça her karede çalışıyordu, three.js\'in kendi kare döngüsü de onunla birlikte; ikisi de artık hiçbir şey kıpırdamadığında duruyor, bir basışta, bir tuşta, tema değişiminde ya da ışıklarını değiştiren bir imleçte yeniden başlıyor. Kontrolden uzakta gezen imleç onu yeniden çizdirmiyor.',
        ),
      },
    ],
  },
  {
    version: '1.5.1',
    date: '2026-11-22',
    title: t('Behaviour from UI SDK.', 'Davranış UI SDK\'dan.'),
    changes: [
      {
        kind: 'improved',
        text: t(
          'Button, Tabs, Slider, Switch and Checkbox now take their behaviour (keyboard, focus, forms, ARIA) from UI SDK, as Select and Dropdown Menu do. They look and move as before, but now need `@ui-sdk/core` and `@ui-sdk/react`; the install command adds them.',
          'Button, Tabs, Slider, Switch ve Checkbox artık davranışını (klavye, odak, formlar, ARIA) Select ve Dropdown Menu gibi UI SDK\'dan alıyor. Görünüm ve hareket aynı; ama artık `@ui-sdk/core` ve `@ui-sdk/react` paketlerine ihtiyaç duyuyorlar, kurulum komutu onları ekliyor.',
        ),
      },
      {
        kind: 'improved',
        page: 'button',
        text: t(
          'Return a Promise from `onClick` and the button stays pending until it settles: no second press, and screen readers are told.',
          '`onClick`\'ten bir Promise döndürürsen buton, o sonuçlanana kadar beklemede kalıyor: ikinci basış yok, ekran okuyuculara da bildiriliyor.',
        ),
      },
      {
        kind: 'improved',
        text: t(
          'Tabs, Slider, Switch and Checkbox take a `name` and submit with the form around them.',
          'Tabs, Slider, Switch ve Checkbox bir `name` alıyor ve çevrelerindeki formla birlikte gönderiliyor.',
        ),
      },
    ],
  },
  {
    version: '1.5.0',
    date: '2026-11-22',
    title: t('Button Group and Dropdown Menu.', 'Button Group ve Dropdown Menu.'),
    changes: [
      {
        kind: 'improved',
        page: 'select',
        text: t(
          'The button now swells under the pointer and grows when pressed, as Button does. The neck thins more slowly before it snaps, and the snap no longer throws the button or the list out of place. The bridge no longer raises a ridge on the far edge of a small control, and small controls get a tighter bridge of their own. The label sways with the glass, and once the list is back inside, the button swells as if hovered and lets go.',
          'Buton artık Button gibi imleç altında şişiyor ve basınca büyüyor. Boyun kopmadan önce daha yavaş inceliyor; kopuş artık butonu ya da listeyi yerinden savurmuyor. Köprü artık küçük bir kontrolün uzak kenarında çıkıntı oluşturmuyor; küçük kontroller kendi dar köprüsünü alıyor. Etiket camla birlikte sallanıyor; liste içeri döndüğünde buton, üstüne gelinmiş gibi şişip bırakıyor.',
        ),
      },
      {
        kind: 'new',
        page: 'dropdown-menu',
        text: t(
          'Dropdown Menu: a list of actions that swells out of its button as one body of glass, with Select\'s stretch. Wrap a Button Group in it and the list pours out of the whole group, in its colour. Keyboard, focus and ARIA come from UI SDK.',
          'Dropdown Menu: Select\'in esnemesiyle, butonundan tek bir cam gövde olarak şişen eylem listesi. Bir Button Group\'u onunla sar; liste bütün grubun içinden, onun renginde dökülür. Klavye, odak ve ARIA UI SDK\'dan gelir.',
        ),
      },
      {
        kind: 'new',
        page: 'button-group',
        text: t(
          'Button Group: related actions share one body of glass, side by side or stacked, with separators and text; nest groups to set some apart. It wears Button\'s glass, tinted white unless you colour it, in three sizes.',
          'Button Group: ilişkili eylemler tek bir cam gövdeyi paylaşır; yan yana ya da üst üste, ayraç ve metinle; bazılarını ayırmak için grupları iç içe koy. Button\'ın camını taşır; sen boyamadıkça beyaz renkli camdır, üç boyutta.',
        ),
      },
      {
        kind: 'fixed',
        text: t(
          'Less work per frame. Moving the mouse no longer re-uploads every visible glass\'s textures on each frame: only the light is shaded again. A `live` Card reads the page behind it about 60 times a second instead of on every frame of a 120 Hz display, and skips the upload when the picture is the same. The look is unchanged.',
          'Kare başına daha az iş. Fareyi oynatmak artık görünen her camın dokularını her karede yeniden yüklemiyor: yalnızca ışık yeniden hesaplanıyor. `live` bir Card arkasındaki sayfayı 120 Hz bir ekranın her karesinde değil, saniyede yaklaşık 60 kez okuyor ve görüntü aynıysa yüklemeyi atlıyor. Görünüm değişmedi.',
        ),
      },
    ],
  },
  {
    version: '1.4.2',
    date: '2026-11-22',
    title: t('Slide to Confirm gets a short, chunky size.', 'Slide to Confirm\'e kısa ve şişko bir boyut geldi.'),
    changes: [
      {
        kind: 'improved',
        page: 'slide-to-confirm',
        text: t(
          'New `xl` size: a 96 px track with an 88 px thumb, made for narrow widths.',
          'Yeni `xl` boyutu: dar genişlikler için 96 px ray ve 88 px topuz.',
        ),
      },
    ],
  },
  {
    version: '1.4.1',
    date: '2026-11-22',
    title: t('Select wears Button and Card glass.', 'Select, Button ve Card camını giydi.'),
    changes: [
      {
        kind: 'improved',
        page: 'select',
        text: t(
          'The button now has Button\'s glass. The open list has Card\'s frost with no light of its own, a thin line at the edge and a soft shadow beneath. The stretch between them stays. GlassPopup gets the same look.',
          'Buton artık Button\'ın camını taşıyor. Açık listede Card\'ın buzlu camı var; kendi ışığı yok, kenarda ince bir çizgi, altında yumuşak bir gölge var. Aralarındaki esneme korunuyor. GlassPopup da aynı görünümü aldı.',
        ),
      },
    ],
  },
  {
    version: '1.4.0',
    date: '2026-11-22',
    title: t('Select: a list that stretches out of its button.', 'Select: butonundan esneyerek çıkan liste.'),
    changes: [
      {
        kind: 'new',
        page: 'select',
        text: t(
          'Select: the list swells out of the whole button as one body of glass, a neck stretches between them and snaps, and closing plays the same motion backwards. Keyboard, focus and ARIA come from UI SDK.',
          'Select: liste butonun tamamından tek bir cam gövde olarak şişer, aralarında bir boyun esneyip kopar ve kapanış aynı hareketi tersine oynatır. Klavye, odak ve ARIA UI SDK\'dan gelir.',
        ),
      },
      {
        kind: 'new',
        page: 'select',
        text: t(
          'GlassPopup, the building block behind it: put the same stretch on your own menu or popover.',
          'Arkasındaki yapı taşı GlassPopup: aynı esnemeyi kendi menüne ya da popover\'ına koy.',
        ),
      },
    ],
  },
  {
    version: '1.3.12',
    date: '2026-11-22',
    title: t('Examples are held back.', 'Örnekler şimdilik kaldırıldı.'),
    changes: [
      {
        kind: 'removed',
        text: t(
          'The Examples sections on the component pages are held back for now; a quiet stage with a fine grid stands in their place.',
          'Bileşen sayfalarındaki Örnekler bölümleri şimdilik kaldırıldı; yerlerinde ince bir ızgaralı sade bir alan duruyor.',
        ),
      },
    ],
  },
  {
    version: '1.3.11',
    date: '2026-11-22',
    title: t('The wordmark reads LiquidGlass Interfaces.', 'Logo artık LiquidGlass Interfaces yazıyor.'),
    changes: [
      {
        kind: 'improved',
        text: t(
          'The header and footer wordmark gains "Interfaces", set light like "Liquid".',
          'Üst ve alt bilgideki logoya "Liquid" gibi ince yazılmış "Interfaces" eklendi.',
        ),
      },
    ],
  },
  {
    version: '1.3.10',
    date: '2026-11-19',
    title: t('Dark text on a light badge.', 'Açık renkli rozette koyu yazı.'),
    changes: [
      {
        kind: 'fixed',
        page: 'badge',
        text: t(
          'A `text-*` class on the badge now always wins over its built-in white. Dark text on a light badge stayed white before: the Live badge in the examples was white on white.',
          'Rozete verilen `text-*` sınıfı artık yerleşik beyazı her zaman ezer. Açık renkli rozette koyu yazı önceden beyaz kalıyordu: örneklerdeki Live rozeti beyaz üstüne beyazdı.',
        ),
      },
    ],
  },
  {
    version: '1.3.9',
    date: '2026-11-19',
    title: t('Shorter URLs, without the glass- prefix.', 'glass- öneki olmadan, daha kısa URL\'ler.'),
    changes: [
      {
        kind: 'improved',
        text: t(
          'Component pages and registry items lose the `glass-` prefix: `/docs/button`, `/r/button.json`. The old addresses redirect.',
          'Bileşen sayfaları ve registry öğeleri `glass-` önekini bıraktı: `/docs/button`, `/r/button.json`. Eski adresler yönlendirilir.',
        ),
      },
      {
        kind: 'improved',
        page: 'tabs',
        text: t('The icons example uses the plain lens, with no colour of its own.', 'İkonlu örnek artık kendi rengi olmayan sade merceği kullanıyor.'),
      },
    ],
  },
  {
    version: '1.3.8',
    date: '2026-11-19',
    title: t('Your colour on Slider, Switch and Checkbox.', 'Slider, Switch ve Checkbox\'ta kendi rengin.'),
    changes: [
      {
        kind: 'improved',
        page: 'slider',
        text: t('A `color` prop for the filled part of the track. The examples are now the slider in a few colours, nothing else.', 'Rayın dolu kısmı için `color` prop\'u. Örnekler artık yalnızca birkaç renkte kaydırıcı.'),
      },
      {
        kind: 'improved',
        page: 'switch',
        text: t('A `color` prop for the track while on. The examples are now the switch in a few colours, nothing else.', 'Açıkken rayın rengi için `color` prop\'u. Örnekler artık yalnızca birkaç renkte anahtar.'),
      },
      {
        kind: 'improved',
        page: 'checkbox',
        text: t('A `color` prop for the box while checked. The examples are now the checkbox in a few colours, nothing else.', 'İşaretliyken kutunun rengi için `color` prop\'u. Örnekler artık yalnızca birkaç renkte onay kutusu.'),
      },
    ],
  },
  {
    version: '1.3.7',
    date: '2026-11-19',
    title: t('Badges in more colours.', 'Daha çok renkte rozetler.'),
    changes: [
      {
        kind: 'improved',
        page: 'badge',
        text: t(
          'Three more examples: a palette of six colours, a rose sale badge on a product and an orange badge on a dock item.',
          'Üç örnek daha: altı renkli bir palet, bir ürünün üstünde gül rengi indirim rozeti ve bir dock öğesinin üstünde turuncu rozet.',
        ),
      },
    ],
  },
  {
    version: '1.3.6',
    date: '2026-11-19',
    title: t('Glass sees hairlines.', 'Cam ince çizgileri görür.'),
    changes: [
      {
        kind: 'fixed',
        text: t(
          'Clear glass now bends 1 px lines behind it (dividers, grid lines). They were left out of the picture, so the glass looked filled over a fine grid.',
          'Berrak cam artık arkasındaki 1 piksellik çizgileri (ayraçlar, ızgara çizgileri) de büker. Bunlar görüntüye girmiyordu; ince bir ızgaranın üstünde cam dolu görünüyordu.',
        ),
      },
      {
        kind: 'improved',
        page: 'button',
        text: t(
          'The Play example is fully clear (`tint={0}`): only the bent grid shows through.',
          'Play örneği tamamen şeffaf (`tint={0}`): içinden yalnızca bükülen ızgara görünür.',
        ),
      },
    ],
  },
  {
    version: '1.3.5',
    date: '2026-11-19',
    title: t('One light for every glass.', 'Bütün camlarda tek ışık.'),
    changes: [
      {
        kind: 'improved',
        text: t(
          'The rim light leans towards the cursor on Tabs, Badge, Slider, Switch and Checkbox too, as it does on Button. Card stays unlit.',
          'Kenar ışığı artık Tabs, Badge, Slider, Switch ve Checkbox\'ta da Button\'daki gibi imlece doğru yatar. Card ışıksız kalır.',
        ),
      },
    ],
  },
  {
    version: '1.3.4',
    date: '2026-11-19',
    title: t('Widgets made of Card.', 'Card\'dan yapılmış widget\'lar.'),
    changes: [
      {
        kind: 'improved',
        page: 'card',
        text: t(
          'A new example in place of the notification: an activity ring, a battery list and a now-playing card over a still wallpaper of plain CSS. It scales down to fit a phone.',
          'Bildirim örneğinin yerine yeni bir örnek: düz CSS\'ten durağan bir duvar kâğıdının üstünde bir hareket halkası, bir pil listesi ve çalan parça kartı. Telefona sığacak şekilde küçülür.',
        ),
      },
    ],
  },
  {
    version: '1.3.3',
    date: '2026-11-19',
    title: t('More examples, and news that only means new components.', 'Daha fazla örnek; yenilik artık yalnız yeni bileşen demek.'),
    changes: [
      {
        kind: 'improved',
        text: t(
          'No gradients in the examples any more. Backdrops are flat colour and plain DOM: discs under the scrim, ruled lines behind the square corners, a grid drawn cell by cell on the Button page, solid tiles and bands behind the badges, and a stepped edge blur on the Card rows.',
          'Örneklerde artık gradyan yok. Zeminler düz renk ve sade DOM: örtünün altında diskler, köşeli butonların arkasında yatay çizgiler, Button sayfasında hücre hücre çizilen ızgara, rozetlerin arkasında düz karolar ve bantlar, Card satırlarında kademeli kenar bulanıklığı.',
        ),
      },
      {
        kind: 'improved',
        page: 'badge',
        text: t(
          'Three examples: your own colours, clearer glass over a colourful backdrop (`tint`, `speed`, a wider badge), and a badge inline next to a label.',
          'Üç örnek: kendi renklerin, renkli bir zeminde daha berrak cam (`tint`, `speed`, daha geniş rozet) ve bir etiketin yanında satır içi rozet.',
        ),
      },
      {
        kind: 'improved',
        page: 'slider',
        text: t('Examples for the four sizes, a range of its own with `min`, `max` and `step`, icons, and clear glass at rest.', 'Dört boyut, `min`, `max` ve `step` ile kendi aralığı, ikonlar ve dururken berrak cam için örnekler.'),
      },
      {
        kind: 'improved',
        page: 'switch',
        text: t('Examples: a settings list with a disabled switch, the three sizes and the label on either side.', 'Örnekler: devre dışı bir anahtar içeren ayar listesi, üç boyut ve iki yandaki etiket.'),
      },
      {
        kind: 'improved',
        page: 'checkbox',
        text: t('Examples: a list of choices with descriptions, both shapes in three sizes and a disabled box.', 'Örnekler: açıklamalı bir seçim listesi, üç boyutta iki biçim ve devre dışı bir kutu.'),
      },
      {
        kind: 'improved',
        text: t(
          'Versions have two levels. A version (v1.3) is announced when it adds a component; the fixes and refinements after it are its patch releases (v1.3.1, v1.3.2…), folded under it in the changelog. The site shows the version, the New pill marks only the components of the latest one, and the Updated pill is gone.',
          'Sürümler artık iki katmanlı. Bir sürüm (v1.3) bileşen eklediğinde duyurulur; ardından gelen düzeltme ve iyileştirmeler onun alt sürümleridir (v1.3.1, v1.3.2…) ve sürüm notlarında onun altında katlanır. Site sürümü gösterir, Yeni etiketi yalnız son sürümün bileşenlerini işaretler, Güncellendi etiketi kalktı.',
        ),
      },
    ],
  },
  {
    version: '1.3.2',
    date: '2026-11-19',
    title: t('Numbers roll to their new value.', 'Rakamlar yeni değerine kayarak geçiyor.'),
    changes: [
      {
        kind: 'improved',
        page: 'tabs',
        text: t(
          'In the Tabs examples the figure above the control rolls to its new value with NumberFlow instead of swapping. The examples now import `@number-flow/react`; the component itself still needs no package.',
          'Tabs örneklerinde kontrolün üstündeki rakam, yer değiştirmek yerine NumberFlow ile yeni değerine kayıyor. Örnekler artık `@number-flow/react` içe aktarıyor; bileşenin kendisi hâlâ paket istemiyor.',
        ),
      },
      {
        kind: 'improved',
        text: t('The counts in the changelog filters animate as the filters change.', 'Değişiklik günlüğü filtrelerindeki sayılar, filtre değiştikçe animasyonla güncelleniyor.'),
      },
    ],
  },
  {
    version: '1.3.1',
    date: '2026-11-19',
    title: t('Bigger, clearer examples.', 'Daha büyük, daha anlaşılır örnekler.'),
    changes: [
      {
        kind: 'improved',
        text: t(
          'The examples for Button, Action Button, Tabs, Badge, Slide to Confirm and Card show the component at a larger size in a scene of its own, with no boxed card around it. What sits behind the clear glass is plain CSS and text: no pictures, no SVG.',
          'Button, Action Button, Tabs, Badge, Slide to Confirm ve Card örnekleri bileşeni daha büyük ve kendi sahnesinde gösteriyor; etrafında kutu yok. Berrak camın arkasında yalnız düz CSS ve yazı var: görsel yok, SVG yok.',
        ),
      },
    ],
  },
  {
    version: '1.3.0',
    date: '2026-11-19',
    title: t('Slider, Switch and Checkbox are back.', 'Slider, Switch ve Checkbox geri döndü.'),
    changes: [
      { kind: 'new', page: 'slider', text: t('The range slider of the first previews: a glass pill that opens into a wide lens while held.', 'İlk önizlemelerdeki aralık kaydırıcısı: basılı tutunca geniş bir merceğe açılan cam hap.') },
      { kind: 'new', page: 'switch', text: t('The switch of the first previews: its knob swells into clear glass as it crosses the track.', 'İlk önizlemelerdeki anahtar: topuzu rayı geçerken berrak cama şişer.') },
      { kind: 'new', page: 'checkbox', text: t('The checkbox of the first previews: always under a cap of clear glass.', 'İlk önizlemelerdeki onay kutusu: hep berrak bir cam kapağın altında.') },
    ],
  },
  {
    version: '1.2.2',
    date: '2026-11-19',
    title: t('A softer, deeper shadow under Card.', 'Card\'ın altında daha yumuşak, daha derin bir gölge.'),
    changes: [
      {
        kind: 'fixed',
        page: 'card',
        text: t(
          'Card\'s drop shadow is two soft layers (16.5 px and 26.4 px down, 8% black each), the same at every card size.',
          'Card\'ın gölgesi iki yumuşak katman (16.5 px ve 26.4 px aşağıda, her biri %8 siyah); her kart boyutunda aynı.',
        ),
      },
      {
        kind: 'improved',
        page: 'card',
        text: t(
          'In the example, the rows of colour blur progressively as they reach either end, and the shadow is no longer cut off.',
          'Örnekte renk sıraları iki uca yaklaştıkça kademeli olarak bulanıklaşıyor ve gölge artık kesilmiyor.',
        ),
      },
      {
        kind: 'improved',
        text: t('Page titles, landing headings and the wordmark are set in Cal Sans.', 'Sayfa başlıkları, ana sayfa başlıkları ve logo yazısı Cal Sans ile yazılıyor.'),
      },
      {
        kind: 'removed',
        text: t(
          'The number and verb tags ("01 · Press") on the component tiles, the docs pages and the header menu.',
          'Bileşen kutularındaki, doküman sayfalarındaki ve üst menüdeki numara ve fiil etiketleri ("01 · Bas").',
        ),
      },
    ],
  },
  {
    version: '1.2.1',
    date: '2026-11-19',
    title: t('Flat resting pill for Tabs.', 'Tabs için düz bir duran hap.'),
    changes: [
      {
        kind: 'fixed',
        page: 'tabs',
        text: t(
          'The resting pill has no shadow, like a plain shadcn tab; the examples are back to their first versions.',
          'Duran hapın gölgesi yok, sade bir shadcn sekmesi gibi; örnekler ilk hallerine döndü.',
        ),
      },
    ],
  },
  {
    version: '1.2.0',
    date: '2026-11-19',
    title: t('Card brings back its radial rim.', 'Card radyal kenarına geri dönüyor.'),
    changes: [
      {
        kind: 'improved',
        page: 'card',
        text: t(
          'Card\'s glass is the first card\'s again: the rim pulls what is behind towards the centre, deep and wide, and a 5 px frost blurs the bent picture, under a 70% tint (white on a light page, black on a dark one) and a 1.3 px white line. It is drawn by the WebGL glass, so it now looks the same in Safari, Firefox and on phones. Your `tint`, `blur` and `optics` still override it.',
          'Card\'ın camı yeniden ilk kartınki: kenar arkada kalanı merkeze doğru, derin ve geniş çeker; 5 px buz bükülmüş görüntüyü bulanıklaştırır; üstünde %70 ton (açık sayfada beyaz, koyu sayfada siyah) ve 1.3 px beyaz bir çizgi var. WebGL camla çizildiği için artık Safari\'de, Firefox\'ta ve telefonlarda da aynı görünür. `tint`, `blur` ve `optics` hâlâ bunun üstüne yazar.',
        ),
      },
    ],
  },
  {
    version: '1.1.4',
    date: '2026-11-19',
    title: t('A glass thumb for Slide to Confirm.', 'Slide to Confirm için cam bir tutamaç.'),
    changes: [
      {
        kind: 'improved',
        page: 'slide-to-confirm',
        text: t(
          'The thumb is drawn by the same glass as Button in every state, not only while it moves: frosted white glass with the chevron at rest and with the spinner while pending, and glass in the fill\'s colour with the check once it succeeds. Without WebGL2 or with reduced motion it stays a flat white disc.',
          'Tutamaç artık yalnızca hareket ederken değil, her hâlde Button\'la aynı camla çiziliyor: beklerken okla, yüklenirken dönen simgeyle buzlu beyaz cam; başarınca tikle, dolgunun renginde cam. WebGL2 yoksa ya da hareket azaltılmışsa düz beyaz bir disk olarak kalır.',
        ),
      },
    ],
  },
  {
    version: '1.1.3',
    date: '2026-11-18',
    title: t('A new look for Card.', 'Card için yeni bir görünüm.'),
    changes: [
      {
        kind: 'improved',
        page: 'card',
        text: t(
          'Card has a new default glass: a lighter 3.5 px frost with more vivid colour, a 68% white tint on light pages and 79% black on dark ones, a hairline of white at the rim, and a tighter bend with a slight colour split. The face carries no light or shadow. Your `tint`, `blur` and `optics` still override it.',
          'Card\'ın varsayılan camı yenilendi: daha hafif 3.5 px buz ve daha canlı renk, açık sayfada %68 beyaz, koyu sayfada %79 siyah ton, kenarda kıl inceliğinde beyaz bir çizgi ve hafif renk ayrışmalı daha sıkı bir bükülme. Yüzde ışık ya da gölge yok. `tint`, `blur` ve `optics` hâlâ bunun üstüne yazar.',
        ),
      },
      {
        kind: 'new',
        page: 'card',
        text: t(
          'GlassOptics: `dark` gives dark glass its own tint and rim line.',
          'GlassOptics: `dark`, koyu cama kendi tonunu ve kenar çizgisini verir.',
        ),
      },
    ],
  },
  {
    version: '1.1.2',
    date: '2026-11-18',
    title: t(
      'Shorter names in the docs, and a site built on shadcn/ui that works with a keyboard, a screen reader and a phone.',
      'Dokümanda kısa adlar ve klavyeyle, ekran okuyucuyla, telefonla çalışan, shadcn/ui üstüne kurulu bir site.',
    ),
    changes: [
      {
        kind: 'improved',
        text: t(
          'The docs say Button, Action Button, Tabs, Badge, Slide to Confirm and Card. The site is Liquid Glass already; the prefix stays in the code (`GlassButton`).',
          'Doküman artık Button, Action Button, Tabs, Badge, Slide to Confirm ve Card diyor. Site zaten Liquid Glass; ön ek kodda kalıyor (`GlassButton`).',
        ),
      },
      {
        kind: 'improved',
        text: t(
          'The site chrome is shadcn/ui in the site\'s own look: the header menus, the phone menu, the Preview / Code and package-manager tabs, the release filters and the props tables.',
          'Site arayüzü, sitenin kendi görünümüyle shadcn/ui: header menüleri, telefon menüsü, Önizleme / Kod ve paket yöneticisi sekmeleri, sürüm filtreleri ve prop tabloları.',
        ),
      },
      {
        kind: 'fixed',
        text: t(
          'Keyboard: Tab from an open header menu goes into it, the tabs answer the arrow keys, and the phone menu keeps focus inside and gives it back when it closes.',
          'Klavye: açık bir header menüsünden Tab içine girer, sekmeler ok tuşlarına yanıt verir; telefon menüsü odağı içinde tutar ve kapanınca geri verir.',
        ),
      },
      {
        kind: 'fixed',
        text: t(
          'Screen readers: only the page you are on is announced as current, landmarks on Turkish pages have Turkish names, and copying says "Copied".',
          'Ekran okuyucular: yalnız bulunduğun sayfa "geçerli" diye okunur, Türkçe sayfalardaki bölgelerin adı Türkçe ve kopyalayınca "Kopyalandı" denir.',
        ),
      },
      {
        kind: 'fixed',
        text: t(
          'Small grey text, release labels and code comments reach 4.5:1 contrast in both themes.',
          'Küçük gri metinler, sürüm etiketleri ve kod yorumları iki temada da 4.5:1 kontrasta ulaşıyor.',
        ),
      },
      {
        kind: 'fixed',
        text: t(
          'Phones: the install command wraps instead of hiding its end, the release filters move to a second row, and the component picker no longer zooms the page on iOS.',
          'Telefonda: kurulum komutu sonunu gizlemek yerine alt satıra iniyor, sürüm filtreleri ikinci satıra geçiyor ve bileşen seçici iOS\'ta sayfayı yakınlaştırmıyor.',
        ),
      },
      {
        kind: 'fixed',
        text: t('With reduced motion, arrows no longer slide and chevrons flip without turning.', 'Hareketi azalt açıkken oklar kaymıyor; açılır oklar dönmeden yön değiştiriyor.'),
      },
    ],
  },
  {
    version: '1.1.1',
    date: '2026-11-18',
    title: t('The tabs lens takes the corners of your options.', 'Sekme merceği seçeneklerinin köşelerini alıyor.'),
    changes: [
      {
        kind: 'fixed',
        page: 'tabs',
        text: t(
          'GlassLens takes its corners from the highlight: rectangular options (`rounded-lg`) get a rounded-rectangle lens instead of a pill, its corners grow as it swells, and between options of different sizes they travel with the size. GlassTabs keeps its pill.',
          'GlassLens köşelerini vurgudan alıyor: dikdörtgen seçeneklere (`rounded-lg`) hap yerine köşeleri yuvarlatılmış dikdörtgen bir mercek geliyor; köşeler mercek şiştikçe büyüyor, farklı boyuttaki seçenekler arasında boyutla birlikte geçiyor. GlassTabs hap olarak kalıyor.',
        ),
      },
    ],
  },
  {
    version: '1.1.0',
    date: '2026-11-18',
    title: t('GlassCard is back, a 64 px glass button, and a quieter site.', 'GlassCard geri döndü, 64 px cam buton ve daha sade bir site.'),
    changes: [
      {
        kind: 'new',
        page: 'card',
        text: t(
          'GlassCard: a card of frosted glass that holds your content. As on the 0.x card, its face blurs (`blur`, 5 px) and tints (`tint`, 60%) what is behind, its rim bends it, and it stays still under the pointer. Rebuilt on the shared engine, so it works in every browser with WebGL2.',
          'GlassCard: içeriğini tutan buzlu cam kart. 0.x kartındaki gibi yüzü arkasında kalanı bulanıklaştırır (`blur`, 5 px) ve tonlar (`tint`, %60), kenarı onu büker; imlecin altında büyümez. Ortak motorun üstüne yeniden kuruldu; WebGL2 olan her tarayıcıda çalışır.',
        ),
      },
      {
        kind: 'improved',
        page: 'card',
        text: t(
          'GlassLayer: `blur` frosts what clear glass shows, and `swell={false}` keeps the glass still under the pointer. GlassCard uses both; every other glass looks as before.',
          'GlassLayer: `blur` berrak camın gösterdiğini buzlar, `swell={false}` camı imlecin altında sabit tutar. GlassCard ikisini de kullanır; diğer camların görünümü değişmedi.',
        ),
      },
      {
        kind: 'improved',
        page: 'button',
        text: t('`size="xl"`: a 64 px glass button for the one action a page is about.', '`size="xl"`: sayfanın asıl eylemi için 64 px cam buton.'),
      },
      {
        kind: 'improved',
        page: 'button',
        text: t(
          'The clear-glass example is a larger button on a quiet grid and nothing else: the lines bending at its rim are what you see first.',
          'Berrak cam örneği artık sade bir ızgaranın ortasında büyük bir buton, başka bir şey yok: ilk gördüğün, kenarında bükülen çizgiler.',
        ),
      },
      {
        kind: 'improved',
        page: 'button',
        text: t(
          'The square-corners example sits on fine diagonal lines instead of a blue grid, so the Press demo keeps the site’s only grid.',
          'Köşeli örnek artık mavi ızgara yerine ince çapraz çizgilerin üstünde; sitenin tek ızgarası Press demosunda kalıyor.',
        ),
      },
      {
        kind: 'improved',
        text: t(
          'The home page is quiet again: neutral stages, no light effects, and colour only inside the demos, where the glass bends it.',
          'Ana sayfa yeniden sade: nötr sahneler, ışık efekti yok; renk yalnız camın büktüğü demoların içinde.',
        ),
      },
      {
        kind: 'improved',
        text: t(
          'The language switch moved to the footer, so the header keeps only what gets you around.',
          'Dil seçimi alt bilgiye taşındı; üst bar yalnız gezinmeye yarayanları tutuyor.',
        ),
      },
      {
        kind: 'improved',
        text: t(
          'Release notes: filters show how many changes each kind has, and a pill in the sidebar now means something (New for this minor line, Updated for the latest release).',
          'Sürüm notları: filtreler her türde kaç değişiklik olduğunu gösteriyor; kenar çubuğundaki etiket artık bir şey anlatıyor (bu sürüm hattı için Yeni, son sürüm için Güncel).',
        ),
      },
      {
        kind: 'fixed',
        text: t(
          'On phones the menu opened as a thin strip under the bar; it fills the screen again. The "What\'s new" row on component pages fits phones, and at tablet widths the version badge no longer sits under the menu.',
          'Telefonda menü, barın altında ince bir şerit olarak açılıyordu; artık yine tüm ekranı kaplıyor. Bileşen sayfalarındaki yenilikler satırı telefona sığıyor; tablet genişliğinde sürüm etiketi artık menünün altında kalmıyor.',
        ),
      },
      {
        kind: 'fixed',
        text: t('Versions and dates in the release notes are easier to read.', 'Sürüm notlarındaki sürüm numaraları ve tarihler daha kolay okunuyor.'),
      },
    ],
  },
  {
    version: '1.0.1',
    date: '2026-11-18',
    title: t('A centred arrow in the action droplet.', 'Eylem damlasında ortalanmış ok.'),
    changes: [
      {
        kind: 'fixed',
        page: 'action-button',
        text: t('The arrow sits optically centred in the droplet.', 'Ok, damlanın tam ortasında (optik olarak ortalı) duruyor.'),
      },
    ],
  },
  {
    version: '1.0.0',
    date: '2026-11-18',
    title: t(
      'Five components, one verb each, drawn by one zero-dependency WebGL2 engine.',
      'Her biri tek fiilli beş bileşen; hepsini bağımlılıksız tek bir WebGL2 motoru çiziyor.',
    ),
    changes: [
      { kind: 'new', page: 'button', text: t('A clear or tinted glass button that swells under the pointer.', 'İmlecin altında şişen, şeffaf ya da renkli cam buton.') },
      { kind: 'new', page: 'action-button', text: t('An async action whose arrow droplet melts into the body when pressed.', 'Basınca ok damlası gövdeye eriyen asenkron eylem butonu.') },
      { kind: 'new', page: 'tabs', text: t('The selection travels between options as a lens (GlassLens included).', 'Seçim, seçenekler arasında bir mercek olarak kayar (GlassLens dahil).') },
      { kind: 'new', page: 'badge', text: t('A badge whose text flows through the glass.', 'Yazısı camın içinden akan rozet.') },
      { kind: 'new', page: 'slide-to-confirm', text: t('Drag a glass thumb to the end to run one deliberate action.', 'Tek bir bilinçli eylem için cam tutamağı sona kadar sürükle.') },
      { kind: 'new', page: 'installation', text: t('A shadcn registry: one command copies the exact files into components/liquid-glass/.', 'shadcn kaydı: tek komut birebir dosyaları components/liquid-glass/ içine kopyalar.') },
      { kind: 'new', page: 'ai', text: t('llms.txt, Markdown for every page and an agent skill, generated from the same docs.', 'Aynı dokümandan üretilen llms.txt, her sayfanın Markdown hâli ve bir ajan skill\'i.') },
      { kind: 'new', text: t('Bilingual documentation (English and Turkish) with release notes.', 'Sürüm notlarıyla birlikte iki dilli (İngilizce ve Türkçe) doküman.') },
      { kind: 'improved', text: t('The engine is shared: one WebGL2 context draws every glass surface and sleeps when nothing moves.', 'Motor ortak: tek WebGL2 bağlamı tüm cam yüzeyleri çizer, hiçbir şey kıpırdamıyorsa uyur.') },
      { kind: 'removed', text: t('GlassCard, the slider and the form controls of the 0.x previews. The kit is now five components.', '0.x önizlemelerindeki GlassCard, kaydırıcı ve form kontrolleri. Kit artık beş bileşen.') },
    ],
  },
  {
    version: '0.3.0',
    date: '2026-11-01',
    title: t('Browser support notes and a lighter GlassCard on phones.', 'Tarayıcı desteği notları ve telefonda daha hafif bir GlassCard.'),
    changes: [
      { kind: 'improved', text: t('GlassCard renders fewer frames on mobile and documents which browsers get the glass.', 'GlassCard mobilde daha az kare çizer ve hangi tarayıcıların camı gördüğünü belgeler.') },
    ],
  },
  {
    version: '0.2.3',
    date: '2026-10-30',
    title: t('Live weather and calendar cards.', 'Canlı hava durumu ve takvim kartları.'),
    changes: [
      { kind: 'new', text: t('Weather and GitHub calendar examples behind the glass card.', 'Cam kartın arkasında hava durumu ve GitHub takvimi örnekleri.') },
      { kind: 'improved', text: t('Card shadow and a fixed tint per theme.', 'Kart gölgesi ve temaya göre sabit renk tonu.') },
    ],
  },
  {
    version: '0.2.2',
    date: '2026-10-30',
    title: t('Glass cards rest by default.', 'Cam kartlar varsayılan olarak durağan.'),
    changes: [
      { kind: 'improved', text: t('Cards are static until hovered; only the colour pills behind them loop.', 'Kartlar üzerine gelinene dek durağan; yalnız arkadaki renk hapları döner.') },
    ],
  },
  {
    version: '0.2.1',
    date: '2026-10-30',
    title: t('Rim light follows the cursor.', 'Kenar ışığı imleci izler.'),
    changes: [
      { kind: 'improved', text: t('The card rim lights up toward the pointer.', 'Kart kenarı imlecin yönüne doğru aydınlanır.') },
      { kind: 'fixed', text: t('Removed the blue bounce from the rim light.', 'Kenar ışığındaki mavi sekme kaldırıldı.') },
    ],
  },
  {
    version: '0.2.0',
    date: '2026-10-30',
    title: t('Glass that refracts the live page.', 'Canlı sayfayı kıran cam.'),
    changes: [
      { kind: 'new', text: t('GlassCard with live DOM refraction: the page behind is painted into the lens.', 'Canlı DOM kırılmalı GlassCard: arkadaki sayfa merceğe boyanır.') },
    ],
  },
  {
    version: '0.1.0',
    date: '2026-10-30',
    title: t('First preview.', 'İlk önizleme.'),
    changes: [
      { kind: 'new', text: t('A liquid glass slider and a set of glass form controls.', 'Sıvı cam kaydırıcı ve bir dizi cam form kontrolü.') },
      { kind: 'new', text: t('Hosting on Cloudflare Pages.', 'Cloudflare Pages üzerinde yayın.') },
    ],
  },
]

const held = (c: Change) => HELD.has(c.page ?? '')

/** The releases the site tells: without what they say about a component held back. */
export const RELEASES: Release[] = EVERY_RELEASE.flatMap((r) => {
  if (!r.changes.some(held)) return [r]
  const changes = r.changes.filter((c) => !held(c))
  return changes.length ? [{ ...r, title: r.heldTitle ?? r.title, changes }] : []
})

export const LATEST = RELEASES[0]

/** "1.3.2" → "1.3": the version people see. The third number is a patch release of it. */
export const minorOf = (version: string) => version.split('.').slice(0, 2).join('.')

/** The version the site shows (header, footer): the current line, without the patch. */
export const VERSION = minorOf(LATEST.version)

const isComponent = (slug?: string) => CATALOG.some((p) => p.slug === slug)

/**
 * The news. Only a release that adds a component, or one that opens a new major version
 * (2.0.0), is announced to visitors ("What's new", the New pills); everything shipped after
 * it is a patch release and lives in the changelog.
 */
const isAnnounced = (r: Release) => /^\d+\.0\.0$/.test(r.version) || r.changes.some((c) => c.kind === 'new' && isComponent(c.page))
export const FEATURED = RELEASES.find(isAnnounced) ?? LATEST

/** Changes about one docs page, newest first, each with its release. */
export const newsOf = (slug: string) =>
  RELEASES.flatMap((r) => r.changes.filter((c) => c.page === slug).map((c) => ({ ...c, version: r.version, date: r.date })))

/** The releases of the current line: the announced one and the patches shipped after it. */
const CURRENT = RELEASES.slice(0, RELEASES.indexOf(FEATURED) + 1)

/**
 * The sidebar pill: "new" on the components the announced release added, until the next one;
 * "updated" on the other components a release of the current line changed.
 */
export const badgeOf = (slug: string): 'new' | 'updated' | null =>
  FEATURED.changes.some((c) => c.kind === 'new' && c.page === slug)
    ? 'new'
    : isComponent(slug) && CURRENT.some((r) => r.changes.some((c) => c.page === slug || c.also?.includes(slug)))
      ? 'updated'
      : null
