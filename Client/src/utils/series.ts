import type { ISeriesApi, LineData, SeriesType, UTCTimestamp } from 'lightweight-charts'

// Maps indicator points to line-series data for one of their numeric fields.
export function toLineData<T extends { time: number }>(
  points: T[],
  key: { [K in keyof T]: T[K] extends number ? K : never }[keyof T]
): LineData<UTCTimestamp>[] {
  return points.map(p => ({ time: p.time as UTCTimestamp, value: p[key] as number }))
}

type Point = { time: UTCTimestamp }

// Data last pushed to each series, used to detect cheap incremental updates.
const lastData = new WeakMap<object, readonly Point[]>()

function samePoint(a: Point, b: Point): boolean {
  const ka = Object.keys(a) as (keyof Point)[]
  if (ka.length !== Object.keys(b).length) return false
  return ka.every(k => a[k] === b[k])
}

// True when `next` equals `prev` except for its last point and/or one appended point.
// Indicators are causal, so this is the common case for a live tick.
function isIncremental(prev: readonly Point[], next: readonly Point[]): boolean {
  if (prev.length < 2) return false
  if (next.length !== prev.length && next.length !== prev.length + 1) return false
  if (!samePoint(prev[0], next[0])) return false
  const k = prev.length - 2
  return samePoint(prev[k], next[k])
}

// Pushes `data` to `series`, using series.update() for the changed tail when possible
// instead of a full (expensive) setData().
export function applySeriesData<T extends SeriesType, P extends Point>(
  series: ISeriesApi<T>,
  data: P[]
): void {
  const prev = lastData.get(series)
  const apply = series as unknown as { update(p: P): void; setData(d: P[]): void }

  if (prev && isIncremental(prev, data)) {
    for (let i = prev.length - 1; i < data.length; i++) {
      if (i >= prev.length || !samePoint(prev[i], data[i])) apply.update(data[i])
    }
  } else if (!(prev && prev.length === 0 && data.length === 0)) {
    apply.setData(data)
  }

  lastData.set(series, data)
}
