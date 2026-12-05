import type { GraphicCandle } from '../types'
import { highest, isValidLength, linreg, lowest, sma, stdev, trueRange } from './math'

export type SqueezePoint = {
  time: number
  momentum: number
  squeeze: boolean
  color: string
}

export function calculateSqueezeMomentum(
  candles: GraphicCandle[],
  bbLength = 20,
  bbMult = 2.0,
  kcLength = 20,
  kcMult = 1.5
): SqueezePoint[] {
  if (!isValidLength(bbLength) || !isValidLength(kcLength) || kcLength < 2) return []
  if (candles.length < Math.max(bbLength, kcLength) + 5) return []

  const closes = candles.map(c => c.close)
  const highs = candles.map(c => c.high)
  const lows = candles.map(c => c.low)

  const bbBasis = sma(closes, bbLength)
  const bbDev = stdev(closes, bbLength).map(v => v * bbMult)

  const kcBasis = sma(closes, kcLength)
  const kcRange = sma(trueRange(candles), kcLength)

  const highestHigh = highest(highs, kcLength)
  const lowestLow = lowest(lows, kcLength)

  const val = closes.map((c, i) => c - ((highestHigh[i] + lowestLow[i]) / 2 + kcBasis[i]) / 2)
  const momentum = linreg(val, kcLength)

  const result: SqueezePoint[] = []

  for (let i = 1; i < candles.length; i++) {
    const mom = momentum[i]
    if (!Number.isFinite(mom) || !Number.isFinite(bbDev[i]) || !Number.isFinite(kcRange[i])) continue

    const squeeze =
      bbBasis[i] - bbDev[i] > kcBasis[i] - kcRange[i] * kcMult &&
      bbBasis[i] + bbDev[i] < kcBasis[i] + kcRange[i] * kcMult

    const prevMom = Number.isFinite(momentum[i - 1]) ? momentum[i - 1] : 0

    let color: string
    if (mom > 0) {
      color = mom > prevMom ? '#26a69a' : '#4db6ac'
    } else {
      color = mom < prevMom ? '#ef5350' : '#e57373'
    }

    result.push({ time: candles[i].timestamp, momentum: mom, squeeze, color })
  }

  return result
}
