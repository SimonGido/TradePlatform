import { useEffect, type RefObject } from 'react'
import type { ISeriesApi } from 'lightweight-charts'
import type { GraphicCandle } from '../types'
import { calculateRollingAtrBands } from '../utils/rollingAtrBands'
import { toLineData } from '../utils/series'

export function useRollingAtrBands(
  candles: GraphicCandle[],
  upperRef: RefObject<ISeriesApi<'Line'> | null>,
  lowerRef: RefObject<ISeriesApi<'Line'> | null>,
  show: boolean,
  length: number,
  mult: number,
  color: string
) {
  useEffect(() => {
    const upper = upperRef.current
    const lower = lowerRef.current
    if (!upper || !lower) return

    const bands = show ? calculateRollingAtrBands(candles, length, mult) : []
    upper.applyOptions({ color })
    lower.applyOptions({ color })
    upper.setData(toLineData(bands, 'upper'))
    lower.setData(toLineData(bands, 'lower'))
  }, [candles, show, length, mult, color, upperRef, lowerRef])
}
