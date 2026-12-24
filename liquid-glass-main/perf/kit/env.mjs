// Which GPU the measuring browser really draws with. Run it before trusting any number of the
// other scripts here: a headless Chrome that fell back to SwiftShader (a GPU written in software)
// measures nothing a phone or a laptop does.
//
//   node perf/kit/env.mjs [--out <folder>] [--url http://127.0.0.1:5221]
//
// Three independent answers, and the script fails (exit 1) unless all three name a hardware GPU:
//   1. SystemInfo.getInfo         what the browser process knows of the GPU and its feature status
//   2. chrome://gpu               the page Chrome itself shows (its text, kept whole in --out)
//   3. WEBGL_debug_renderer_info  what a WebGL2 context of a page is told it runs on
//
// The limits of this profile are printed with it: slowing the processor (Emulation.setCPUThrottlingRate)
// slows the renderer's main thread only. The GPU process and the GPU itself run at full speed.
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { launch, needWebSocket, openTab, sleep } from '../lib/cdp.mjs'

needWebSocket()
const args = process.argv.slice(2)
const opt = (name, fallback) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : fallback)
const out = opt('out', null)
const url = opt('url', null)

const browser = await launch()
const info = await browser.send('SystemInfo.getInfo')
const version = await browser.send('Browser.getVersion')

// chrome://gpu, as text. (Its content is in shadow roots: they are walked.)
const gpuTab = await openTab(browser, { phone: null })
await gpuTab.goto('chrome://gpu')
await sleep(1500)
const gpuText = await gpuTab.evaluate(`(() => {
  const walk = (n) => {
    let s = ''
    for (const c of n.childNodes) {
      if (c.nodeType === 3) s += c.textContent
      else if (c.nodeType === 1) {
        if (/^(SCRIPT|STYLE)$/.test(c.tagName)) continue
        s += walk(c.shadowRoot ?? c)
        if (/^(DIV|TR|LI|H[1-6]|P|BR|TABLE)$/.test(c.tagName)) s += '\\n'
        else if (c.tagName === 'TD') s += '\\t'
      }
    }
    return s
  }
  return walk(document.body).replace(/\\n\\s*\\n+/g, '\\n')
})()`)
await gpuTab.close()

// What a page's own WebGL2 context is told, with the attributes it got by default.
const tab = await openTab(browser, { phone: null })
await tab.goto(url ?? 'about:blank')
const webgl = await tab.evaluate(`(() => {
  const gl = document.createElement('canvas').getContext('webgl2')
  if (!gl) return null
  const dbg = gl.getExtension('WEBGL_debug_renderer_info')
  return {
    vendor: dbg ? gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) : null,
    renderer: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
    version: gl.getParameter(gl.VERSION),
    maxTextureSize: gl.getParameter(gl.MAX_TEXTURE_SIZE),
    defaultAttributes: gl.getContextAttributes(),
    extensions: gl.getSupportedExtensions(),
  }
})()`)
await tab.close()
await browser.close()

const device = info.gpu.devices[0] ?? {}
const status = info.gpu.featureStatus ?? {}
const software = /swiftshader|llvmpipe|software|basic render/i
const answers = [
  ['SystemInfo.getInfo', `${device.vendorString} ${device.deviceString} (driver ${device.driverVendor} ${device.driverVersion})`],
  ['chrome://gpu', (gpuText.match(/GL_RENDERER\s*\t?\s*([^\n]+)/) ?? gpuText.match(/ANGLE \([^\n]+/) ?? ['', 'not found'])[1] ?? (gpuText.match(/ANGLE \([^\n]+/) ?? ['not found'])[0]],
  ['WEBGL_debug_renderer_info', webgl ? `${webgl.vendor} / ${webgl.renderer}` : 'no WebGL2'],
]
const wanted = ['webgl', 'webgl2', 'gpu_compositing', 'rasterization', '2d_canvas']
const hard = (v) => /^enabled/.test(v ?? '')
const bad = answers.filter(([, v]) => !v || v === 'not found' || v === 'no WebGL2' || software.test(v))
const off = wanted.filter((k) => k in status && !hard(status[k]))

console.log(`${version.product}   ${process.platform} ${process.arch}`)
console.log(`model: ${info.modelName} ${info.modelVersion}`)
for (const [k, v] of answers) console.log(`${k.padEnd(28)} ${v}`)
console.log('\nfeature status (SystemInfo.getInfo):')
for (const [k, v] of Object.entries(status)) console.log(`  ${k.padEnd(34)} ${v}`)
console.log(`\ndefault WebGL2 context attributes: ${JSON.stringify(webgl?.defaultAttributes)}`)
console.log(`timer queries: ${webgl?.extensions?.includes('EXT_disjoint_timer_query_webgl2') ? 'EXT_disjoint_timer_query_webgl2 present' : 'absent'}   parallel compile: ${webgl?.extensions?.includes('KHR_parallel_shader_compile') ? 'KHR_parallel_shader_compile present' : 'absent'}`)
console.log('\nlimits: the processor is slowed by Emulation.setCPUThrottlingRate, which slows the renderer main thread only;')
console.log('        the GPU process and the GPU run at full speed, and this GPU is not a phone\'s. GPU numbers are')
console.log('        to be read as counts (pixels, texels, calls) and as ratios between two builds, never as a phone\'s milliseconds.')

if (out) {
  mkdirSync(out, { recursive: true })
  writeFileSync(path.join(out, 'system-info.json'), JSON.stringify({ version, info, webgl }, null, 2))
  writeFileSync(path.join(out, 'chrome-gpu.txt'), gpuText)
  console.log(`\nkept: ${path.join(out, 'system-info.json')}, ${path.join(out, 'chrome-gpu.txt')}`)
}
if (bad.length || off.length) {
  console.error(`\nNOT A HARDWARE GPU: ${[...bad.map(([k, v]) => `${k} says "${v}"`), ...off.map((k) => `${k}: ${status[k]}`)].join('; ')}`)
  process.exit(1)
}
console.log('\nhardware GPU: all three answers agree.')
