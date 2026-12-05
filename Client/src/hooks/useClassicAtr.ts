import { useEffect } from 'react'
import type { ISeriesApi } from 'lightweight-charts'
import type { GraphicCandle } from '../types'
import { calculateAtrBands, type SourceType } from '../utils/atrBands'

export function useClassicAtr(
  candles: GraphicCandle[],
  upperRef: React.MutableRefObject<ISeriesApi<'Line'> | null>,
  lowerRef: React.MutableRefObject<ISeriesApi<'Line'> | null>,
  show: boolean,
  period: number,
  sourceUpper: SourceType,
  sourceLower: SourceType,
  multUpper: number,
  multLower: number
) {
  useEffect(() => {
    if (!upperRef.current || !lowerRef.current || candles.length < 30) return

    if (!show) {
      upperRef.current.setData([])
      lowerRef.current.setData([])
      return
    }

    const bands = calculateAtrBands(candles, period, sourceUpper, sourceLower, multUpper, multLower)
    upperRef.current.setData(bands.map(b => ({ time: b.time as any, value: b.upper })))
    lowerRef.current.setData(bands.map(b => ({ time: b.time as any, value: b.lower })))
  }, [candles, show, period, sourceUpper, sourceLower, multUpper, multLower, upperRef, lowerRef])
}
