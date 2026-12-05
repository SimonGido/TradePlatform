import type { LineData, UTCTimestamp } from 'lightweight-charts'

// Maps indicator points to line-series data for one of their numeric fields.
export function toLineData<T extends { time: number }>(
  points: T[],
  key: { [K in keyof T]: T[K] extends number ? K : never }[keyof T]
): LineData<UTCTimestamp>[] {
  return points.map(p => ({ time: p.time as UTCTimestamp, value: p[key] as number }))
}
