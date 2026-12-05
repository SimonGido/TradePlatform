import type { GraphicCandle } from '../types'
import { atr, isValidLength } from './math'

export type AtrBandPoint = {
  time: number
  upper: number
  lower: number
  atr: number
}

export type SourceType = 'close' | 'high' | 'low' | 'hl2' | 'hlc3' | 'ohlc4'

export const SOURCE_TYPES: SourceType[] = ['close', 'high', 'low', 'hl2', 'hlc3', 'ohlc4']

function getSource(candle: GraphicCandle, source: SourceType): number {
  switch (source) {
    case 'high': return candle.high
    case 'low': return candle.low
    case 'hl2': return (candle.high + candle.low) / 2
    case 'hlc3': return (candle.high + candle.low + candle.close) / 3
    case 'ohlc4': return (candle.open + candle.high + candle.low + candle.close) / 4
    default: return candle.close
  }
}

export function calculateAtrBands(
  candles: GraphicCandle[],
  period = 14,
  sourceUpper: SourceType = 'close',
  sourceLower: SourceType = 'close',
  multUpper = 2.0,
  multLower = 2.0
): AtrBandPoint[] {
  if (!isValidLength(period) || candles.length < period + 5) return []

  const atrValues = atr(candles, period)
  const result: AtrBandPoint[] = []

  for (let i = period - 1; i < candles.length; i++) {
    if (!Number.isFinite(atrValues[i])) continue

    result.push({
      time: candles[i].timestamp,
      upper: getSource(candles[i], sourceUpper) + atrValues[i] * multUpper,
      lower: getSource(candles[i], sourceLower) - atrValues[i] * multLower,
      atr: atrValues[i]
    })
  }

  return result
}
