import { useEffect, type RefObject } from 'react'
import type { ISeriesApi } from 'lightweight-charts'
import type { GraphicCandle } from '../types'
import { calculateBuySellRibbons, type RibbonPoint } from '../utils/buySellRibbons'
import { applySeriesData, toLineData } from '../utils/series'

export type RibbonKey = Exclude<keyof RibbonPoint, 'time'>

export type RibbonSeriesRefs = Record<RibbonKey, RefObject<ISeriesApi<'Line'> | null>>

export function useRibbons(
  candles: GraphicCandle[],
  refs: RibbonSeriesRefs,
  show: boolean,
  length: number,
  mult: number
) {
  useEffect(() => {
    const ribbons = show ? calculateBuySellRibbons(candles, length, mult) : []
    for (const key of Object.keys(refs) as RibbonKey[]) {
      const series = refs[key].current
      if (series) applySeriesData(series, toLineData(ribbons, key))
    }
  }, [candles, show, length, mult, refs])
}
