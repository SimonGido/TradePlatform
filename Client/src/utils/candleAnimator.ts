import type { ISeriesApi } from 'lightweight-charts'
import type { GraphicCandle } from '../types'
import { formatCandle } from './candles'

// Time constant of the exponential easing: ~63 % of the distance is covered in TAU_MS,
// ~95 % in 3 * TAU_MS. Ticks arrive every ~250 ms, so the candle settles before the next one.
const TAU_MS = 60

// Draws the last candle of a series so that its close / high / low glide towards new
// values instead of jumping. Only the drawing is animated; callers keep exact data.
export class CandleAnimator {
  private displayed: GraphicCandle | null = null
  private target: GraphicCandle | null = null
  private frame: number | null = null
  private lastFrameTime = 0
  private readonly getSeries: () => ISeriesApi<'Candlestick'> | null
  private readonly reducedMotion =
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

  constructor(getSeries: () => ISeriesApi<'Candlestick'> | null) {
    this.getSeries = getSeries
  }

  // Forget any animation, e.g. after series.setData(). `last` is the candle now drawn last.
  reset(last: GraphicCandle | undefined) {
    this.stop()
    this.displayed = last ? { ...last } : null
    this.target = this.displayed
  }

  // Animate the last candle towards `candle`.
  animateTo(candle: GraphicCandle) {
    const series = this.getSeries()
    if (!series) return

    if (!this.displayed || this.reducedMotion) {
      this.displayed = { ...candle }
      this.target = candle
      series.update(formatCandle(candle))
      return
    }

    if (candle.timestamp !== this.displayed.timestamp) {
      // New candle: finish the previous one at its exact values first,
      // then start the new one as a flat candle at its open.
      if (this.target) series.update(formatCandle(this.target))
      this.displayed = { ...candle, high: candle.open, low: candle.open, close: candle.open }
      series.update(formatCandle(this.displayed))
    }

    this.target = candle
    if (this.frame === null) {
      this.lastFrameTime = performance.now()
      this.frame = requestAnimationFrame(this.step)
    }
  }

  dispose() {
    this.stop()
    this.displayed = null
    this.target = null
  }

  private stop() {
    if (this.frame !== null) cancelAnimationFrame(this.frame)
    this.frame = null
  }

  private step = (now: number) => {
    this.frame = null
    const series = this.getSeries()
    const target = this.target
    const shown = this.displayed
    if (!series || !target || !shown) return

    const dt = Math.min(now - this.lastFrameTime, 100)
    this.lastFrameTime = now
    const k = 1 - Math.exp(-dt / TAU_MS)

    const ease = (from: number, to: number) => from + (to - from) * k
    const close = ease(shown.close, target.close)
    const next: GraphicCandle = {
      ...target,
      close,
      // The wick never shrinks below the body that is currently drawn.
      high: Math.max(ease(shown.high, target.high), target.open, close),
      low: Math.min(ease(shown.low, target.low), target.open, close)
    }

    const epsilon = Math.abs(target.close) * 1e-7
    const settled =
      Math.abs(next.close - target.close) <= epsilon &&
      Math.abs(next.high - target.high) <= epsilon &&
      Math.abs(next.low - target.low) <= epsilon

    this.displayed = settled ? { ...target } : next
    series.update(formatCandle(this.displayed))

    if (!settled) this.frame = requestAnimationFrame(this.step)
  }
}
