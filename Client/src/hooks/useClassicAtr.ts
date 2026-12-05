import { useEffect, type RefObject } from 'react'
import type { ISeriesApi } from 'lightweight-charts'
import type { GraphicCandle } from '../types'
import { calculateAtrBands, type SourceType } from '../utils/atrBands'
import { applySeriesData, toLineData } from '../utils/series'

export function useClassicAtr(
  candles: GraphicCandle[],
  upperRef: RefObject<ISeriesApi<'Line'> | null>,
  lowerRef: RefObject<ISeriesApi<'Line'> | null>,
  show: boolean,
  period: number,
  sourceUpper: SourceType,
  sourceLower: SourceType,
  multUpper: number,
  multLower: number
) {
  useEffect(() => {
    const upper = upperRef.current
    const lower = lowerRef.current
    if (!upper || !lower) return

    const bands = show
      ? calculateAtrBands(candles, period, sourceUpper, sourceLower, multUpper, multLower)
      : []
    applySeriesData(upper, toLineData(bands, 'upper'))
    applySeriesData(lower, toLineData(bands, 'lower'))
  }, [candles, show, period, sourceUpper, sourceLower, multUpper, multLower, upperRef, lowerRef])
}
