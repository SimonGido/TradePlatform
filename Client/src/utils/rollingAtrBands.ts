import type { GraphicCandle } from '../types'
import { atr, ema, isValidLength, rma } from './math'

export type RollingAtrPoint = {
  time: number
  upper: number
  lower: number
  strength: number
  color: string
  label?: 'B' | 'R'
  labelPosition?: 'above' | 'below'
}

const BAND_SMOOTHING = 3
const MIN_LABEL_DISTANCE = 2

function rsi(closes: number[], length: number): number[] {
  const result = new Array(closes.length).fill(NaN)
  if (closes.length <= length) return result

  let gain = 0
  let loss = 0
  for (let i = 1; i <= length; i++) {
    const diff = closes[i] - closes[i - 1]
    if (diff >= 0) gain += diff
    else loss -= diff
  }
  gain /= length
  loss /= length
  result[length] = loss === 0 ? 100 : 100 - 100 / (1 + gain / loss)

  for (let i = length + 1; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1]
    gain = (gain * (length - 1) + (diff > 0 ? diff : 0)) / length
    loss = (loss * (length - 1) + (diff < 0 ? -diff : 0)) / length
    result[i] = loss === 0 ? 100 : 100 - 100 / (1 + gain / loss)
  }
  return result
}

function linInterpolate(x0: number, x1: number, y0: number, y1: number, x: number): number {
  if (x1 === x0) return (y0 + y1) / 2
  return y0 + (x - x0) * (y1 - y0) / (x1 - x0)
}

// Supertrend direction: 1 = uptrend, -1 = downtrend.
function supertrendDirection(candles: GraphicCandle[], factor: number, period: number): number[] {
  const atrValues = atr(candles, period)
  // Like Pine, start in a downtrend until the bands decide otherwise.
  const direction: number[] = new Array(candles.length).fill(-1)

  let prevUpper = NaN
  let prevLower = NaN

  for (let i = 0; i < candles.length; i++) {
    const atrVal = atrValues[i]
    if (!Number.isFinite(atrVal)) continue

    const hl2 = (candles[i].high + candles[i].low) / 2
    let upper = hl2 + factor * atrVal
    let lower = hl2 - factor * atrVal

    // Bands only tighten while price stays inside them (same as Pine `ta.supertrend`).
    if (Number.isFinite(prevUpper)) {
      const prevClose = candles[i - 1].close
      if (!(upper < prevUpper || prevClose > prevUpper)) upper = prevUpper
      if (!(lower > prevLower || prevClose < prevLower)) lower = prevLower
    }

    if (!Number.isFinite(prevUpper)) direction[i] = -1 // first bar with ATR: Pine does not evaluate yet
    else if (candles[i].close > upper) direction[i] = 1
    else if (candles[i].close < lower) direction[i] = -1
    else direction[i] = direction[i - 1]

    prevUpper = upper
    prevLower = lower
  }

  return direction
}

export function calculateRollingAtrBands(
  candles: GraphicCandle[],
  atrLen = 10,
  atrMultiplier = 1.618
): RollingAtrPoint[] {
  if (!isValidLength(atrLen) || candles.length < atrLen + 40) return []

  const closes = candles.map(c => c.close)
  const atrValues = atr(candles, atrLen)
  const rsiValues = rsi(closes, atrLen)
  const ema1 = ema(closes, 9)
  const ema2 = ema(closes, 21)
  const direction = supertrendDirection(candles, 3.0, atrLen)

  const upper = rma(closes.map((c, i) => c + atrValues[i] * atrMultiplier), BAND_SMOOTHING)
  const lower = rma(closes.map((c, i) => c - atrValues[i] * atrMultiplier), BAND_SMOOTHING)

  const result: RollingAtrPoint[] = []
  let lastLowLabel = -Infinity
  let lastHighLabel = -Infinity

  for (let i = 1; i < candles.length; i++) {
    if (
      !Number.isFinite(upper[i]) || !Number.isFinite(lower[i]) ||
      !Number.isFinite(upper[i - 1]) || !Number.isFinite(lower[i - 1]) ||
      !Number.isFinite(rsiValues[i]) || !Number.isFinite(ema2[i])
    ) continue

    const curRSI = linInterpolate(15, 85, -100, 100, rsiValues[i])
    const curSupertrend = direction[i] * 100

    const atrRange = atrValues[i] * 2
    const emaNorm = linInterpolate(-atrRange, atrRange, -100, 100, ema1[i] - ema2[i])

    const strength = curRSI * 0.5 + curSupertrend * 0.2 + emaNorm * 0.3

    let color = '#787b86'
    if (strength > 15) color = '#089981'
    else if (strength < -15) color = '#f23646'

    const point: RollingAtrPoint = { time: candles[i].timestamp, upper: upper[i], lower: lower[i], strength, color }

    const close = closes[i]
    const prevClose = closes[i - 1]

    if (i - lastHighLabel > MIN_LABEL_DISTANCE) {
      if (prevClose <= upper[i - 1] && close > upper[i]) {
        point.label = 'B' // break above upper
      } else if (prevClose > upper[i - 1] && close <= upper[i]) {
        point.label = 'R' // retest upper
      }
      if (point.label) {
        point.labelPosition = 'above'
        lastHighLabel = i
      }
    }

    if (i - lastLowLabel > MIN_LABEL_DISTANCE) {
      let lowLabel: 'B' | 'R' | undefined
      if (prevClose >= lower[i - 1] && close < lower[i]) {
        lowLabel = 'B' // break below lower
      } else if (prevClose < lower[i - 1] && close >= lower[i]) {
        lowLabel = 'R' // retest lower
      }
      if (lowLabel) {
        point.label = lowLabel
        point.labelPosition = 'below'
        lastLowLabel = i
      }
    }

    result.push(point)
  }

  return result
}
