import type { GraphicCandle } from '../types'

// Shared moving-average / statistics helpers used by the indicators.
// All of them return an array of the same length as the input, padded with NaN
// until enough values are available. Leading NaNs in the input are skipped, so
// the result of one helper can be fed into another.

function firstFinite(values: number[]): number {
  const i = values.findIndex(Number.isFinite)
  return i === -1 ? values.length : i
}

function emptyResult(length: number): number[] {
  return new Array(length).fill(NaN)
}

export function sma(values: number[], length: number): number[] {
  const result = emptyResult(values.length)
  const start = firstFinite(values)
  if (length < 1 || values.length - start < length) return result

  let sum = 0
  for (let i = start; i < start + length; i++) sum += values[i]
  result[start + length - 1] = sum / length
  for (let i = start + length; i < values.length; i++) {
    sum += values[i] - values[i - length]
    result[i] = sum / length
  }
  return result
}

// Exponential smoothing seeded with the SMA of the first `length` values.
function smoothed(values: number[], length: number, alpha: number): number[] {
  const result = emptyResult(values.length)
  const start = firstFinite(values)
  if (length < 1 || values.length - start < length) return result

  let prev = 0
  for (let i = start; i < start + length; i++) prev += values[i]
  prev /= length
  result[start + length - 1] = prev
  for (let i = start + length; i < values.length; i++) {
    prev = alpha * values[i] + (1 - alpha) * prev
    result[i] = prev
  }
  return result
}

export function ema(values: number[], length: number): number[] {
  return smoothed(values, length, 2 / (length + 1))
}

// Wilder's moving average (Pine `ta.rma`).
export function rma(values: number[], length: number): number[] {
  return smoothed(values, length, 1 / length)
}

export function wma(values: number[], length: number): number[] {
  const result = emptyResult(values.length)
  const start = firstFinite(values)
  if (length < 1 || values.length - start < length) return result

  const denom = (length * (length + 1)) / 2
  for (let i = start + length - 1; i < values.length; i++) {
    let sum = 0
    for (let j = 0; j < length; j++) sum += values[i - j] * (length - j)
    result[i] = sum / denom
  }
  return result
}

// Population standard deviation (Pine `ta.stdev`).
export function stdev(values: number[], length: number): number[] {
  const result = emptyResult(values.length)
  const start = firstFinite(values)
  if (length < 1 || values.length - start < length) return result

  // Two passes (mean, then squared deviations) like Pine; the one-pass E[x²] - E[x]²
  // loses precision for prices far from zero.
  for (let i = start + length - 1; i < values.length; i++) {
    let sum = 0
    for (let j = 0; j < length; j++) sum += values[i - j]
    const mean = sum / length
    let sumSqDev = 0
    for (let j = 0; j < length; j++) {
      const d = values[i - j] - mean
      sumSqDev += d * d
    }
    result[i] = Math.sqrt(sumSqDev / length)
  }
  return result
}

// Value of the least-squares line at the last bar of each window (Pine `ta.linreg(src, len, 0)`).
export function linreg(values: number[], length: number): number[] {
  const result = emptyResult(values.length)
  const start = firstFinite(values)
  if (length < 2 || values.length - start < length) return result

  for (let i = start + length - 1; i < values.length; i++) {
    let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0
    for (let x = 0; x < length; x++) {
      const y = values[i - length + 1 + x]
      sumX += x
      sumY += y
      sumXY += x * y
      sumX2 += x * x
    }
    const slope = (length * sumXY - sumX * sumY) / (length * sumX2 - sumX * sumX)
    const intercept = (sumY - slope * sumX) / length
    result[i] = intercept + slope * (length - 1)
  }
  return result
}

function rollingExtreme(values: number[], length: number, pick: (a: number, b: number) => number): number[] {
  const result = emptyResult(values.length)
  for (let i = length - 1; i < values.length; i++) {
    let v = values[i]
    for (let j = i - length + 1; j < i; j++) v = pick(v, values[j])
    result[i] = v
  }
  return result
}

export function highest(values: number[], length: number): number[] {
  return rollingExtreme(values, length, Math.max)
}

export function lowest(values: number[], length: number): number[] {
  return rollingExtreme(values, length, Math.min)
}

export function trueRange(candles: GraphicCandle[]): number[] {
  return candles.map((c, i) => {
    if (i === 0) return c.high - c.low
    const prevClose = candles[i - 1].close
    return Math.max(c.high - c.low, Math.abs(c.high - prevClose), Math.abs(c.low - prevClose))
  })
}

// Average True Range using Wilder's smoothing (Pine `ta.atr`).
export function atr(candles: GraphicCandle[], length: number): number[] {
  return rma(trueRange(candles), length)
}

export function isValidLength(length: number): boolean {
  return Number.isInteger(length) && length >= 1
}
