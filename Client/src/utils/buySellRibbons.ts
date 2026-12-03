import type { GraphicCandle } from '../types'

export type RibbonPoint = {
  time: number
  highUpperEMA: number
  highUpperWMA: number
  highLowerEMA: number
  highLowerWMA: number
  lowUpperEMA: number
  lowUpperWMA: number
  lowLowerEMA: number
  lowLowerWMA: number
  baseline: number
}

function sma(values: number[], length: number): number[] {
  const result = new Array(values.length).fill(NaN)
  if (values.length < length) return result
  let sum = 0
  for (let i = 0; i < length; i++) sum += values[i]
  result[length - 1] = sum / length
  for (let i = length; i < values.length; i++) {
    sum += values[i] - values[i - length]
    result[i] = sum / length
  }
  return result
}

function ema(values: number[], length: number): number[] {
  const result = new Array(values.length).fill(NaN)
  if (values.length < length) return result
  const k = 2 / (length + 1)
  let prev = values.slice(0, length).reduce((a, b) => a + b, 0) / length
  result[length - 1] = prev
  for (let i = length; i < values.length; i++) {
    prev = values[i] * k + prev * (1 - k)
    result[i] = prev
  }
  return result
}

function wma(values: number[], length: number): number[] {
  const result = new Array(values.length).fill(NaN)
  if (values.length < length) return result
  const denom = (length * (length + 1)) / 2
  for (let i = length - 1; i < values.length; i++) {
    let sum = 0
    for (let j = 0; j < length; j++) {
      sum += values[i - j] * (length - j)
    }
    result[i] = sum / denom
  }
  return result
}

function stdev(values: number[], length: number): number[] {
  const result = new Array(values.length).fill(NaN)
  if (values.length < length) return result

  for (let i = length - 1; i < values.length; i++) {
    let sum = 0
    let sumSq = 0
    for (let j = 0; j < length; j++) {
      const v = values[i - j]
      sum += v
      sumSq += v * v
    }
    const mean = sum / length
    const variance = sumSq / length - mean * mean
    result[i] = Math.sqrt(Math.max(0, variance))
  }
  return result
}

export function calculateBuySellRibbons(
  candles: GraphicCandle[],
  length = 20,
  mult = 2.0
): RibbonPoint[] {
  if (candles.length < length + 5) return []

  const highs = candles.map(c => c.high)
  const lows = candles.map(c => c.low)
  const closes = candles.map(c => c.close)

  const emaHigh = ema(highs, length)
  const wmaHigh = wma(highs, length)
  const devHigh = stdev(highs, length).map(v => (Number.isFinite(v) ? v * mult : NaN))

  const emaLow = ema(lows, length)
  const wmaLow = wma(lows, length)
  const devLow = stdev(lows, length).map(v => (Number.isFinite(v) ? v * mult : NaN))

  const baseline = sma(closes, length)

  const result: RibbonPoint[] = []

  for (let i = length; i < candles.length; i++) {
    if (
      !Number.isFinite(emaHigh[i]) ||
      !Number.isFinite(wmaHigh[i]) ||
      !Number.isFinite(devHigh[i]) ||
      !Number.isFinite(emaLow[i]) ||
      !Number.isFinite(wmaLow[i]) ||
      !Number.isFinite(devLow[i])
    ) continue

    result.push({
      time: candles[i].timestamp,
      highUpperEMA: emaHigh[i] + devHigh[i],
      highUpperWMA: wmaHigh[i] + devHigh[i],
      highLowerEMA: emaHigh[i] - devHigh[i],
      highLowerWMA: wmaHigh[i] - devHigh[i],
      lowUpperEMA: emaLow[i] + devLow[i],
      lowUpperWMA: wmaLow[i] + devLow[i],
      lowLowerEMA: emaLow[i] - devLow[i],
      lowLowerWMA: wmaLow[i] - devLow[i],
      baseline: baseline[i]
    })
  }

  return result
}