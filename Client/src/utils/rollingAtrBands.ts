import type { GraphicCandle } from '../types'

export type RollingAtrPoint = {
  time: number
  upper: number
  lower: number
  strength: number
  color: string
  label?: 'B' | 'R'
  labelPosition?: 'above' | 'below'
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

function atr(candles: GraphicCandle[], length: number): number[] {
  const trs: number[] = [candles[0].high - candles[0].low]
  for (let i = 1; i < candles.length; i++) {
    const prevClose = candles[i - 1].close
    trs.push(
      Math.max(
        candles[i].high - candles[i].low,
        Math.abs(candles[i].high - prevClose),
        Math.abs(candles[i].low - prevClose)
      )
    )
  }
  return rma(trs, length)
}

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
  return y0 + (x - x0) * (y1 - y0) / (x1 - x0)
}

// Supertrend (factor = 3, period = atrLen)
function supertrend(candles: GraphicCandle[], factor: number, period: number): { value: number[]; direction: number[] } {
  const atrValues = atr(candles, period)
  const value: number[] = new Array(candles.length).fill(NaN)
  const direction: number[] = new Array(candles.length).fill(1)

  let upper = 0
  let lower = 0
  let prevUpper = 0
  let prevLower = 0

  for (let i = period; i < candles.length; i++) {
    const hl2 = (candles[i].high + candles[i].low) / 2
    const atrVal = atrValues[i]
    if (!Number.isFinite(atrVal)) continue

    upper = hl2 + factor * atrVal
    lower = hl2 - factor * atrVal

    if (i > period) {
      upper = candles[i - 1].close > prevUpper ? Math.max(upper, prevUpper) : upper
      lower = candles[i - 1].close < prevLower ? Math.min(lower, prevLower) : lower
    }

    if (candles[i].close > upper) direction[i] = 1
    else if (candles[i].close < lower) direction[i] = -1
    else direction[i] = direction[i - 1] ?? 1

    value[i] = direction[i] === 1 ? lower : upper

    prevUpper = upper
    prevLower = lower
  }

  return { value, direction }
}

export function calculateRollingAtrBands(
  candles: GraphicCandle[],
  atrLen = 10,
  atrMultiplier = 1.618,
  smoothing = 10
): RollingAtrPoint[] {
  if (candles.length < atrLen + smoothing + 30) return []

  const closes = candles.map(c => c.close)
  const atrValues = atr(candles, atrLen)
  const rsiValues = rsi(closes, atrLen)
  const ema1 = ema(closes, 9)
  const ema2 = ema(closes, 21)
  const st = supertrend(candles, 3.0, atrLen)

  const upperRaw: number[] = []
  const lowerRaw: number[] = []

  for (let i = 0; i < candles.length; i++) {
    const a = atrValues[i]
    if (!Number.isFinite(a)) {
      upperRaw.push(NaN)
      lowerRaw.push(NaN)
      continue
    }
    upperRaw.push(closes[i] + a * atrMultiplier)
    lowerRaw.push(closes[i] - a * atrMultiplier)
  }

  const upper = rma(upperRaw.map(v => Number.isFinite(v) ? v : 0), 3)
  const lower = rma(lowerRaw.map(v => Number.isFinite(v) ? v : 0), 3)

  const result: RollingAtrPoint[] = []
  let lastLowLabel = 0
  let lastHighLabel = 0
  const minLabelDistance = 2
  for (let i = Math.max(atrLen, 21, smoothing + 5); i < candles.length; i++) {
    if (!Number.isFinite(upper[i]) || !Number.isFinite(lower[i])) continue

    // RSI
    const curRSI = linInterpolate(15, 85, -100, 100, rsiValues[i] ?? 50)

    // Supertrend
    const supDir = st.direction[i] ?? 1
    const curSupertrend = linInterpolate(-1, 1, -100, 100, -supDir)

    // EMA diff
    const emaDiff = (ema1[i] ?? 0) - (ema2[i] ?? 0)
    const atrRange = (atrValues[i] ?? 0) * 2
    const emaNorm = linInterpolate(-atrRange, atrRange, -100, 100, emaDiff)

    // Total strength (ako v Pine)
    const totalStrengthRaw =
      curRSI * 0.5 +
      curSupertrend * 0.2 +
      emaNorm * 0.3

    const strength = totalStrengthRaw

    let color = '#787b86'
    if (strength > 15) color = '#089981'
    else if (strength < -15) color = '#f23646'

    function normalizeTime(ts: number): number {
        return ts > 10000000000 ? Math.floor(ts / 1000) : ts
    }

    result.push({
      time: normalizeTime(candles[i].timestamp),
      upper: upper[i],
      lower: lower[i],
      strength,
      color
    })

    // v cykle, po výpočte strength:
    const close = closes[i]
    const prevClose = closes[i - 1]

    // Break above upper
    if (prevClose <= upper[i - 1] && close > upper[i] && (i - lastHighLabel) > minLabelDistance) {
      result[result.length - 1].label = 'B'
      result[result.length - 1].labelPosition = 'above'
      lastHighLabel = i
    }
    // Retest upper
    else if (prevClose > upper[i - 1] && close <= upper[i] && (i - lastHighLabel) > minLabelDistance) {
      result[result.length - 1].label = 'R'
      result[result.length - 1].labelPosition = 'above'
      lastHighLabel = i
    }

    // Break below lower
    if (prevClose >= lower[i - 1] && close < lower[i] && (i - lastLowLabel) > minLabelDistance) {
      result[result.length - 1].label = 'B'
      result[result.length - 1].labelPosition = 'below'
      lastLowLabel = i
    }
    // Retest lower
    else if (prevClose < lower[i - 1] && close >= lower[i] && (i - lastLowLabel) > minLabelDistance) {
      result[result.length - 1].label = 'R'
      result[result.length - 1].labelPosition = 'below'
      lastLowLabel = i
    }
  }
  
  return result
}