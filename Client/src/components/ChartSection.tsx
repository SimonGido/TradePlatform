import { useEffect, useRef, useState } from 'react'
import {
  createChart,
  CandlestickSeries,
  ColorType,
  LineSeries,
  HistogramSeries,
  type IChartApi,
  type ISeriesApi,
  createSeriesMarkers
} from 'lightweight-charts'
import type { GraphicCandle, ConnectionStatus } from '../types'
import { usePersistedState } from '../hooks/usePersistedState'
import { useRollingAtrBands } from '../hooks/useRollingAtrBands'
import { useRibbons } from '../hooks/useRibbons'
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
  status: ConnectionStatus
  seriesRef: React.MutableRefObject<ISeriesApi<'Candlestick'> | null>
  isDark: boolean
}

export function ChartSection({ candles, lastPrice, seriesRef, isDark }: Props) {
  const chartContainer = useRef<HTMLDivElement>(null)
  const chartRef = useRef<IChartApi | null>(null)
  const histogramSeriesRef = useRef<ISeriesApi<'Histogram'> | null>(null)

  const upperSeriesRef = useRef<ISeriesApi<'Line'> | null>(null)
  const lowerSeriesRef = useRef<ISeriesApi<'Line'> | null>(null)
  const highUpperEMARef = useRef<ISeriesApi<'Line'> | null>(null)
  const highUpperWMARef = useRef<ISeriesApi<'Line'> | null>(null)
  const highLowerEMARef = useRef<ISeriesApi<'Line'> | null>(null)
  const highLowerWMARef = useRef<ISeriesApi<'Line'> | null>(null)
  const lowUpperEMARef = useRef<ISeriesApi<'Line'> | null>(null)
  const lowUpperWMARef = useRef<ISeriesApi<'Line'> | null>(null)
  const lowLowerEMARef = useRef<ISeriesApi<'Line'> | null>(null)
  const lowLowerWMARef = useRef<ISeriesApi<'Line'> | null>(null)
  const baselineRef = useRef<ISeriesApi<'Line'> | null>(null)
  const markersRef = useRef<ReturnType<typeof createSeriesMarkers> | null>(null)
  const atrUpperRef = useRef<ISeriesApi<'Line'> | null>(null)
  const atrLowerRef = useRef<ISeriesApi<'Line'> | null>(null)

  const last = candles[candles.length - 1]
  const isPositive = candles.length > 0 ? last.close >= last.open : true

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
  const [atrSourceUpper, setAtrSourceUpper] = usePersistedState<'close' | 'high' | 'low' | 'hl2' | 'hlc3' | 'ohlc4'>('atrSourceUpper', 'close')
  const [atrSourceLower, setAtrSourceLower] = usePersistedState<'close' | 'high' | 'low' | 'hl2' | 'hlc3' | 'ohlc4'>('atrSourceLower', 'close')
  const [atrMultUpper, setAtrMultUpper] = usePersistedState('atrMultUpper', 2.0)
  const [atrMultLower, setAtrMultLower] = usePersistedState('atrMultLower', 2.0)
  const [ribbonLength, setRibbonLength] = usePersistedState('ribbonLength', 20)
  const [ribbonMult, setRibbonMult] = usePersistedState('ribbonMult', 2.0)

  // UI state
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [atrSettingsOpen, setAtrSettingsOpen] = useState(false)
  const [ribbonSettingsOpen, setRibbonSettingsOpen] = useState(false)
  const [squeezeSettingsOpen, setSqueezeSettingsOpen] = useState(false)
  const [classicAtrSettingsOpen, setClassicAtrSettingsOpen] = useState(false)

  // Chart creation
  useEffect(() => {
    if (!chartContainer.current) return

    const chart = createChart(chartContainer.current, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: '#131722' },
        textColor: '#d1d4dc'
      },
      grid: {
        vertLines: { color: '#252a37' },
        horzLines: { color: '#252a37' }
      },
      crosshair: { mode: 0 },
      rightPriceScale: {
        borderColor: '#363c4e',
        autoScale: true,
        scaleMargins: { top: 0.02, bottom: 0.02 }
      },
      leftPriceScale: { visible: false },
      timeScale: {
        timeVisible: true,
        secondsVisible: true,
        borderColor: '#363c4e',
        rightOffset: 10,
        barSpacing: 8,
        minBarSpacing: 2,
        fixLeftEdge: true,
        tickMarkFormatter: (timestamp: number) => {
          const date = new Date(timestamp * 1000)
          return date.toLocaleTimeString('sk-SK', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
        }
      }
    })

    const series = chart.addSeries(CandlestickSeries, {
      upColor: '#26a69a',
      downColor: '#ef5350',
      borderUpColor: '#26a69a',
      borderDownColor: '#ef5350',
      wickUpColor: '#26a69a',
      wickDownColor: '#ef5350',
      priceLineVisible: true,
      lastValueVisible: true
    })

    const histogramSeries = chart.addSeries(HistogramSeries, { priceScaleId: 'squeeze', priceFormat: { type: 'volume' } }, 1)
    chart.panes()[1]?.setHeight(50)
    histogramSeriesRef.current = histogramSeries

    const lineOpts = { priceLineVisible: false, lastValueVisible: false }
    upperSeriesRef.current = chart.addSeries(LineSeries, { ...lineOpts, color: '#2196f3', lineWidth: 2 })
    lowerSeriesRef.current = chart.addSeries(LineSeries, { ...lineOpts, color: '#2196f3', lineWidth: 2 })
    highUpperEMARef.current = chart.addSeries(LineSeries, { ...lineOpts, color: '#26a69a', lineWidth: 1 })
    highUpperWMARef.current = chart.addSeries(LineSeries, { ...lineOpts, color: '#26a69a', lineWidth: 1 })
    highLowerEMARef.current = chart.addSeries(LineSeries, { ...lineOpts, color: '#26a69a', lineWidth: 1 })
    highLowerWMARef.current = chart.addSeries(LineSeries, { ...lineOpts, color: '#26a69a', lineWidth: 1 })
    lowUpperEMARef.current = chart.addSeries(LineSeries, { ...lineOpts, color: '#ef5350', lineWidth: 1 })
    lowUpperWMARef.current = chart.addSeries(LineSeries, { ...lineOpts, color: '#ef5350', lineWidth: 1 })
    lowLowerEMARef.current = chart.addSeries(LineSeries, { ...lineOpts, color: '#ef5350', lineWidth: 1 })
    lowLowerWMARef.current = chart.addSeries(LineSeries, { ...lineOpts, color: '#ef5350', lineWidth: 1 })
    baselineRef.current = chart.addSeries(LineSeries, { ...lineOpts, color: '#ffffff', lineWidth: 1 })
    atrUpperRef.current = chart.addSeries(LineSeries, { ...lineOpts, color: '#ff9800', lineWidth: 1 })
    atrLowerRef.current = chart.addSeries(LineSeries, { ...lineOpts, color: '#ff9800', lineWidth: 1 })

    chartRef.current = chart
    seriesRef.current = series

    return () => {
      chart.remove()
      chartRef.current = null
      seriesRef.current = null
    }
  }, [seriesRef])

  // Indicator hooks
  useRollingAtrBands(candles, upperSeriesRef, lowerSeriesRef, markersRef, seriesRef, showAtrBands, atrBandsLength, atrBandsMult, atrColor)
  useRibbons(candles, {
    highUpperEMA: highUpperEMARef,
    highUpperWMA: highUpperWMARef,
    highLowerEMA: highLowerEMARef,
    highLowerWMA: highLowerWMARef,
    lowUpperEMA: lowUpperEMARef,
    lowUpperWMA: lowUpperWMARef,
    lowLowerEMA: lowLowerEMARef,
    lowLowerWMA: lowLowerWMARef,
    baseline: baselineRef
  }, showRibbons, ribbonLength, ribbonMult)
  useSqueeze(candles, histogramSeriesRef, showSqueeze, squeezeLength, squeezeBbMult, squeezeKcMult)
  useClassicAtr(candles, atrUpperRef, atrLowerRef, showAtr, atrPeriod, atrSourceUpper, atrSourceLower, atrMultUpper, atrMultLower)

  // Theme
  useEffect(() => {
    if (!chartRef.current) return
    chartRef.current.applyOptions({
      layout: {
        background: { type: ColorType.Solid, color: isDark ? '#131722' : '#ffffff' },
        textColor: isDark ? '#d1d4dc' : '#131722'
      },
      grid: {
        vertLines: { color: isDark ? '#252a37' : '#e0e3eb' },
        horzLines: { color: isDark ? '#252a37' : '#e0e3eb' }
      },
      rightPriceScale: { borderColor: isDark ? '#363c4e' : '#e0e3eb' },
      timeScale: { borderColor: isDark ? '#363c4e' : '#e0e3eb' }
    })
  }, [isDark])

  return (
    <section className="chart-section">
      <div className="chart-toolbar">
        <div>
          <div className="chart-title">{last?.symbol ?? '---'}</div>
          <div className="chart-subtitle">LIVE CANDLE DATA</div>
        </div>

        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <IndicatorDropdown
            open={dropdownOpen}
            onToggle={() => setDropdownOpen(v => !v)}
            showRibbons={showRibbons}
            setShowRibbons={setShowRibbons}
            onRibbonSettings={() => setRibbonSettingsOpen(v => !v)}
            showAtrBands={showAtrBands}
            setShowAtrBands={setShowAtrBands}
            onAtrBandsSettings={() => setAtrSettingsOpen(v => !v)}
            showSqueeze={showSqueeze}
            setShowSqueeze={setShowSqueeze}
            onSqueezeSettings={() => setSqueezeSettingsOpen(v => !v)}
            showAtr={showAtr}
            setShowAtr={setShowAtr}
            onAtrSettings={() => setClassicAtrSettingsOpen(v => !v)}
          />
          <AtrBandsSettings open={atrSettingsOpen} onClose={() => setAtrSettingsOpen(false)} length={atrBandsLength} setLength={setAtrBandsLength} mult={atrBandsMult} setMult={setAtrBandsMult} color={atrColor} setColor={setAtrColor} />
          <BuySellRibbonSettings open={ribbonSettingsOpen} onClose={() => setRibbonSettingsOpen(false)} length={ribbonLength} setLength={setRibbonLength} mult={ribbonMult} setMult={setRibbonMult} />
          <SqueezeSettings open={squeezeSettingsOpen} onClose={() => setSqueezeSettingsOpen(false)} length={squeezeLength} setLength={setSqueezeLength} bbMult={squeezeBbMult} setBbMult={setSqueezeBbMult} kcMult={squeezeKcMult} setKcMult={setSqueezeKcMult} />
          <ClassicAtrSettings open={classicAtrSettingsOpen} onClose={() => setClassicAtrSettingsOpen(false)} period={atrPeriod} setPeriod={setAtrPeriod} sourceUpper={atrSourceUpper} setSourceUpper={setAtrSourceUpper} sourceLower={atrSourceLower} setSourceLower={setAtrSourceLower} multUpper={atrMultUpper} setMultUpper={setAtrMultUpper} multLower={atrMultLower} setMultLower={setAtrMultLower} />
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
