import type { GraphicCandle } from '../types'

export type AtrBandPoint = {
  time: number
  upper: number
  lower: number
  atr: number
}

function rma(values: number[], length: number): number[] {
  const result = new Array(values.length).fill(NaN)
  if (values.length < length) return result
  let sum = 0
  for (let i = 0; i < length; i++) sum += values[i]
  let prev = sum / length
  result[length - 1] = prev
  const alpha = 1 / length
  for (let i = length; i < values.length; i++) {
    prev = alpha * values[i] + (1 - alpha) * prev
    result[i] = prev
  }
  return result
}

function atr(candles: GraphicCandle[], length: number): number[] {
  const trs: number[] = [candles[0].high - candles[0].low]
  for (let i = 1; i < candles.length; i++) {
    const prevClose = candles[i - 1].close
    trs.push(Math.max(
      candles[i].high - candles[i].low,
      Math.abs(candles[i].high - prevClose),
      Math.abs(candles[i].low - prevClose)
    ))
  }
  return rma(trs, length)
}

export type SourceType = 'close' | 'high' | 'low' | 'hl2' | 'hlc3' | 'ohlc4'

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
  if (candles.length < period + 5) return []

  const atrValues = atr(candles, period)
  const result: AtrBandPoint[] = []

  for (let i = period; i < candles.length; i++) {
    if (!Number.isFinite(atrValues[i])) continue

    const upperBase = getSource(candles[i], sourceUpper)
    const lowerBase = getSource(candles[i], sourceLower)

    result.push({
      time: candles[i].timestamp,
      upper: upperBase + atrValues[i] * multUpper,
      lower: lowerBase - atrValues[i] * multLower,
      atr: atrValues[i]
    })
  }

  return result
}