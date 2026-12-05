import type { CandlestickData, UTCTimestamp } from 'lightweight-charts'
import type { Candle, GraphicCandle, GraphicTick } from '../types'

const INTERVAL_SECONDS: Record<string, number> = {
  '5s': 5,
  '15s': 15,
  '30s': 30,
  '1m': 60,
  '2m': 120,
  '3m': 180,
  '5m': 300,
  '10m': 600,
  '15m': 900,
  '30m': 1800,
  '1h': 3600,
  '4h': 14400,
  '1d': 86400
}

export function intervalToSeconds(interval: string): number {
  return INTERVAL_SECONDS[interval] ?? 5
}

// Accepts seconds or milliseconds and returns whole seconds.
export function normalizeTimestamp(timestamp: number): number {
  if (!Number.isFinite(timestamp) || timestamp <= 0) {
    throw new Error('Invalid timestamp')
  }

  if (timestamp > 100000000000) {
    return Math.floor(timestamp / 1000)
  }

  return Math.floor(timestamp)
}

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
    tick !== null &&
    typeof tick === 'object' &&
    typeof tick.symbol === 'string' &&
    typeof tick.timestamp === 'number' &&
    Number.isFinite(tick.timestamp) &&
    tick.timestamp > 0 &&
    typeof tick.price === 'number' &&
    Number.isFinite(tick.price) &&
    tick.price > 0
  )
}

export function formatCandle(candle: GraphicCandle): CandlestickData<UTCTimestamp> {
  return {
    time: normalizeTimestamp(candle.timestamp) as UTCTimestamp,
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

// Returns the candle `tick` belongs to: either a new candle (opened at the previous
// close so there are no gaps) or `previous` updated with the tick price.
export function updateCandleFromTick(
  previous: GraphicCandle | undefined,
  tick: GraphicTick,
  intervalSeconds: number
): GraphicCandle {
  const timestamp = getCandleTimestamp(tick.timestamp, intervalSeconds)
  const price = tick.price

  if (!previous || timestamp > previous.timestamp) {
    const open = previous ? previous.close : price
    return {
      symbol: previous?.symbol ?? tick.symbol,
      timestamp,
      open,
      high: Math.max(open, price),
      low: Math.min(open, price),
      close: price
    }
  }

  return {
    ...previous,
    high: Math.max(previous.high, price),
    low: Math.min(previous.low, price),
    close: price
  }
}
