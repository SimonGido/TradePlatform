import { useEffect } from 'react'
import type { ISeriesApi } from 'lightweight-charts'
import type { GraphicCandle } from '../types'
import { calculateRollingAtrBands } from '../utils/rollingAtrBands'

export function useRollingAtrBands(
  candles: GraphicCandle[],
  upperRef: React.MutableRefObject<ISeriesApi<'Line'> | null>,
  lowerRef: React.MutableRefObject<ISeriesApi<'Line'> | null>,
  markersRef: React.MutableRefObject<any>,
  seriesRef: React.MutableRefObject<ISeriesApi<'Candlestick'> | null>,
  show: boolean,
  length: number,
  mult: number,
  color: string
) {
  useEffect(() => {
    if (!upperRef.current || !lowerRef.current || candles.length < 30) return

    if (!show) {
      upperRef.current.setData([])
      lowerRef.current.setData([])
      markersRef.current?.setMarkers([])
      return
    }

    const bands = calculateRollingAtrBands(candles, length, mult, 10)
    upperRef.current.applyOptions({ color })
    lowerRef.current.applyOptions({ color })
    upperRef.current.setData(bands.map(b => ({ time: b.time as any, value: b.upper })))
    lowerRef.current.setData(bands.map(b => ({ time: b.time as any, value: b.lower })))
  }, [candles, show, length, mult, color, upperRef, lowerRef, markersRef])
}
