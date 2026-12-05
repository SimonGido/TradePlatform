import { useEffect, type RefObject } from 'react'
import type { ISeriesApi, UTCTimestamp } from 'lightweight-charts'
import type { GraphicCandle } from '../types'
import { calculateSqueezeMomentum } from '../utils/squeezeMomentum'
import { applySeriesData } from '../utils/series'

const SQUEEZE_ON_COLOR = '#ffeb3b'

export function useSqueeze(
  candles: GraphicCandle[],
  seriesRef: RefObject<ISeriesApi<'Histogram'> | null>,
  show: boolean,
  length: number,
  bbMult: number,
  kcMult: number
) {
  useEffect(() => {
    const series = seriesRef.current
    if (!series) return

    const squeeze = show ? calculateSqueezeMomentum(candles, length, bbMult, length, kcMult) : []
    applySeriesData(
      series,
      squeeze.map(s => ({
        time: s.time as UTCTimestamp,
        value: s.momentum,
        color: s.squeeze ? SQUEEZE_ON_COLOR : s.color
      }))
    )
  }, [candles, show, length, bbMult, kcMult, seriesRef])
}
