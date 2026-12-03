import type { GraphicCandle } from '../types'

export type SqueezePoint = {
  time: number
  momentum: number
  squeeze: boolean
  color: string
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
    result[i] = Math.sqrt(Math.max(0, sumSq / length - mean * mean))
  }
  return result
}

function linreg(values: number[], length: number): number[] {
  const result = new Array(values.length).fill(NaN)
  if (values.length < length) return result

  for (let i = length - 1; i < values.length; i++) {
    let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0
    for (let j = 0; j < length; j++) {
      const x = j
      const y = values[i - length + 1 + j]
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
  return sma(trs, length)
}

export function calculateSqueezeMomentum(
  candles: GraphicCandle[],
  bbLength = 20,
  bbMult = 2.0,
  kcLength = 20,
  kcMult = 1.5
): SqueezePoint[] {
  if (candles.length < bbLength + 5) return []

  const closes = candles.map(c => c.close)
  const highs = candles.map(c => c.high)
  const lows = candles.map(c => c.low)

  const bbBasis = sma(closes, bbLength)
  const bbDev = stdev(closes, bbLength).map(v => v * bbMult)
  const bbUpper = bbBasis.map((b, i) => b + (bbDev[i] || 0))
  const bbLower = bbBasis.map((b, i) => b - (bbDev[i] || 0))

  const kcBasis = sma(closes, kcLength)
  const atrValues = atr(candles, kcLength)
  const kcUpper = kcBasis.map((b, i) => b + (atrValues[i] || 0) * kcMult)
  const kcLower = kcBasis.map((b, i) => b - (atrValues[i] || 0) * kcMult)

  const highest = highs.map((_, i) => {
    if (i < kcLength - 1) return NaN
    return Math.max(...highs.slice(i - kcLength + 1, i + 1))
  })
  const lowest = lows.map((_, i) => {
    if (i < kcLength - 1) return NaN
    return Math.min(...lows.slice(i - kcLength + 1, i + 1))
  })

  const mid = highest.map((h, i) => (h + lowest[i]) / 2)
  const val = closes.map((c, i) => c - (mid[i] + kcBasis[i]) / 2)
  const momentum = linreg(val, kcLength)

  const result: SqueezePoint[] = []

  for (let i = bbLength; i < candles.length; i++) {
    if (!Number.isFinite(momentum[i])) continue

    const squeeze = bbLower[i] > kcLower[i] && bbUpper[i] < kcUpper[i]
    const prevMom = momentum[i - 1] || 0
    const mom = momentum[i]

    let color = '#787b86'
    if (mom > 0) {
      color = mom > prevMom ? '#26a69a' : '#4db6ac'
    } else {
      color = mom < prevMom ? '#ef5350' : '#e57373'
    }

    result.push({
      time: candles[i].timestamp,
      momentum: mom,
      squeeze,
      color
    })
  }

  return result
}