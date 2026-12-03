import type { Candle, GraphicCandle, GraphicTick } from '../types'

export function normalizeTimestamp(timestamp: number): number {
  if (!Number.isFinite(timestamp) || timestamp <= 0) {
    throw new Error('Invalid timestamp')
  }

  if (timestamp > 100000000000) {
    return Math.floor(timestamp / 1000)
  }

  return Math.floor(timestamp)
}

// Namiesto konštanty
export function getCandleTimestamp(timestamp: number, intervalSeconds: number): number {
  const seconds = normalizeTimestamp(timestamp)
  return Math.floor(seconds / intervalSeconds) * intervalSeconds
}

export function isValidCandle(candle: GraphicCandle): boolean {
  return (
    typeof candle.symbol === 'string' &&
    Number.isFinite(candle.timestamp) &&
    candle.timestamp > 0 &&
    Number.isFinite(candle.open) &&
    Number.isFinite(candle.high) &&
    Number.isFinite(candle.low) &&
    Number.isFinite(candle.close) &&
    candle.high >= candle.low &&
    candle.high >= candle.open &&
    candle.high >= candle.close &&
    candle.low <= candle.open &&
    candle.low <= candle.close
  )
}

export function isValidTick(tick: GraphicTick): boolean {
  return (
    typeof tick.symbol === 'string' &&
    typeof tick.timestamp === 'number' &&
    Number.isFinite(tick.timestamp) &&
    tick.timestamp > 0 &&
    typeof tick.price === 'number' &&
    Number.isFinite(tick.price) &&
    tick.price > 0
  )
}

export function formatCandle(candle: GraphicCandle) {
  return {
    time: normalizeTimestamp(candle.timestamp) as any,
    open: candle.open,
    high: candle.high,
    low: candle.low,
    close: candle.close
  }
}

export function mapHttpCandle(candle: Candle, symbol: string, intervalSeconds: number): GraphicCandle {
  return {
    symbol,
    timestamp: getCandleTimestamp(candle.timestamp, intervalSeconds),
    open: candle.open,
    high: candle.high,
    low: candle.low,
    close: candle.close
  }
}

export function updateCandleFromTick(
  previous: GraphicCandle | undefined,
  tick: GraphicTick,
  intervalSeconds: number
): GraphicCandle {
  const timestamp = getCandleTimestamp(tick.timestamp, intervalSeconds)
  const price = tick.price
  
  // Nová sviečka
  if (!previous || timestamp > previous.timestamp) {
      const open = previous ? previous.close : price
      return {
        symbol: tick.symbol,
        timestamp,
        open,
        high: price,
        low: price,
        close: price
      }
  }
  // Aktualizácia existujúcej
  return {
    symbol: previous.symbol,
    timestamp: previous.timestamp,
    open: previous.open,
    high: Math.max(previous.high, price),
    low: Math.min(previous.low, price),
    close: price
  }
}