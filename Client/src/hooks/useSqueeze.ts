import { useEffect } from 'react'
import type { ISeriesApi } from 'lightweight-charts'
import type { GraphicCandle } from '../types'
import { calculateSqueezeMomentum } from '../utils/squeezeMomentum'

export function useSqueeze(
  candles: GraphicCandle[],
  seriesRef: React.MutableRefObject<ISeriesApi<'Histogram'> | null>,
  show: boolean,
  length: number,
  bbMult: number,
  kcMult: number
) {
  useEffect(() => {
    if (!seriesRef.current || candles.length < 30) return

    if (!show) {
      seriesRef.current.setData([])
      return
    }

    const squeeze = calculateSqueezeMomentum(candles, length, bbMult, length, kcMult)
    seriesRef.current.setData(
      squeeze.map(s => ({
        time: s.time as any,
        value: s.momentum,
        color: s.squeeze ? '#ffeb3b' : s.color
      }))
    )
  }, [candles, show, length, bbMult, kcMult, seriesRef])
}
