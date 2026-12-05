import type { GraphicCandle } from '../types'
import { ema, isValidLength, sma, stdev, wma } from './math'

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

export function calculateBuySellRibbons(
  candles: GraphicCandle[],
  length = 20,
  mult = 2.0
): RibbonPoint[] {
  if (!isValidLength(length) || candles.length < length + 5) return []

  const highs = candles.map(c => c.high)
  const lows = candles.map(c => c.low)
  const closes = candles.map(c => c.close)

  const emaHigh = ema(highs, length)
  const wmaHigh = wma(highs, length)
  const devHigh = stdev(highs, length).map(v => v * mult)

  const emaLow = ema(lows, length)
  const wmaLow = wma(lows, length)
  const devLow = stdev(lows, length).map(v => v * mult)

  const baseline = sma(closes, length)

  const result: RibbonPoint[] = []

  for (let i = length - 1; i < candles.length; i++) {
    if (
      !Number.isFinite(emaHigh[i]) ||
      !Number.isFinite(wmaHigh[i]) ||
      !Number.isFinite(devHigh[i]) ||
      !Number.isFinite(emaLow[i]) ||
      !Number.isFinite(wmaLow[i]) ||
      !Number.isFinite(devLow[i]) ||
      !Number.isFinite(baseline[i])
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
