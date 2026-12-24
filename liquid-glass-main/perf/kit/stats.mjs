// The numbers of several runs of one thing, read the way a noisy measurement has to be:
// by its median and by how far its runs spread around it (MAD, the median of the distances
// from the median), never by its mean.

export const sorted = (xs) => [...xs].sort((a, b) => a - b)
export const quantile = (xs, q) => {
  const s = sorted(xs)
  if (!s.length) return NaN
  const i = (s.length - 1) * q
  const lo = Math.floor(i)
  return s[lo] + (s[Math.min(lo + 1, s.length - 1)] - s[lo]) * (i - lo)
}
export const median = (xs) => quantile(xs, 0.5)
export const mad = (xs) => {
  const m = median(xs)
  return median(xs.map((x) => Math.abs(x - m)))
}

/**
 * The bar a difference has to clear to be called a gain, written down before any change was
 * tried: more than three MADs of the same build measured against itself, and more than 5% of
 * the measure. (Counts that cannot be noisy, such as pictures of the page, have a MAD of 0:
 * for those any difference of one or more clears it.)
 */
export const THRESHOLD = { mads: 3, share: 0.05, pairs: 0.8 }
export const barOf = (base) => Math.max(THRESHOLD.mads * mad(base), THRESHOLD.share * Math.abs(median(base)))

/** A run's measures, the ones worth a line: `[key, unit, lower is better]`. */
export const round = (x, d = 2) => (Number.isFinite(x) ? Number(x.toFixed(d)) : x)

/** `runs`: [{ key: number }] → { key: { n, median, mad, min, max } } */
export function summarise(runs) {
  const keys = new Set(runs.flatMap((r) => Object.keys(r)))
  const out = {}
  for (const k of keys) {
    const xs = runs.map((r) => r[k]).filter((x) => typeof x === 'number' && Number.isFinite(x))
    if (!xs.length) continue
    out[k] = { n: xs.length, median: round(median(xs), 3), mad: round(mad(xs), 3), min: round(Math.min(...xs), 3), max: round(Math.max(...xs), 3) }
  }
  return out
}

/**
 * Two builds run in turns (a, b, a, b …): for each measure the two medians, the bar, and how
 * many of the pairs moved the same way. `verdict`: 'gain' or 'loss' only when the difference
 * clears the bar and at least 80% of the pairs agree on its direction; otherwise 'same'.
 */
export function compare(a, b) {
  const keys = new Set([...a, ...b].flatMap((r) => Object.keys(r)))
  const out = {}
  for (const k of keys) {
    const pairs = []
    for (let i = 0; i < Math.min(a.length, b.length); i++) if (Number.isFinite(a[i][k]) && Number.isFinite(b[i][k])) pairs.push([a[i][k], b[i][k]])
    if (!pairs.length) continue
    const xs = pairs.map((p) => p[0])
    const ys = pairs.map((p) => p[1])
    const delta = median(ys) - median(xs)
    const bar = barOf(xs)
    const down = pairs.filter(([x, y]) => y < x).length
    const up = pairs.filter(([x, y]) => y > x).length
    const agree = Math.max(down, up) / pairs.length
    const clears = Math.abs(delta) > bar && agree >= THRESHOLD.pairs
    out[k] = { a: round(median(xs), 3), aMad: round(mad(xs), 3), b: round(median(ys), 3), bMad: round(mad(ys), 3), delta: round(delta, 3), bar: round(bar, 3), down, up, n: pairs.length, verdict: clears ? (delta < 0 ? 'gain' : 'loss') : 'same' }
  }
  return out
}
