import { createFileRoute, notFound } from '@tanstack/react-router'
import { HugeiconsIcon } from '@hugeicons/react'
import { Delete02Icon } from '@hugeicons/core-free-icons'
import { useEffect, useState } from 'react'

import { GlassDialog, GlassDialogClose, GlassDialogContent, GlassDialogDescription, GlassDialogFooter, GlassDialogTitle, GlassDialogTrigger } from '@/components/liquid-glass/glass-dialog'

// Development only (a 404 in production): GlassDialog, the morphing popup (GlassPopup with
// `opening: 'morph'`, as Popover and the Dropdown Menu's Options) on a Dialog. The motion is
// theirs and is tuned in /popover-lab; here only where the button stands, and so how far the
// glass has to travel, and which way it comes in, is.
export const Route = createFileRoute('/{-$locale}/dialog-lab')({
  beforeLoad: () => {
    if (!import.meta.env.DEV) throw notFound()
  },
  head: () => ({ meta: [{ title: 'GlassDialog lab — Liquid Glass UI' }, { name: 'robots', content: 'noindex' }] }),
  component: DialogLab,
})

// Slow motion: frames arrive as often as ever, but the clock they carry runs at `rate`, so the
// engine's springs (and nothing else on the page) move that much slower.
const clock = { rate: 1, real: 0, shown: 0 }

// `?pump`: frames advance only when `__pump(n)` is called, so the motion can be stepped and
// inspected frame by frame (and tested in a hidden tab, where real frames never fire).
const pumped = import.meta.env.DEV && typeof window !== 'undefined' && window.location.search.includes('pump')
if (pumped) {
  const w = window as unknown as { __pump: (n: number) => void; requestAnimationFrame: (cb: FrameRequestCallback) => number; cancelAnimationFrame: (id: number) => void }
  let queue: FrameRequestCallback[] = []
  let now = performance.now()
  w.requestAnimationFrame = (cb) => queue.push(cb)
  w.cancelAnimationFrame = () => {}
  // A hidden tab never reports intersections either: everything observed counts as on screen.
  window.IntersectionObserver = class {
    constructor(private cb: IntersectionObserverCallback) {}
    observe(target: Element) {
      queueMicrotask(() => this.cb([{ isIntersecting: true, target } as IntersectionObserverEntry], this as unknown as IntersectionObserver))
    }
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return []
    }
  } as unknown as typeof IntersectionObserver
  w.__pump = (n) => {
    for (let i = 0; i < n; i++) {
      now += (1000 / 60) * clock.rate
      const run = queue
      queue = []
      for (const cb of run) cb(now)
    }
  }
}

const RATES = [1, 0.5, 0.25, 0.1]
const PLACES = ['middle', 'below', 'corner'] as const
type Place = (typeof PLACES)[number]

/** Where the button stands on the stage. */
const SPOT: Record<Place, string> = {
  middle: 'top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 max-md:top-1/3',
  below: 'bottom-16 left-1/2 -translate-x-1/2 max-md:bottom-80',
  corner: 'top-28 left-8',
}

const COPY = {
  en: {
    trigger: 'Delete project',
    title: 'Delete this project?',
    description: 'Its files, its history and every link shared from it go with it. This cannot be undone.',
    cancel: 'Cancel',
    confirm: 'Delete',
    play: 'Playback',
    speed: 'Speed',
    loop: 'Open and close by itself',
    place: 'Where the button stands',
    places: { middle: 'Middle', below: 'Below', corner: 'Corner' },
    dim: 'Dim the page',
    from: 'Comes from',
    froms: { top: 'Above', bottom: 'Below' },
    note: 'The motion and the glass are Popover\'s own (`opening: morph`): tune it in /popover-lab.',
    words: ['Projects', 'Atlas', 'Harbour', 'Field notes'],
  },
  tr: {
    trigger: 'Projeyi sil',
    title: 'Bu proje silinsin mi?',
    description: 'Dosyaları, geçmişi ve paylaşılan bütün bağlantıları da onunla birlikte gider. Bu işlem geri alınamaz.',
    cancel: 'Vazgeç',
    confirm: 'Sil',
    play: 'Oynatma',
    speed: 'Hız',
    loop: 'Kendi kendine aç kapa',
    place: 'Butonun durduğu yer',
    places: { middle: 'Ortada', below: 'Altta', corner: 'Köşede' },
    dim: 'Sayfayı karart',
    from: 'Geliş yönü',
    froms: { top: 'Yukarıdan', bottom: 'Aşağıdan' },
    note: 'Hareket ve cam Popover\'ın kendisidir (`opening: morph`): onu /popover-lab\'de ayarla.',
    words: ['Projeler', 'Atlas', 'Liman', 'Saha notları'],
  },
}

function DialogLab() {
  const { locale } = Route.useRouteContext()
  const t = COPY[locale]
  const [open, setOpen] = useState(false)
  const [rate, setRate] = useState(1)
  const [loop, setLoop] = useState(false)
  const [place, setPlace] = useState<Place>('middle')
  const [dim, setDim] = useState(true)
  const [from, setFrom] = useState<'top' | 'bottom'>('bottom')

  // The slowed clock, for as long as the lab is on screen.
  useEffect(() => {
    if (pumped) return
    const real = window.requestAnimationFrame
    clock.real = 0
    window.requestAnimationFrame = (cb) =>
      real.call(window, (now) => {
        if (!clock.real) clock.real = clock.shown = now
        // Every callback of one frame is handed the same moment.
        clock.shown += (now - clock.real) * clock.rate
        clock.real = now
        cb(clock.shown)
      })
    return () => {
      window.requestAnimationFrame = real
      clock.rate = 1
    }
  }, [])
  useEffect(() => {
    clock.rate = rate
  }, [rate])
  // Opens and closes by itself, leaving the glass time to settle at the speed it is played at.
  useEffect(() => {
    if (!loop) return
    const id = setInterval(() => setOpen((o) => !o), 1500 / rate)
    return () => clearInterval(id)
  }, [loop, rate])

  const choice = (on: boolean) => `press rounded-md px-2 py-1 text-caption ${on ? 'bg-foreground text-background' : 'text-muted-foreground hover:bg-accent'}`

  return (
    <main className="relative isolate min-h-dvh overflow-hidden bg-stage">
      {/* A page for the glass to bend: flat colour and plain shapes, as in the demos. */}
      <div aria-hidden className="absolute inset-0 -z-10">
        <span className="absolute top-[18%] left-[22%] size-72 rounded-full bg-[#ff5a36]" />
        <span className="absolute top-[38%] left-[46%] size-96 rounded-full bg-[#2f6bff]" />
        <span className="absolute top-[58%] left-[30%] h-40 w-80 rounded-full bg-[#ffc233]" />
        <div className="absolute top-[30%] left-[34%] flex flex-col gap-2 text-6xl font-semibold tracking-tight text-neutral-900 dark:text-white">
          {t.words.map((word) => (
            <span key={word}>{word}</span>
          ))}
        </div>
      </div>
      <div className={`absolute ${SPOT[place]}`}>
        {/* While it opens and closes by itself, a press on a control must not close it. */}
        <GlassDialog from={from} open={open} onOpenChange={(next: boolean) => !loop && setOpen(next)}>
          <GlassDialogTrigger>
            <HugeiconsIcon icon={Delete02Icon} />
            {t.trigger}
          </GlassDialogTrigger>
          <GlassDialogContent dim={dim}>
            <GlassDialogTitle>{t.title}</GlassDialogTitle>
            <GlassDialogDescription>{t.description}</GlassDialogDescription>
            <GlassDialogFooter>
              <GlassDialogClose>{t.cancel}</GlassDialogClose>
              <GlassDialogClose variant="solid">{t.confirm}</GlassDialogClose>
            </GlassDialogFooter>
          </GlassDialogContent>
        </GlassDialog>
      </div>
      <aside data-glass-skip="" className="fixed top-24 right-4 z-10 flex w-56 flex-col gap-3 rounded-xl border border-border bg-background p-4 text-ui text-foreground xl:w-72 max-md:top-auto max-md:bottom-4 max-md:left-4 max-md:w-auto">
        <h2 className="text-body-sm font-semibold">{t.play}</h2>
        <div className="flex items-center justify-between gap-2">
          <span>{t.speed}</span>
          <span className="flex gap-1">
            {RATES.map((r) => (
              <button key={r} type="button" aria-pressed={rate === r} onClick={() => setRate(r)} className={`${choice(rate === r)} font-mono tabular-nums`}>
                {r}×
              </button>
            ))}
          </span>
        </div>
        <label className="flex items-center justify-between gap-2">
          <span>{t.loop}</span>
          <input type="checkbox" checked={loop} onChange={(e) => setLoop(e.target.checked)} />
        </label>
        <hr className="border-border" />
        <div className="flex flex-col gap-1.5">
          <span>{t.place}</span>
          <span className="grid grid-cols-3 gap-1">
            {PLACES.map((p) => (
              <button key={p} type="button" aria-pressed={place === p} onClick={() => setPlace(p)} className={choice(place === p)}>
                {t.places[p]}
              </button>
            ))}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span>{t.from}</span>
          <span className="flex gap-1">
            {(['top', 'bottom'] as const).map((f) => (
              <button key={f} type="button" aria-pressed={from === f} onClick={() => setFrom(f)} className={choice(from === f)}>
                {t.froms[f]}
              </button>
            ))}
          </span>
        </div>
        <label className="flex items-center justify-between gap-2">
          <span>{t.dim}</span>
          <input type="checkbox" checked={dim} onChange={(e) => setDim(e.target.checked)} />
        </label>
        <p className="text-micro text-muted-foreground">{t.note}</p>
      </aside>
    </main>
  )
}
