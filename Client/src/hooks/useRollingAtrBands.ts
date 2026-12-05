import { useEffect, useRef, type RefObject } from 'react'
import type { ISeriesApi, ISeriesMarkersPluginApi, SeriesMarker, Time, UTCTimestamp } from 'lightweight-charts'
import type { GraphicCandle } from '../types'
import { calculateRollingAtrBands, type RollingAtrPoint } from '../utils/rollingAtrBands'
import { applySeriesData, toLineData } from '../utils/series'

const BREAK_COLOR = '#2196f3'
const RETEST_UPPER_COLOR = '#ef5350'
const RETEST_LOWER_COLOR = '#26a69a'

function toMarkers(bands: RollingAtrPoint[]): SeriesMarker<Time>[] {
  return bands
    .filter(b => b.label)
    .map(b => ({
      time: b.time as UTCTimestamp,
      position: b.labelPosition === 'above' ? 'aboveBar' : 'belowBar',
      color: b.label === 'B' ? BREAK_COLOR : b.labelPosition === 'above' ? RETEST_UPPER_COLOR : RETEST_LOWER_COLOR,
      shape: 'circle',
      text: b.label,
      size: 1
    }))
}

export function useRollingAtrBands(
  candles: GraphicCandle[],
  upperRef: RefObject<ISeriesApi<'Line'> | null>,
  lowerRef: RefObject<ISeriesApi<'Line'> | null>,
  markersRef: RefObject<ISeriesMarkersPluginApi<Time> | null>,
  show: boolean,
  length: number,
  mult: number,
  color: string
) {
  // Key of the markers last set, so unchanged markers are not pushed on every tick.
  const lastMarkersKey = useRef<string | null>(null)

  useEffect(() => {
    const upper = upperRef.current
    const lower = lowerRef.current
    if (!upper || !lower) return

    const bands = show ? calculateRollingAtrBands(candles, length, mult) : []
    upper.applyOptions({ color })
    lower.applyOptions({ color })
    applySeriesData(upper, toLineData(bands, 'upper'))
    applySeriesData(lower, toLineData(bands, 'lower'))

    const markersApi = markersRef.current
    if (markersApi) {
      const markers = toMarkers(bands)
      const key = markers.map(m => `${m.time}${m.position}${m.text}`).join('|')
      if (key !== lastMarkersKey.current) {
        markersApi.setMarkers(markers)
        lastMarkersKey.current = key
      }
    }
  }, [candles, show, length, mult, color, upperRef, lowerRef, markersRef])
}
