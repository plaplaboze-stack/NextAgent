// Counters for any page of the site, injected before the page's own scripts
// (Page.addScriptToEvaluateOnNewDocument). Nothing in the repo's source knows of it.
//
// What is counted goes to the window that is open: `load` from the start of the document,
// then whatever the measuring script opens (`__kit.open('idle')`, `__kit.open('motion')`).
// A window that asks for frames (`open(name, true)`) also keeps one record a frame, from a
// requestAnimationFrame loop of the probe's own; one that does not (idle) starts no loop, so
// what wakes the page in it is the page's doing alone.
//
//   n[...]   how many times        ms[...]  time inside the call, on the main thread
//   px[...]  pixels or texels      (keys: gl.* WebGL calls, sync.* calls that wait for the GPU
//                                   or read back, g2d.* 2D canvas, layout.* forced-layout reads,
//                                   wake.* what woke the page, dd pictures of the page)
(() => {
  if (window.__kit) return
  const nNow = performance.now.bind(performance)
  const nRaf = window.requestAnimationFrame.bind(window)
  const fresh = (name, t) => ({ name, t0: t, t1: 0, n: {}, ms: {}, px: {}, frames: null, inputs: [] })
  const K = { win: fresh('load', 0), wins: [], contexts: [], first: {}, vitals: { fcp: 0, lcp: 0, lcpSize: 0, cls: 0, longtasks: [], loaf: [], events: [] }, lost: [] }
  window.__kit = K
  let cur = null
  const bump = (key, n = 1) => {
    const w = K.win
    w.n[key] = (w.n[key] ?? 0) + n
    if (cur) cur.n[key] = (cur.n[key] ?? 0) + n
  }
  const spend = (key, ms) => {
    const w = K.win
    w.ms[key] = (w.ms[key] ?? 0) + ms
    if (cur) cur.ms[key] = (cur.ms[key] ?? 0) + ms
  }
  const area = (key, px) => {
    const w = K.win
    w.px[key] = (w.px[key] ?? 0) + px
    if (cur) cur.px[key] = (cur.px[key] ?? 0) + px
  }

  // Frames, only while a window asks for them.
  let ticking = false
  const tick = (ts) => {
    const w = K.win
    if (!w.frames) return void (ticking = false, cur = null)
    if (cur) {
      cur.gap = ts - cur.ts
      w.frames.push(cur)
      for (const i of w.inputs) if (i.toDraw !== undefined && i.toFrame === undefined) i.toFrame = ts - i.ts
    }
    cur = { ts, gap: 0, script: 0, n: {}, ms: {}, px: {} }
    nRaf(tick)
  }
  K.open = (name, frames = false) => {
    const t = nNow()
    K.win.t1 = t
    K.wins.push(K.win)
    K.win = fresh(name, t)
    cur = null
    // (Where this window starts in Chrome's own trace of the run: a user-timing mark.)
    performance.mark('kit:' + name)
    if (frames) {
      K.win.frames = []
      if (!ticking) (ticking = true), nRaf(tick)
    }
  }
  K.close = () => K.open('rest')

  // What wakes the page: its frame callbacks, its timers, its observers.
  window.requestAnimationFrame = (cb) =>
    nRaf((t) => {
      bump('wake.raf')
      const s = nNow()
      try {
        return cb(t)
      } finally {
        const d = nNow() - s
        spend('script.raf', d)
        if (cur) cur.script += d
      }
    })
  for (const name of ['setTimeout', 'setInterval']) {
    const native = window[name]
    window[name] = function (cb, ...rest) {
      if (typeof cb !== 'function') return native.call(this, cb, ...rest)
      return native.call(
        this,
        function (...a) {
          bump('wake.timer')
          const s = nNow()
          try {
            return cb.apply(this, a)
          } finally {
            spend('script.timer', nNow() - s)
          }
        },
        ...rest,
      )
    }
  }
  for (const name of ['MutationObserver', 'ResizeObserver', 'IntersectionObserver']) {
    const Native = window[name]
    if (!Native) continue
    window[name] = class extends Native {
      constructor(cb, ...rest) {
        super((...a) => {
          bump('wake.observer')
          const s = nNow()
          try {
            return cb(...a)
          } finally {
            spend('script.observer', nNow() - s)
          }
        }, ...rest)
      }
    }
  }

  // Contexts: every one asked for, with what was asked and what was given.
  const glCanvases = new WeakSet()
  const seen = new WeakMap()
  for (const Canvas of [window.HTMLCanvasElement, window.OffscreenCanvas]) {
    if (!Canvas) continue
    const native = Canvas.prototype.getContext
    Canvas.prototype.getContext = function (type, attrs) {
      const ctx = native.call(this, type, attrs)
      if (!ctx) return ctx
      const had = seen.get(this)
      if (had === type) return ctx
      seen.set(this, type)
      if (/webgl/.test(type)) {
        glCanvases.add(this)
        bump('ctx.' + type)
        K.contexts.push({ type, t: nNow(), asked: attrs ?? null, got: ctx.getContextAttributes(), ref: new WeakRef(ctx), from: (new Error().stack ?? '').split('\n')[2]?.trim().slice(0, 160) })
      } else bump('ctx.' + type + (attrs?.willReadFrequently ? '.readOften' : ''))
      return ctx
    }
  }

  // WebGL: counts, time on the main thread, texels uploaded, pixels shaded.
  const state = new WeakMap()
  const stateOf = (gl) => {
    let s = state.get(gl)
    if (!s) state.set(gl, (s = { vp: [0, 0, 0, 0], sc: [0, 0, 0, 0], scOn: false, fb: null, unit: 0, bound: new Map(), size: new WeakMap() }))
    return s
  }
  const natives = {}
  const SYNC = ['getError', 'getParameter', 'getShaderParameter', 'getProgramParameter', 'getShaderInfoLog', 'getProgramInfoLog', 'readPixels', 'getUniformLocation', 'getAttribLocation', 'checkFramebufferStatus', 'isContextLost', 'finish', 'getActiveUniform', 'getActiveUniforms', 'getUniformBlockIndex', 'getActiveUniformBlockParameter', 'getSupportedExtensions', 'getExtension', 'clientWaitSync', 'getSyncParameter', 'getBufferSubData', 'getContextAttributes', 'getQueryParameter', 'getTexParameter', 'getFramebufferAttachmentParameter', 'getShaderPrecisionFormat']
  const TIMED = ['texImage2D', 'texSubImage2D', 'texStorage2D', 'generateMipmap', 'drawArrays', 'drawElements', 'compileShader', 'linkProgram', 'clear', 'blitFramebuffer', 'copyTexSubImage2D', 'bufferData', 'bufferSubData']
  const COUNTED = ['invalidateFramebuffer', 'useProgram', 'uniform1f', 'uniform2f', 'uniform3f', 'uniform4f', 'uniform1i', 'uniform4fv', 'uniform2fv', 'uniformMatrix3fv', 'createTexture', 'deleteTexture', 'deleteShader', 'detachShader', 'deleteProgram', 'createFramebuffer', 'pixelStorei']
  const sourceArea = (s) => (s && typeof s === 'object' && 'width' in s ? (s.videoWidth ?? s.naturalWidth ?? s.width) * (s.videoHeight ?? s.naturalHeight ?? s.height) : 0)
  for (const Ctx of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) {
    if (!Ctx) continue
    const proto = Ctx.prototype
    natives[Ctx.name] = { getError: proto.getError, isContextLost: proto.isContextLost, getExtension: proto.getExtension }
    for (const name of SYNC) {
      const native = proto[name]
      if (!native) continue
      proto[name] = function (...a) {
        const s = nNow()
        try {
          return native.apply(this, a)
        } finally {
          bump('sync.' + name)
          spend('sync.' + name, nNow() - s)
        }
      }
    }
    for (const name of COUNTED) {
      const native = proto[name]
      if (!native) continue
      proto[name] = function (...a) {
        bump('gl.' + name)
        return native.apply(this, a)
      }
    }
    const wrap = (name, before) => {
      const native = proto[name]
      if (!native) return
      proto[name] = function (...a) {
        before?.(this, a)
        return native.apply(this, a)
      }
    }
    wrap('viewport', (gl, a) => (stateOf(gl).vp = a.slice(0, 4)))
    wrap('scissor', (gl, a) => (stateOf(gl).sc = a.slice(0, 4)))
    wrap('enable', (gl, a) => a[0] === 0x0c11 && (stateOf(gl).scOn = true))
    wrap('disable', (gl, a) => a[0] === 0x0c11 && (stateOf(gl).scOn = false))
    wrap('bindFramebuffer', (gl, a) => (bump('gl.bindFramebuffer'), a[0] !== 0x8ca8 && (stateOf(gl).fb = a[1])))
    wrap('activeTexture', (gl, a) => (stateOf(gl).unit = a[0]))
    wrap('bindTexture', (gl, a) => stateOf(gl).bound.set(stateOf(gl).unit + ':' + a[0], a[1]))
    const boundOf = (gl, target) => stateOf(gl).bound.get(stateOf(gl).unit + ':' + target)
    for (const name of TIMED) {
      const native = proto[name]
      if (!native) continue
      proto[name] = function (...a) {
        const st = stateOf(this)
        const key = 'gl.' + name
        if (name === 'texImage2D') {
          const px = a.length >= 9 ? a[3] * a[4] : sourceArea(a[5])
          area(key, px)
          if (a[1] === 0) {
            const t = boundOf(this, a[0])
            if (t) st.size.set(t, a.length >= 9 ? a[3] * a[4] : px)
          }
        } else if (name === 'texSubImage2D') area(key, a.length >= 9 ? a[4] * a[5] : sourceArea(a[6]))
        else if (name === 'texStorage2D') {
          const t = boundOf(this, a[0])
          if (t) st.size.set(t, a[3] * a[4])
          area(key, a[3] * a[4])
        } else if (name === 'generateMipmap') {
          const t = boundOf(this, a[0])
          area(key, (t && st.size.get(t)) || 0)
        } else if (name === 'drawArrays' || name === 'drawElements') {
          let [x, y, w, h] = st.vp
          if (st.scOn) {
            const [sx, sy, sw, sh] = st.sc
            const x0 = Math.max(x, sx), y0 = Math.max(y, sy)
            w = Math.max(0, Math.min(x + w, sx + sw) - x0)
            h = Math.max(0, Math.min(y + h, sy + sh) - y0)
          }
          area(st.fb ? 'gl.shadedOffscreen' : 'gl.shaded', w * h)
          if (!st.fb) glassDrew()
          if (K.first.draw === undefined) K.first.draw = nNow()
        } else if (name === 'compileShader' && K.first.compile === undefined) K.first.compile = nNow()
        const s = nNow()
        try {
          return native.apply(this, a)
        } finally {
          bump(key)
          spend(key, nNow() - s)
        }
      }
    }
  }
  /** Every error a live context holds (asked outside the frames that are measured). */
  K.glErrors = () => {
    const out = []
    for (const c of K.contexts) {
      const gl = c.ref.deref()
      if (!gl) continue
      const nat = natives[gl.constructor.name]
      if (nat.isContextLost.call(gl)) continue
      for (let i = 0, e; i < 8 && (e = nat.getError.call(gl)); i++) out.push({ type: c.type, error: e })
    }
    return out
  }
  K.live = () =>
    K.contexts.map((c) => {
      const gl = c.ref.deref()
      return { type: c.type, t: Math.round(c.t), asked: c.asked, got: c.got, from: c.from, state: !gl ? 'collected' : natives[gl.constructor.name].isContextLost.call(gl) ? 'lost' : 'live', w: gl?.drawingBufferWidth, h: gl?.drawingBufferHeight, inDom: !!gl?.canvas?.isConnected }
    })
  /** Loses every live context (WEBGL_lose_context) and notes what the page does about it. */
  K.lose = () => {
    const t = nNow()
    for (const c of K.contexts) {
      const gl = c.ref.deref()
      if (!gl) continue
      const nat = natives[gl.constructor.name]
      if (nat.isContextLost.call(gl)) continue
      const ext = nat.getExtension.call(gl, 'WEBGL_lose_context')
      if (!ext) continue
      const rec = { type: c.type, from: c.from, lostAt: undefined, restoredAt: undefined, prevented: undefined }
      K.lost.push(rec)
      gl.canvas.addEventListener('webglcontextlost', (e) => queueMicrotask(() => ((rec.lostAt = nNow() - t), (rec.prevented = e.defaultPrevented))))
      gl.canvas.addEventListener('webglcontextrestored', () => (rec.restoredAt = nNow() - t))
      rec.ext = new WeakRef(ext)
      ext.loseContext()
    }
    K.lostT = t
  }
  K.restore = () => {
    for (const r of K.lost) {
      try {
        r.ext?.deref()?.restoreContext()
      } catch (e) {
        r.restoreError = String(e.message ?? e)
      }
    }
  }
  K.lostReport = () => K.lost.map(({ ext, ...r }) => r)

  // Inputs, and how long until glass drew for them.
  const pending = []
  function glassDrew() {
    if (!pending.length) return
    const t = nNow()
    for (const i of pending.splice(0)) i.toDraw = t - i.ts
  }
  for (const type of ['pointerdown', 'pointerup', 'keydown', 'input']) {
    window.addEventListener(
      type,
      (e) => {
        if (!e.isTrusted || K.win.name === 'load' || K.win.name === 'rest') return
        const rec = { type, ts: e.timeStamp, seen: nNow() - e.timeStamp, toDraw: undefined, toFrame: undefined }
        K.win.inputs.push(rec)
        pending.push(rec)
      },
      true,
    )
  }

  // 2D canvases: copies out of a WebGL canvas, other draws, read-backs, new sizes.
  const C2D = window.CanvasRenderingContext2D.prototype
  const draw = C2D.drawImage
  C2D.drawImage = function (src, ...a) {
    const gl = src instanceof HTMLCanvasElement && glCanvases.has(src)
    const key = gl ? 'g2d.drawImageGL' : 'g2d.drawImage'
    area(key, a.length >= 8 ? a[6] * a[7] : a.length >= 4 ? a[2] * a[3] : sourceArea(src))
    const s = nNow()
    try {
      return draw.call(this, src, ...a)
    } finally {
      bump(key)
      spend(key, nNow() - s)
      if (gl) {
        glassDrew()
        if (K.first.glass === undefined) {
          K.first.glass = nNow()
          const w = K.wins[0] ?? K.win
          K.first.shaderMs = ['gl.compileShader', 'gl.linkProgram', 'sync.getProgramParameter', 'sync.getShaderParameter', 'sync.getUniformLocation'].reduce((sum, k) => sum + (K.win.ms[k] ?? 0) + (w === K.win ? 0 : (w.ms[k] ?? 0)), 0)
          K.first.drawMs = (K.win.ms['gl.drawArrays'] ?? 0) + (w === K.win ? 0 : (w.ms['gl.drawArrays'] ?? 0))
        }
      }
    }
  }
  const read = C2D.getImageData
  C2D.getImageData = function (...a) {
    const s = nNow()
    try {
      return read.apply(this, a)
    } finally {
      bump('sync.getImageData')
      spend('sync.getImageData', nNow() - s)
      area('sync.getImageData', Math.abs(a[2] * a[3]))
    }
  }
  for (const prop of ['width', 'height']) {
    const d = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, prop)
    Object.defineProperty(HTMLCanvasElement.prototype, prop, {
      ...d,
      set(v) {
        if (d.get.call(this) !== v) bump('canvas.resize')
        d.set.call(this, v)
      },
    })
  }

  // Pictures of the page (drawDom makes one Range a picture) and reads that force layout.
  const range = Document.prototype.createRange
  Document.prototype.createRange = function () {
    bump('dd')
    return range.call(this)
  }
  const rect = Element.prototype.getBoundingClientRect
  Element.prototype.getBoundingClientRect = function () {
    bump('layout.rect')
    return rect.call(this)
  }
  const rects = Range.prototype.getClientRects
  Range.prototype.getClientRects = function () {
    bump('layout.rangeRects')
    return rects.call(this)
  }
  const style = window.getComputedStyle
  window.getComputedStyle = function (...a) {
    bump('layout.style')
    return style.apply(this, a)
  }

  // What the browser itself reports.
  const watch = (type, fn, extra) => {
    try {
      new PerformanceObserver((l) => l.getEntries().forEach(fn)).observe({ type, buffered: true, ...extra })
    } catch {}
  }
  const V = K.vitals
  watch('paint', (e) => e.name === 'first-contentful-paint' && (V.fcp = e.startTime))
  watch('largest-contentful-paint', (e) => ((V.lcp = e.startTime), (V.lcpSize = e.size), (V.lcpEl = e.element?.tagName)))
  watch('layout-shift', (e) => !e.hadRecentInput && (V.cls += e.value))
  watch('longtask', (e) => V.longtasks.push([Math.round(e.startTime), Math.round(e.duration)]))
  watch('long-animation-frame', (e) => V.loaf.push([Math.round(e.startTime), Math.round(e.duration), Math.round(e.blockingDuration), Math.round(e.forcedStyleAndLayoutDuration ?? e.scripts?.reduce((s, x) => s + x.forcedStyleAndLayoutDuration, 0) ?? 0)]))
  watch('event', (e) => V.events.push([e.name, Math.round(e.startTime), Math.round(e.processingStart - e.startTime), Math.round(e.processingEnd - e.processingStart), Math.round(e.duration), e.interactionId ?? 0]), { durationThreshold: 16 })

  K.dump = () => {
    K.win.t1 = nNow()
    return { wins: [...K.wins, K.win], first: K.first, vitals: K.vitals, contexts: K.live(), nav: performance.getEntriesByType('navigation').map((e) => ({ responseEnd: e.responseEnd, domInteractive: e.domInteractive, domContentLoaded: e.domContentLoadedEventEnd, load: e.loadEventEnd }))[0], hidden: document.hidden, dpr: devicePixelRatio }
  }
})()
