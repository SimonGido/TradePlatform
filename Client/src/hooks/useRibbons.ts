import { useEffect } from 'react'
import type { ISeriesApi } from 'lightweight-charts'
import type { GraphicCandle } from '../types'
import { calculateBuySellRibbons } from '../utils/buySellRibbons'

type SeriesRefs = {
  highUpperEMA: React.MutableRefObject<ISeriesApi<'Line'> | null>
  highUpperWMA: React.MutableRefObject<ISeriesApi<'Line'> | null>
  highLowerEMA: React.MutableRefObject<ISeriesApi<'Line'> | null>
  highLowerWMA: React.MutableRefObject<ISeriesApi<'Line'> | null>
  lowUpperEMA: React.MutableRefObject<ISeriesApi<'Line'> | null>
  lowUpperWMA: React.MutableRefObject<ISeriesApi<'Line'> | null>
  lowLowerEMA: React.MutableRefObject<ISeriesApi<'Line'> | null>
  lowLowerWMA: React.MutableRefObject<ISeriesApi<'Line'> | null>
  baseline: React.MutableRefObject<ISeriesApi<'Line'> | null>
}

export function useRibbons(
  candles: GraphicCandle[],
  refs: SeriesRefs,
  show: boolean,
  length: number,
  mult: number
) {
  useEffect(() => {
    if (!refs.highUpperEMA.current || candles.length < 30) return

    if (!show) {
      refs.highUpperEMA.current?.setData([])
      refs.highUpperWMA.current?.setData([])
      refs.highLowerEMA.current?.setData([])
      refs.highLowerWMA.current?.setData([])
      refs.lowUpperEMA.current?.setData([])
      refs.lowUpperWMA.current?.setData([])
      refs.lowLowerEMA.current?.setData([])
      refs.lowLowerWMA.current?.setData([])
      refs.baseline.current?.setData([])
      return
    }

    const ribbons = calculateBuySellRibbons(candles, length, mult)

    refs.highUpperEMA.current.setData(ribbons.map(r => ({ time: r.time as any, value: r.highUpperEMA })))
    refs.highUpperWMA.current?.setData(ribbons.map(r => ({ time: r.time as any, value: r.highUpperWMA })))
    refs.highLowerEMA.current?.setData(ribbons.map(r => ({ time: r.time as any, value: r.highLowerEMA })))
    refs.highLowerWMA.current?.setData(ribbons.map(r => ({ time: r.time as any, value: r.highLowerWMA })))
    refs.lowUpperEMA.current?.setData(ribbons.map(r => ({ time: r.time as any, value: r.lowUpperEMA })))
    refs.lowUpperWMA.current?.setData(ribbons.map(r => ({ time: r.time as any, value: r.lowUpperWMA })))
    refs.lowLowerEMA.current?.setData(ribbons.map(r => ({ time: r.time as any, value: r.lowLowerEMA })))
    refs.lowLowerWMA.current?.setData(ribbons.map(r => ({ time: r.time as any, value: r.lowLowerWMA })))
    refs.baseline.current?.setData(ribbons.map(r => ({ time: r.time as any, value: r.baseline })))
  }, [candles, show, length, mult, refs])
}
