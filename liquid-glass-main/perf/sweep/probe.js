// Counters, injected before any script of the page (Page.addScriptToEvaluateOnNewDocument).
// Everything is counted per frame: a frame runs from one requestAnimationFrame to the next, and
// what happens in between (a timer, the view transition's callback, a promise) counts for the
// frame it follows. Only while `__probe.on`. Read with `__probe.dump()`.
//
// Order tokens, per frame, in the order they happened:
//   T  a picture of the page taken by the sweep (drawDom from glass-sweep.ts)
//   t  one taken by the lean (glass-gather.ts)       g  one taken by any other glass
//   L  the lean drew                                 W  the wave drew (its main pass)
//   p  the wave's particles                          b  a draw into an offscreen target (blur, copy)
//   B  the band drew (look: band)                    G  any other glass drew
//   c  the cut of the old page was written            k  a hand-driven animation was moved (currentTime)
//   V  a view transition was asked for                R  its pictures are up (ready)
//   U  its callback has run (the new page is there)   E  it ended
(() => {
  if (window.__probe) return
  const nNow = performance.now.bind(performance)
  const nRaf = window.requestAnimationFrame.bind(window)
  const P = { on: false, frames: [], marks: [], dd: [], loaf: [], links: [], log: '' }
  window.__probe = P
  let cur = null
  const fresh = (ts) => ({ ts, gap: 0, script: 0, dd: 0, ddMs: 0, ddPx: 0, ddWho: '', tex: 0, texBytes: 0, mip: 0, draws: 0, size: 0, gbcr: 0, gcs: 0, drawImage: 0, compile: 0, linkMs: 0, order: '' })
  const tok = (c) => {
    if (!P.on) return
    if (cur) cur.order += c
    P.log += c
  }
  const mark = (name, extra) => P.on && P.marks.push({ name, t: nNow(), ...extra })
  P.mark = mark

  const tick = (ts) => {
    if (P.on) {
      if (cur) {
        cur.gap = ts - cur.ts
        P.frames.push(cur)
      }
      cur = fresh(ts)
    } else cur = null
    nRaf(tick)
  }
  nRaf(tick)

  // Script time of the page's own frame callbacks.
  window.requestAnimationFrame = (cb) =>
    nRaf((t) => {
      if (!P.on) return cb(t)
      const s = nNow()
      try {
        return cb(t)
      } finally {
        if (cur) cur.script += nNow() - s
      }
    })

  // Pictures of the page. `__probe.drawDom` is called by the served dom-snapshot.ts when the
  // measuring script wraps it (see measure.mjs); without that, createRange counts them.
  const whoOf = (stack) => (/glass-sweep/.test(stack) ? 'sweep' : /glass-gather/.test(stack) ? 'lean' : /glass-(layer|popup|lens)/.test(stack) ? 'glass' : 'other')
  /** The file that asked for the picture: the first frame of the stack outside the snapshot and this probe. */
  const callerOf = (stack) => {
    for (const line of String(stack).split('\n').slice(1)) {
      const m = /\/([\w.-]+\.(?:tsx?|jsx?|mjs))(?:\?[^:]*)?:(\d+)/.exec(line)
      if (m && !/dom-snapshot|probe/.test(m[1])) return `${m[1]}:${m[2]}`
    }
    return '?'
  }
  let wrapped = false
  P.drawDom = (ms, stack, options) => {
    wrapped = true
    if (!P.on) return
    const who = whoOf(stack)
    const r = options?.region
    const px = r ? Math.max(0, r.right - r.left) * Math.max(0, r.bottom - r.top) : 0
    P.dd.push({ t: nNow() - ms, ms, who, px, from: callerOf(stack) })
    tok(who === 'sweep' ? 'T' : who === 'lean' ? 't' : 'g')
    if (who === 'sweep' && !P.marks.some((m) => m.name === 'turn')) mark('turn')
    if (cur) {
      cur.dd++
      cur.ddMs += ms
      cur.ddPx += px
      cur.ddWho += who[0]
    }
  }
  const createRange = Document.prototype.createRange
  Document.prototype.createRange = function () {
    if (P.on && !wrapped && cur) {
      const who = whoOf(new Error().stack)
      cur.dd++
      cur.ddWho += who[0]
      tok(who === 'sweep' ? 'T' : who === 'lean' ? 't' : 'g')
    }
    return createRange.call(this)
  }

  // WebGL: uploads, draws, mipmaps, shader work, on whichever canvas.
  const tagOf = (gl) => {
    const c = gl.canvas
    if (!c || !c.hasAttribute) return 'G'
    if (c.hasAttribute('data-glass-gather')) return 'L'
    if (c.hasAttribute('data-sweep-band')) return gl instanceof WebGL2RenderingContext ? 'W' : 'B'
    return 'G'
  }
  const fbOf = new WeakMap()
  const sourceBytes = (s) => {
    if (!s || typeof s !== 'object') return 0
    const w = s.naturalWidth || s.videoWidth || s.displayWidth || s.width || 0
    const h = s.naturalHeight || s.videoHeight || s.displayHeight || s.height || 0
    return w * h * 4
  }
  for (const Ctx of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) {
    if (!Ctx) continue
    const proto = Ctx.prototype
    const wrap = (name, fn) => {
      const orig = proto[name]
      if (typeof orig !== 'function') return
      proto[name] = function (...a) {
        if (!P.on) return orig.apply(this, a)
        return fn.call(this, orig, a)
      }
    }
    wrap('texImage2D', function (orig, a) {
      if (cur) {
        cur.tex++
        cur.texBytes += a.length >= 8 ? (a[8] ? a[3] * a[4] * 4 : 0) : sourceBytes(a[5])
      }
      return orig.apply(this, a)
    })
    wrap('texSubImage2D', function (orig, a) {
      if (cur) {
        cur.tex++
        cur.texBytes += a.length >= 9 ? a[4] * a[5] * 4 : sourceBytes(a[6])
      }
      return orig.apply(this, a)
    })
    wrap('generateMipmap', function (orig, a) {
      if (cur) cur.mip++
      return orig.apply(this, a)
    })
    wrap('bindFramebuffer', function (orig, a) {
      fbOf.set(this, a[1])
      return orig.apply(this, a)
    })
    wrap('drawArrays', function (orig, a) {
      if (cur) cur.draws++
      const tag = tagOf(this)
      tok(fbOf.get(this) ? 'b' : tag === 'W' && a[0] === this.POINTS ? 'p' : tag)
      return orig.apply(this, a)
    })
    wrap('compileShader', function (orig, a) {
      if (cur) cur.compile++
      return orig.apply(this, a)
    })
    wrap('getProgramParameter', function (orig, a) {
      const s = nNow()
      try {
        return orig.apply(this, a)
      } finally {
        const ms = nNow() - s
        if (cur) cur.linkMs += ms
        // Which canvas waited on its program (a link the GPU has not finished holds the page until it has).
        if (ms >= 1) P.links.push({ t: s, ms, who: tagOf(this) })
      }
    })
  }

  // Canvas sizes that change, layout reads, 2D copies.
  for (const side of ['width', 'height']) {
    const d = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, side)
    Object.defineProperty(HTMLCanvasElement.prototype, side, {
      get: d.get,
      set(v) {
        if (P.on && cur && d.get.call(this) !== v) cur.size++
        d.set.call(this, v)
      },
      configurable: true,
    })
  }
  const gbcr = Element.prototype.getBoundingClientRect
  Element.prototype.getBoundingClientRect = function () {
    if (P.on && cur) cur.gbcr++
    return gbcr.call(this)
  }
  const gcs = window.getComputedStyle
  window.getComputedStyle = function (...a) {
    if (P.on && cur) cur.gcs++
    return gcs.apply(this, a)
  }
  const drawImage = CanvasRenderingContext2D.prototype.drawImage
  CanvasRenderingContext2D.prototype.drawImage = function (...a) {
    if (P.on && cur) cur.drawImage++
    return drawImage.apply(this, a)
  }

  // The cut (a clip-path written on a rule) and hand-driven animations.
  const clip = Object.getOwnPropertyDescriptor(CSSStyleDeclaration.prototype, 'clipPath')
  if (clip?.set) {
    Object.defineProperty(CSSStyleDeclaration.prototype, 'clipPath', {
      get: clip.get,
      set(v) {
        if (v) tok('c')
        clip.set.call(this, v)
      },
      configurable: true,
    })
  }
  const ct = Object.getOwnPropertyDescriptor(Animation.prototype, 'currentTime')
  Object.defineProperty(Animation.prototype, 'currentTime', {
    get: ct.get,
    set(v) {
      if (!P.inClock) tok('k')
      ct.set.call(this, v)
    },
    configurable: true,
  })

  // The view transition.
  const svt = Document.prototype.startViewTransition
  if (svt) {
    Document.prototype.startViewTransition = function (...a) {
      tok('V')
      mark('vt-start')
      const vt = svt.apply(this, a)
      vt.updateCallbackDone.then(() => (tok('U'), mark('vt-updated')), () => mark('vt-update-failed'))
      vt.ready.then(() => (tok('R'), mark('vt-ready')), () => mark('vt-skipped'))
      vt.finished.then(() => (tok('E'), mark('vt-end')), () => mark('vt-end'))
      return vt
    }
  }

  // The sweep's own marks: its attribute, its canvases, the finger.
  new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'attributes' && m.attributeName === 'data-sweep') mark(document.documentElement.hasAttribute('data-sweep') ? 'sweep-on' : 'sweep-off')
      if (m.type === 'childList') {
        for (const n of m.addedNodes) if (n.nodeType === 1 && n.matches('canvas[data-sweep-band]')) mark('wave-in')
        for (const n of m.removedNodes) if (n.nodeType === 1 && n.matches('canvas[data-sweep-band]')) mark('wave-out')
        for (const n of m.addedNodes) if (n.nodeType === 1 && n.matches('canvas[data-glass-gather]')) mark('lean-in')
        for (const n of m.removedNodes) if (n.nodeType === 1 && n.matches('canvas[data-glass-gather]')) mark('lean-out')
      }
    }
  }).observe(document, { attributes: true, attributeFilter: ['data-sweep'], childList: true, subtree: true })
  for (const type of ['touchstart', 'touchend', 'pointerdown', 'pointerup']) addEventListener(type, () => mark(type), { capture: true, passive: true })
  const push = history.pushState
  history.pushState = function (...a) {
    mark('nav', { to: String(a[2] ?? '') })
    return push.apply(this, a)
  }

  // Long animation frames, with the scripts in them.
  try {
    new PerformanceObserver((list) => {
      if (!P.on) return
      for (const e of list.getEntries())
        P.loaf.push({
          t: e.startTime,
          ms: e.duration,
          blocking: e.blockingDuration,
          render: e.renderStart ? e.startTime + e.duration - e.renderStart : 0,
          style: e.styleAndLayoutStart ? e.startTime + e.duration - e.styleAndLayoutStart : 0,
          scripts: (e.scripts ?? []).map((s) => ({ ms: Math.round(s.duration), forced: Math.round(s.forcedStyleAndLayoutDuration), who: `${s.invoker} ${s.sourceFunctionName ?? ''} ${(s.sourceURL ?? '').split('/').pop()}`.trim() })),
        })
    }).observe({ type: 'long-animation-frame', buffered: false })
  } catch {}

  P.start = () => {
    P.frames = []
    P.marks = []
    P.dd = []
    P.loaf = []
    P.links = []
    P.log = ''
    P.on = true
    console.timeStamp('__probe_sync')
    P.sync = nNow()
  }
  P.dump = () => {
    P.on = false
    // Fonts fetched while it ran (a font that arrives late lays the whole page out again).
    const fonts = performance
      .getEntriesByType('resource')
      .filter((e) => /\.woff2?($|\?)|fonts\.gstatic/.test(e.name) && e.startTime >= (P.frames[0]?.ts ?? 0))
      .map((e) => ({ name: e.name.split('/').pop().slice(0, 48), t: e.startTime, end: e.responseEnd }))
    return { frames: P.frames, marks: P.marks, dd: P.dd, loaf: P.loaf, links: P.links, sync: P.sync, log: P.log, fonts }
  }
  /** The tokens since the last cut (frames mode: one video frame's). */
  let cutAt = 0
  P.cut = () => {
    const s = P.log.slice(cutAt)
    cutAt = P.log.length
    return s
  }
})()
