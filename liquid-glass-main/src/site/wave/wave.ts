// wave — a wave of colour that carries one view of an element into the next.
//
// The look is Jakub Antalik's Distortion Waves (libraries.dev/waves, MIT): its timeline and its
// shader are his files, taken whole into the kit (glass-wave-model.ts, glass-wave-renderer.ts),
// where Sweep turns a whole page behind them. This is the lab's own driver, for one element with
// two views, as his package has it. What is written here is the part his
// package does with a picture made by the browser (the element laid out again inside an SVG, then
// decoded): this one takes its two pictures with the kit's own `drawDom`, which paints the DOM into
// a canvas in the same task, so there is nothing to wait for and no hand-over to time. The rest
// follows his controller: a clear canvas lies over the element and owns only the pixels the wave
// changes, the element shows its first view until the front has left the area and the second from
// then on, and the canvas lets go over a short fade.
//
//   const wave = createWave(root, { content, revealed })
//   wave.play({ source: token })        // the wave leaves from `source` and ends on `revealed`
//   wave.reset()                        // the first view again, at once
//
// `root` is a positioned box that clips to its corners; `content` and `revealed` lie on top of
// each other inside it. Anything marked `data-wave-skip` (a button laid over the canvas) is left
// out of the pictures and is never bent.

import { drawDom } from '@/components/liquid-glass/dom-snapshot'

import { defaultStyle, duration, lightSinglePalette, lightStyle, makeParticles, newFront, PALETTES, particleAt, rimLumps, singlePalette, hexToRgb, smooth, waveFront } from '@/components/liquid-glass/glass-wave-model'
import type { Front, Palette, PaletteName, Particle, Rect, Spot, WaveStyle, WaveType } from '@/components/liquid-glass/glass-wave-model'
import { WaveRenderer } from '@/components/liquid-glass/glass-wave-renderer'
import type { DotBuffer, ScreenSlot } from '@/components/liquid-glass/glass-wave-renderer'

export type { Palette, PaletteName, Rect, WaveStyle, WaveType }
export { defaultStyle, duration, PALETTES }

/** Any of the wave's numbers, over the defaults of its type. Lengths are in points (see `scale`). */
export type WaveTune = Partial<Omit<WaveStyle, 'type' | 'palette' | 'cornerRadius'>>

export type WaveOptions = {
  /** Where it leaves from: an element inside the root, or a box in the root's own CSS px. Default: the middle. */
  source?: Element | Rect | null
  type?: WaveType
  /** A palette by name, one colour as `#RRGGBB`, or the colours themselves. */
  palette?: PaletteName | Palette | (string & {})
  tune?: WaveTune
  /** The wave's look for the surface under it. "auto" (default) reads the root's own colour, or the page's colour scheme, as the wave leaves. */
  appearance?: 'auto' | 'light' | 'dark'
  /** CSS px to a point. The wave was tuned on a phone (393 × 852): by default a smaller box gets a smaller wave. */
  scale?: number | 'auto'
  /** How fast it plays: 0.5 is half speed. For looking; the timings themselves are in `tune`. */
  speed?: number
  onFinish?: () => void
}

export type Wave = {
  play: (options?: WaveOptions) => void
  /** Stands still at `progress` (0–1) of the wave `options` describe. */
  scrub: (progress: number, options?: WaveOptions) => void
  reset: () => void
  destroy: () => void
  /** Seconds the wave of these options takes at speed 1. */
  duration: (options?: WaveOptions) => number
}

const PHONE_AREA = 393 * 852
/** Seconds over which the canvas lets go of the second view once the front has left the area. */
const HANDOVER = 0.12
/** The reduced-motion fallback: the second view fades in, ms. */
const FADE = 300
const MAX_PIXELS = 9_000_000
const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi)
const px = (v: string) => parseFloat(v) || 0

/** Whether an element sits on a light surface: onLightSurface of Distortion Waves' capture.ts (the first background colour on itself or an ancestor, by its luminance; with none, the page's colour scheme). */
function onLightSurface(el: Element): boolean {
  for (let n: Element | null = el; n; n = n.parentElement) {
    const v = getComputedStyle(n).backgroundColor.match(/[\d.]+/g)?.map(Number)
    if (!v || v.length < 3 || (v[3] ?? 1) < 0.5) continue
    const lin = (x: number) => ((x /= 255) <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4))
    return 0.2126 * lin(v[0]) + 0.7152 * lin(v[1]) + 0.0722 * lin(v[2]) > 0.3
  }
  const scheme = getComputedStyle(document.documentElement).colorScheme || 'normal'
  if (!/dark/.test(scheme)) return true
  if (!/light/.test(scheme)) return false
  return !matchMedia('(prefers-color-scheme: dark)').matches
}

function paletteOf(given: WaveOptions['palette'], fallback: Palette, light = false): Palette {
  if (!given) return fallback
  if (typeof given !== 'string') return given
  if (given in PALETTES) return PALETTES[given as PaletteName]
  return /^#?[0-9a-f]{6}$/i.test(given) ? (light ? lightSinglePalette : singlePalette)(hexToRgb(given)) : fallback
}

/** The first ancestor's colour that is not clear: what lies under the root's own. */
function backdropOf(element: Element) {
  for (let n = element.parentElement; n; n = n.parentElement) {
    const c = getComputedStyle(n).backgroundColor
    if (c && c !== 'transparent' && !/,\s*0\)$/.test(c)) return c
  }
  return '#fff'
}

type Geometry = { w: number; h: number; bl: number; bt: number; k: number; vw: number; vh: number; bs: number; W: number; H: number; radius: number; radii: string }

export function createWave(root: HTMLElement, views: { content: HTMLElement; revealed: HTMLElement }): Wave {
  const { content, revealed } = views
  let canvas: HTMLCanvasElement | null = null
  let renderer: WaveRenderer | null = null
  let geom: Geometry | null = null
  let style = defaultStyle('center')
  /** Drawn for a light surface (`appearance`). */
  let light = false
  let total = duration(style)
  let particles: Particle[] = []
  let dots: DotBuffer = { data: new Float32Array(0), count: 0 }
  let src: Rect = { x: 0, y: 0, w: 1, h: 1 }
  let clearAt = 1
  let raf = 0
  let fade: Animation | null = null
  let destroyed = false
  const front: Front = newFront()
  const probe: Front = newFront()
  const spot: Spot = { x: 0, y: 0, a: 0 }
  const pictures: Record<ScreenSlot, HTMLCanvasElement | null> = { content: null, revealed: null }
  const still = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null

  /** Which view the element shows: 0 the first, 1 the second. */
  const show = (second: boolean) => {
    content.style.visibility = second ? 'hidden' : 'visible'
    revealed.style.visibility = second ? 'visible' : 'hidden'
    content.inert = second
    revealed.inert = !second
  }
  show(false)

  const ensure = () => {
    if (renderer) return renderer.lost ? null : renderer
    const made = document.createElement('canvas')
    made.setAttribute('data-wave-skip', '')
    made.setAttribute('aria-hidden', 'true')
    Object.assign(made.style, { position: 'absolute', left: '0', top: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: '1', display: 'none' })
    const r = new WaveRenderer(made, { alpha: true })
    if (!r.ok) return null
    // Nothing can be drawn once the context is gone: the wave ends where it was going.
    made.addEventListener('webglcontextlost', (e) => {
      e.preventDefault()
      if (raf) finish(true)
    })
    root.appendChild(made)
    canvas = made
    renderer = r
    return r
  }

  const measure = (options: WaveOptions) => {
    const box = root.getBoundingClientRect()
    const cs = getComputedStyle(root)
    const bl = px(cs.borderLeftWidth)
    const bt = px(cs.borderTopWidth)
    const w = Math.max(box.width - bl - px(cs.borderRightWidth), 1)
    const h = Math.max(box.height - bt - px(cs.borderBottomWidth), 1)
    const most = Math.min(box.width, box.height) / 2
    const corner = (value: string, border: number) => Math.max(Math.min(px(value.split(' ')[0]), most) - border, 0)
    const corners = [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius].map((value) => corner(value, bl))
    const scale = options.scale ?? 'auto'
    const k = typeof scale === 'number' && scale > 0 ? scale : clamp(Math.sqrt((w * h) / PHONE_AREA), 0.6, 2.2)
    const limit = renderer?.maxTextureSize || 4096
    const bs = Math.min(window.devicePixelRatio || 1, Math.sqrt(MAX_PIXELS / (w * h)), limit / w, limit / h)
    geom = { w, h, bl, bt, k, vw: w / k, vh: h / k, bs, W: Math.max(1, Math.round(w * bs)), H: Math.max(1, Math.round(h * bs)), radius: Math.max(...corners), radii: corners.map((c) => `${c}px`).join(' ') }
    if (canvas) {
      if (canvas.width !== geom.W || canvas.height !== geom.H) {
        canvas.width = geom.W
        canvas.height = geom.H
      }
      canvas.style.borderRadius = geom.radii
    }
    return { geom, box }
  }

  /** The style of these options, the source in points, and when the front has left the area. */
  const set = (options: WaveOptions) => {
    const { geom: g, box } = measure(options)
    const s = defaultStyle(options.type ?? 'center')
    const into = s as unknown as Record<string, number>
    for (const [key, v] of Object.entries(options.tune ?? {})) if (typeof v === 'number' && Number.isFinite(v)) into[key] = v
    light = (options.appearance ?? 'auto') === 'auto' ? onLightSurface(root) : options.appearance === 'light'
    s.palette = paletteOf(options.palette, s.palette, light)
    s.cornerRadius = g.radius / g.k
    // The hairline and the dots grow with the square root of the scale: a card twice the size wants a firmer line, not one twice as thick.
    const thin = Math.sqrt(g.k)
    s.hairlineWidth /= thin
    s.particleSize /= thin
    style = light ? lightStyle(s) : s
    total = duration(s)
    particles = makeParticles(s)
    if (dots.data.length < particles.length * 3) dots = { data: new Float32Array(particles.length * 3), count: 0 }

    const given = options.source
    let css: Rect
    if (given instanceof Element) {
      const r = given.getBoundingClientRect()
      css = { x: r.left - box.left - g.bl, y: r.top - box.top - g.bt, w: r.width, h: r.height }
    } else if (given) css = given
    else if (s.type === 'center') css = { x: g.w / 2 - 29 * g.k, y: g.h / 2 - 29 * g.k, w: 58 * g.k, h: 58 * g.k }
    else if (s.type === 'horizontal') {
      const long = Math.min(g.h * 0.5, 240 * g.k)
      css = { x: -20 * g.k, y: (g.h - long) / 2, w: 40 * g.k, h: long }
    } else {
      const long = Math.min(g.w - 48 * g.k, 345 * g.k)
      css = { x: (g.w - long) / 2, y: g.h - 82 * g.k, w: long, h: 58 * g.k }
    }
    src = { x: css.x / g.k, y: css.y / g.k, w: css.w / g.k, h: css.h / g.k }

    const cleared = (p: number) => waveFront(p, src, g.vw, g.vh, s, null, probe).hasCleared
    clearAt = 1
    if (cleared(1)) {
      let lo = s.anticipation / total
      let hi = 1
      for (let i = 0; i < 22; i++) {
        const mid = (lo + hi) / 2
        if (cleared(mid)) hi = mid
        else lo = mid
      }
      clearAt = hi
    }
    return g
  }

  /** A picture of one view as it lies in the root's padding box, its corners left square: where the lens reaches past the edge it finds the card. */
  const picture = (which: ScreenSlot, g: Geometry) => {
    const r = renderer
    if (!r) return
    let into = pictures[which]
    if (!into) {
      // Text drawn in a canvas takes its smoothing from the canvas's place in the document: one that
      // is not in it draws every letter heavier than the page does, and the words the wave owns
      // would thicken as it passes. So the picture is taken in a canvas that lies, unseen, in the root.
      into = pictures[which] = document.createElement('canvas')
      into.setAttribute('data-wave-skip', '')
      into.setAttribute('aria-hidden', 'true')
      Object.assign(into.style, { position: 'absolute', left: '0', top: '0', width: '0', height: '0', visibility: 'hidden', pointerEvents: 'none' })
      root.appendChild(into)
    }
    if (into.width !== g.W || into.height !== g.H) {
      into.width = g.W
      into.height = g.H
    }
    const ctx = into.getContext('2d')
    if (!ctx) return
    const box = root.getBoundingClientRect()
    ctx.setTransform(g.bs, 0, 0, g.bs, 0, 0)
    ctx.globalAlpha = 1
    ctx.fillStyle = backdropOf(root)
    ctx.fillRect(0, 0, g.w, g.h)
    ctx.fillStyle = getComputedStyle(root).backgroundColor
    ctx.fillRect(0, 0, g.w, g.h)
    // The view is painted as if it were the one showing; nothing is drawn to the screen in between.
    const layer = which === 'content' ? content : revealed
    const was = layer.style.visibility
    layer.style.visibility = 'visible'
    try {
      drawDom(ctx, layer, { origin: { left: box.left + g.bl, top: box.top + g.bt }, skip: (el) => el.hasAttribute('data-wave-skip') })
    } finally {
      layer.style.visibility = was
    }
    r.setScreen(into, g.vw, g.vh, style.blur, which)
  }

  const draw = (p: number) => {
    const r = renderer
    const g = geom
    if (!r || !g || r.lost) return
    if (p <= 0 || p >= 1) {
      r.clear()
      show(p >= 1)
      return
    }
    waveFront(p, src, g.vw, g.vh, style, null, front)
    // The first view until the front has left the area, the second from then on, and the canvas lets go of it over a moment.
    const letGo = HANDOVER / total
    const second = p >= clearAt
    show(second)
    const floor = second ? 1 - smooth(clearAt, clearAt + letGo, p) : 0
    r.setSize(g.vw, g.vh)
    r.setBlur(style.blur)
    let count = 0
    if (front.time > 0) {
      for (const particle of particles) {
        particleAt(particle, front, src, style, spot)
        if (spot.a <= 0.002) continue
        dots.data[count * 3] = spot.x
        dots.data[count * 3 + 1] = spot.y
        dots.data[count * 3 + 2] = Math.floor(particle.size * 10) + Math.min(spot.a, 0.999)
        count++
      }
    }
    dots.count = count
    r.render(front, style, rimLumps(p * total, g.vw, g.vh, style.cornerRadius, style.rimPulse), dots, { floor, gain: 1, round: true, same: false, light })
  }

  const halt = () => {
    cancelAnimationFrame(raf)
    raf = 0
    fade?.cancel()
    fade = null
  }

  const finish = (second: boolean, done?: () => void) => {
    halt()
    if (renderer && !renderer.lost) renderer.clear()
    if (canvas) canvas.style.display = 'none'
    show(second)
    done?.()
  }

  const ready = (options: WaveOptions) => {
    const r = ensure()
    if (!r) return null
    const g = set(options)
    canvas!.style.display = 'block'
    picture('content', g)
    picture('revealed', g)
    return g
  }

  return {
    play(options = {}) {
      if (destroyed) return
      halt()
      show(false)
      // Reduced motion, or no WebGL2: the second view fades in, and nothing moves.
      if (still?.matches || !ready(options)) {
        show(true)
        fade = revealed.animate([{ opacity: 0 }, { opacity: 1 }], { duration: FADE, easing: 'ease' })
        fade.onfinish = () => finish(true, options.onFinish)
        return
      }
      const speed = options.speed && options.speed > 0 ? options.speed : 1
      let began = -1
      const tick = (now: number) => {
        if (began < 0) began = now
        const p = Math.min(((now - began) * speed) / (total * 1000), 1)
        if (p >= 1) return finish(true, options.onFinish)
        draw(p)
        raf = requestAnimationFrame(tick)
      }
      raf = requestAnimationFrame(tick)
    },
    scrub(progress, options = {}) {
      if (destroyed) return
      halt()
      show(false)
      if (!ready(options)) return
      draw(clamp(progress, 0, 1))
    },
    reset() {
      finish(false)
    },
    duration(options = {}) {
      const s = defaultStyle(options.type ?? 'center')
      Object.assign(s, options.tune)
      return duration(s)
    },
    destroy() {
      destroyed = true
      halt()
      if (renderer?.ok) {
        renderer.dispose()
        // The canvas is ours alone: its context goes back now; browsers allow only so many.
        canvas?.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext()
      }
      canvas?.remove()
      pictures.content?.remove()
      pictures.revealed?.remove()
      pictures.content = pictures.revealed = null
      canvas = null
      renderer = null
      content.style.visibility = revealed.style.visibility = ''
      content.inert = revealed.inert = false
    },
  }
}
