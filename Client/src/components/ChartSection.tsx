import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import {
  createChart,
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  LineSeries,
  HistogramSeries,
  createSeriesMarkers,
  type ISeriesMarkersPluginApi,
  type IChartApi,
  type ISeriesApi,
  type Time
} from 'lightweight-charts'
import type { GraphicCandle } from '../types'
import type { SourceType } from '../utils/atrBands'
import { usePersistedState } from '../hooks/usePersistedState'
import { useRollingAtrBands } from '../hooks/useRollingAtrBands'
import { useRibbons, type RibbonSeriesRefs } from '../hooks/useRibbons'
import { useSqueeze } from '../hooks/useSqueeze'
import { useClassicAtr } from '../hooks/useClassicAtr'
import { IndicatorDropdown } from './IndicatorDropdown'
import { AtrBandsSettings } from './settings/AtrBandsSettings'
import { BuySellRibbonSettings } from './settings/BuySellRibbonSettings'
import { SqueezeSettings } from './settings/SqueezeSettings'
import { ClassicAtrSettings } from './settings/ClassicAtrSettings'

type Props = {
  candles: GraphicCandle[]
  lastPrice: number | null
  seriesRef: RefObject<ISeriesApi<'Candlestick'> | null>
  isDark: boolean
}

type LineRef = RefObject<ISeriesApi<'Line'> | null>

const UP_COLOR = '#26a69a'
const DOWN_COLOR = '#ef5350'

function themeColors(isDark: boolean) {
  return {
    background: isDark ? '#131722' : '#ffffff',
    text: isDark ? '#d1d4dc' : '#131722',
    grid: isDark ? '#252a37' : '#e0e3eb',
    border: isDark ? '#363c4e' : '#e0e3eb',
    baseline: isDark ? '#ffffff' : '#131722'
  }
}

function formatTime(time: Time): string {
  return new Date((time as number) * 1000).toLocaleTimeString('sk-SK', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  })
}

type IndicatorPanel = 'ribbons' | 'atrBands' | 'squeeze' | 'classicAtr' | null

export function ChartSection({ candles, lastPrice, seriesRef, isDark }: Props) {
  const chartContainer = useRef<HTMLDivElement>(null)
  const chartRef = useRef<IChartApi | null>(null)
  const histogramSeriesRef = useRef<ISeriesApi<'Histogram'> | null>(null)
  const markersRef = useRef<ISeriesMarkersPluginApi<Time> | null>(null)
  const upperSeriesRef: LineRef = useRef(null)
  const lowerSeriesRef: LineRef = useRef(null)
  const atrUpperRef: LineRef = useRef(null)
  const atrLowerRef: LineRef = useRef(null)
  const highUpperEMARef: LineRef = useRef(null)
  const highUpperWMARef: LineRef = useRef(null)
  const highLowerEMARef: LineRef = useRef(null)
  const highLowerWMARef: LineRef = useRef(null)
  const lowUpperEMARef: LineRef = useRef(null)
  const lowUpperWMARef: LineRef = useRef(null)
  const lowLowerEMARef: LineRef = useRef(null)
  const lowLowerWMARef: LineRef = useRef(null)
  const baselineRef: LineRef = useRef(null)
  const ribbonRefs: RibbonSeriesRefs = useMemo(() => ({
    highUpperEMA: highUpperEMARef,
    highUpperWMA: highUpperWMARef,
    highLowerEMA: highLowerEMARef,
    highLowerWMA: highLowerWMARef,
    lowUpperEMA: lowUpperEMARef,
    lowUpperWMA: lowUpperWMARef,
    lowLowerEMA: lowLowerEMARef,
    lowLowerWMA: lowLowerWMARef,
    baseline: baselineRef
  }), [])

  const last = candles[candles.length - 1]
  const isPositive = last ? last.close >= last.open : true

  // Persisted settings
  const [atrBandsLength, setAtrBandsLength] = usePersistedState('atrBandsLength', 20)
  const [atrBandsMult, setAtrBandsMult] = usePersistedState('atrBandsMult', 1.618)
  const [atrColor, setAtrColor] = usePersistedState('atrColor', '#2196f3')
  const [showRibbons, setShowRibbons] = usePersistedState('showRibbons', true)
  const [showAtrBands, setShowAtrBands] = usePersistedState('showAtrBands', true)
  const [squeezeLength, setSqueezeLength] = usePersistedState('squeezeLength', 20)
  const [squeezeBbMult, setSqueezeBbMult] = usePersistedState('squeezeBbMult', 2.0)
  const [squeezeKcMult, setSqueezeKcMult] = usePersistedState('squeezeKcMult', 1.5)
  const [showSqueeze, setShowSqueeze] = usePersistedState('showSqueeze', true)
  const [showAtr, setShowAtr] = usePersistedState('showAtr', true)
  const [atrPeriod, setAtrPeriod] = usePersistedState('atrPeriod', 14)
  const [atrSourceUpper, setAtrSourceUpper] = usePersistedState<SourceType>('atrSourceUpper', 'close')
  const [atrSourceLower, setAtrSourceLower] = usePersistedState<SourceType>('atrSourceLower', 'close')
  const [atrMultUpper, setAtrMultUpper] = usePersistedState('atrMultUpper', 2.0)
  const [atrMultLower, setAtrMultLower] = usePersistedState('atrMultLower', 2.0)
  const [ribbonLength, setRibbonLength] = usePersistedState('ribbonLength', 20)
  const [ribbonMult, setRibbonMult] = usePersistedState('ribbonMult', 2.0)

  // UI state
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [openPanel, setOpenPanel] = useState<IndicatorPanel>(null)
  const togglePanel = (panel: IndicatorPanel) => setOpenPanel(p => (p === panel ? null : panel))
  const closePanel = () => setOpenPanel(null)

  // Chart creation
  useEffect(() => {
    if (!chartContainer.current) return

    const chart = createChart(chartContainer.current, {
      autoSize: true,
      crosshair: { mode: CrosshairMode.Normal },
      rightPriceScale: {
        autoScale: true,
        scaleMargins: { top: 0.02, bottom: 0.02 }
      },
      leftPriceScale: { visible: false },
      localization: { timeFormatter: formatTime },
      timeScale: {
        timeVisible: true,
        secondsVisible: true,
        rightOffset: 10,
        barSpacing: 8,
        minBarSpacing: 2,
        fixLeftEdge: true,
        tickMarkFormatter: formatTime
      }
    })

    const candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: UP_COLOR,
      downColor: DOWN_COLOR,
      borderUpColor: UP_COLOR,
      borderDownColor: DOWN_COLOR,
      wickUpColor: UP_COLOR,
      wickDownColor: DOWN_COLOR,
      priceLineVisible: true,
      lastValueVisible: true
    })
    seriesRef.current = candleSeries
    markersRef.current = createSeriesMarkers(candleSeries, [])

    histogramSeriesRef.current = chart.addSeries(
      HistogramSeries,
      { priceScaleId: 'squeeze', priceFormat: { type: 'price', precision: 5, minMove: 0.00001 } },
      1
    )
    chart.panes()[1]?.setHeight(50)

    // Indicator lines don't take part in auto-scaling, so the price axis fits the candles
    // instead of being stretched by the (much wider) bands and ribbons.
    const addLine = (color: string, lineWidth: 1 | 2 = 1) =>
      chart.addSeries(LineSeries, {
        priceLineVisible: false,
        lastValueVisible: false,
        color,
        lineWidth,
        autoscaleInfoProvider: () => null
      })

    upperSeriesRef.current = addLine('#2196f3', 2)
    lowerSeriesRef.current = addLine('#2196f3', 2)
    highUpperEMARef.current = addLine(UP_COLOR)
    highUpperWMARef.current = addLine(UP_COLOR)
    highLowerEMARef.current = addLine(UP_COLOR)
    highLowerWMARef.current = addLine(UP_COLOR)
    lowUpperEMARef.current = addLine(DOWN_COLOR)
    lowUpperWMARef.current = addLine(DOWN_COLOR)
    lowLowerEMARef.current = addLine(DOWN_COLOR)
    lowLowerWMARef.current = addLine(DOWN_COLOR)
    baselineRef.current = addLine('#ffffff')
    atrUpperRef.current = addLine('#ff9800')
    atrLowerRef.current = addLine('#ff9800')

    chartRef.current = chart

    return () => {
      chart.remove()
      chartRef.current = null
      seriesRef.current = null
      markersRef.current = null
      histogramSeriesRef.current = null
      upperSeriesRef.current = null
      lowerSeriesRef.current = null
      atrUpperRef.current = null
      atrLowerRef.current = null
      highUpperEMARef.current = null
      highUpperWMARef.current = null
      highLowerEMARef.current = null
      highLowerWMARef.current = null
      lowUpperEMARef.current = null
      lowUpperWMARef.current = null
      lowLowerEMARef.current = null
      lowLowerWMARef.current = null
      baselineRef.current = null
    }
  }, [seriesRef])

  // Theme (runs after chart creation, so it also sets the initial colors)
  useEffect(() => {
    if (!chartRef.current) return
    const colors = themeColors(isDark)
    chartRef.current.applyOptions({
      layout: {
        background: { type: ColorType.Solid, color: colors.background },
        textColor: colors.text
      },
      grid: {
        vertLines: { color: colors.grid },
        horzLines: { color: colors.grid }
      },
      rightPriceScale: { borderColor: colors.border },
      timeScale: { borderColor: colors.border }
    })
    baselineRef.current?.applyOptions({ color: colors.baseline })
  }, [isDark])

  // Indicators
  useRollingAtrBands(candles, upperSeriesRef, lowerSeriesRef, markersRef, showAtrBands, atrBandsLength, atrBandsMult, atrColor)
  useRibbons(candles, ribbonRefs, showRibbons, ribbonLength, ribbonMult)
  useSqueeze(candles, histogramSeriesRef, showSqueeze, squeezeLength, squeezeBbMult, squeezeKcMult)
  useClassicAtr(candles, atrUpperRef, atrLowerRef, showAtr, atrPeriod, atrSourceUpper, atrSourceLower, atrMultUpper, atrMultLower)

  return (
    <section className="chart-section">
      <div className="chart-toolbar">
        <div>
          <div className="chart-title">{last?.symbol ?? '---'}</div>
          <div className="chart-subtitle">LIVE CANDLE DATA</div>
        </div>

        <div style={{ position: 'relative', display: 'flex', gap: 12, alignItems: 'center' }}>
          <IndicatorDropdown
            open={dropdownOpen}
            onToggle={() => setDropdownOpen(v => !v)}
            onClose={() => setDropdownOpen(false)}
            showRibbons={showRibbons}
            setShowRibbons={setShowRibbons}
            onRibbonSettings={() => togglePanel('ribbons')}
            showAtrBands={showAtrBands}
            setShowAtrBands={setShowAtrBands}
            onAtrBandsSettings={() => togglePanel('atrBands')}
            showSqueeze={showSqueeze}
            setShowSqueeze={setShowSqueeze}
            onSqueezeSettings={() => togglePanel('squeeze')}
            showAtr={showAtr}
            setShowAtr={setShowAtr}
            onAtrSettings={() => togglePanel('classicAtr')}
          />
          <AtrBandsSettings open={openPanel === 'atrBands'} onClose={closePanel} length={atrBandsLength} setLength={setAtrBandsLength} mult={atrBandsMult} setMult={setAtrBandsMult} color={atrColor} setColor={setAtrColor} />
          <BuySellRibbonSettings open={openPanel === 'ribbons'} onClose={closePanel} length={ribbonLength} setLength={setRibbonLength} mult={ribbonMult} setMult={setRibbonMult} />
          <SqueezeSettings open={openPanel === 'squeeze'} onClose={closePanel} length={squeezeLength} setLength={setSqueezeLength} bbMult={squeezeBbMult} setBbMult={setSqueezeBbMult} kcMult={squeezeKcMult} setKcMult={setSqueezeKcMult} />
          <ClassicAtrSettings open={openPanel === 'classicAtr'} onClose={closePanel} period={atrPeriod} setPeriod={setAtrPeriod} sourceUpper={atrSourceUpper} setSourceUpper={setAtrSourceUpper} sourceLower={atrSourceLower} setSourceLower={setAtrSourceLower} multUpper={atrMultUpper} setMultUpper={setAtrMultUpper} multLower={atrMultLower} setMultLower={setAtrMultLower} />
        </div>

        <div className="price-info">
          <span className={`price ${isPositive ? 'green' : 'red'}`}>
            {lastPrice !== null ? lastPrice.toFixed(5) : '---'}
          </span>
          <span className="price-label">LAST PRICE</span>
        </div>
      </div>

      <div className="chart-container" ref={chartContainer} />

      <div className="chart-footer">
        <span>BINODEX MARKET DATA</span>
        <span>{candles.length} CANDLES</span>
        <span>WEBSOCKET STREAM</span>
      </div>
    </section>
  )
}
