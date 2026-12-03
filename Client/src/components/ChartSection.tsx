import { useEffect, useRef, useState } from 'react'
import {
  createChart,
  CandlestickSeries,
  ColorType,
  LineSeries,
  type IChartApi,
  type ISeriesApi
} from 'lightweight-charts'
import type { GraphicCandle, ConnectionStatus } from '../types'
import { calculateRollingAtrBands } from '../utils/rollingAtrBands'
import { calculateBuySellRibbons } from '../utils/buySellRibbons'
import { createSeriesMarkers } from 'lightweight-charts'
import { HistogramSeries } from 'lightweight-charts'
import { calculateSqueezeMomentum } from '../utils/squeezeMomentum'
import { calculateAtrBands, type SourceType } from '../utils/atrBands'
import { usePersistedState } from '../hooks/usePersistedState'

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


    const [atrSettingsOpen, setAtrSettingsOpen] = useState(false)
    const [atrSettingsOpen2, setAtrSettingsOpen2] = useState(false)
    const [dropdownOpen, setDropdownOpen] = useState(false)
    const [ribbonSettingsOpen, setRibbonSettingsOpen] = useState(false)
    const [squeezeSettingsOpen, setSqueezeSettingsOpen] = useState(false)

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
            scaleMargins: {
              top: 0.02,
              bottom: 0.02,
            },
            mode: 0,
            entireTextOnly: false,
            minimumWidth: 80
          },
          leftPriceScale: {
            visible: false  // skry ľavú os
          },
          timeScale: {
            timeVisible: true,
            secondsVisible: true,
            borderColor: '#363c4e',
            rightOffset: 10,
            barSpacing: 8,
            minBarSpacing: 2,
            fixLeftEdge: true,
            fixRightEdge: false,
            lockVisibleTimeRangeOnResize: true,
            shiftVisibleRangeOnNewBar: true,
            tickMarkFormatter: (timestamp: number) => {
            console.log('tickMarkFormatter:', timestamp)
            const date = new Date(timestamp * 1000)
            return date.toLocaleTimeString('sk-SK', {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit'
            })
          }
          },
          localization: {
            locale: 'sk-SK',
            timeFormatter: (timestamp: number) =>
              new Date(timestamp * 1000).toLocaleString('sk-SK', {
                timeZone: 'Europe/Prague',
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
                hour12: false
              })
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
        const histogramSeries = chart.addSeries(HistogramSeries, {
            priceScaleId: 'squeeze',
            priceFormat: { type: 'volume' },
        }, 1)
        chart.panes()[1]?.setHeight(50)
        histogramSeriesRef.current = histogramSeries

        const upperSeries = chart.addSeries(LineSeries, {
            color: '#2196f3',
            lineWidth: 2,
            priceLineVisible: false,
            lastValueVisible: false,
        })

        const lowerSeries = chart.addSeries(LineSeries, {
            color: '#2196f3',
            lineWidth: 2,
            priceLineVisible: false,
            lastValueVisible: false,
        })


        const highUpperEMA = chart.addSeries(LineSeries, { color: '#26a69a', lineWidth: 1, priceLineVisible: false, lastValueVisible: false  })
        const highUpperWMA = chart.addSeries(LineSeries, { color: '#26a69a', lineWidth: 1, priceLineVisible: false, lastValueVisible: false  })
        const highLowerEMA = chart.addSeries(LineSeries, { color: '#26a69a', lineWidth: 1, priceLineVisible: false, lastValueVisible: false  })
        const highLowerWMA = chart.addSeries(LineSeries, { color: '#26a69a', lineWidth: 1, priceLineVisible: false, lastValueVisible: false  })

        // Sell (red) - LOW side
        const lowUpperEMA = chart.addSeries(LineSeries, { color: '#ef5350', lineWidth: 1, priceLineVisible: false, lastValueVisible: false })
        const lowUpperWMA = chart.addSeries(LineSeries, { color: '#ef5350', lineWidth: 1, priceLineVisible: false, lastValueVisible: false })
        const lowLowerEMA = chart.addSeries(LineSeries, { color: '#ef5350', lineWidth: 1, priceLineVisible: false, lastValueVisible: false })
        const lowLowerWMA = chart.addSeries(LineSeries, { color: '#ef5350', lineWidth: 1, priceLineVisible: false, lastValueVisible: false })

        const baseline = chart.addSeries(LineSeries, {
            color: '#ffffff',
            lineWidth: 1,
            priceLineVisible: false,
            lastValueVisible: false,
        })

        const atrUpper = chart.addSeries(LineSeries, {
            color: '#ff9800',
            lineWidth: 1,
            priceLineVisible: false,
            lastValueVisible: false,
        })
        const atrLower = chart.addSeries(LineSeries, {
          color: '#ff9800',
          lineWidth: 1,
          priceLineVisible: false,
          lastValueVisible: false,
        })
        atrUpperRef.current = atrUpper
        atrLowerRef.current = atrLower

        highUpperEMARef.current = highUpperEMA
        highUpperWMARef.current = highUpperWMA
        highLowerEMARef.current = highLowerEMA
        highLowerWMARef.current = highLowerWMA
        lowUpperEMARef.current = lowUpperEMA
        lowUpperWMARef.current = lowUpperWMA
        lowLowerEMARef.current = lowLowerEMA
        lowLowerWMARef.current = lowLowerWMA
        baselineRef.current = baseline
        chartRef.current = chart
        seriesRef.current = series
        upperSeriesRef.current = upperSeries
        lowerSeriesRef.current = lowerSeries

        return () => {
            chart.remove()
            chartRef.current = null
            seriesRef.current = null
            upperSeriesRef.current = null
            lowerSeriesRef.current = null
        }
    }, [seriesRef])

    useEffect(() => {
        if (
            !upperSeriesRef.current ||
            !lowerSeriesRef.current ||
            candles.length < 30
        ) return
        
        if (!showAtrBands) {
            upperSeriesRef.current.setData([])
            lowerSeriesRef.current.setData([])
            markersRef.current?.setMarkers([])
            return
        }
        const bands = calculateRollingAtrBands(candles, atrBandsLength, atrBandsMult, 10)
        upperSeriesRef.current.applyOptions({ color: atrColor })
        lowerSeriesRef.current.applyOptions({ color: atrColor })

        upperSeriesRef.current.setData(
            bands.map(b => ({ time: b.time as any, value: b.upper }))
        )
        lowerSeriesRef.current.setData(
            bands.map(b => ({ time: b.time as any, value: b.lower }))
        )
    }, [candles, atrBandsLength, atrBandsMult, showAtrBands, atrColor])


    useEffect(() => {
        if (!highUpperEMARef.current || candles.length < 30) return

        if (!showRibbons) {
            highUpperEMARef.current?.setData([])
            highUpperWMARef.current?.setData([])
            highLowerEMARef.current?.setData([])
            highLowerWMARef.current?.setData([])
            lowUpperEMARef.current?.setData([])
            lowUpperWMARef.current?.setData([])
            lowLowerEMARef.current?.setData([])
            lowLowerWMARef.current?.setData([])
            baselineRef.current?.setData([])
            return
        }

        const ribbons = calculateBuySellRibbons(candles, ribbonLength, ribbonMult)
            
        highUpperEMARef.current.setData(ribbons.map(r => ({ time: r.time as any, value: r.highUpperEMA })))
        highUpperWMARef.current?.setData(ribbons.map(r => ({ time: r.time as any, value: r.highUpperWMA })))
        highLowerEMARef.current?.setData(ribbons.map(r => ({ time: r.time as any, value: r.highLowerEMA })))
        highLowerWMARef.current?.setData(ribbons.map(r => ({ time: r.time as any, value: r.highLowerWMA })))
            
        lowUpperEMARef.current?.setData(ribbons.map(r => ({ time: r.time as any, value: r.lowUpperEMA })))
        lowUpperWMARef.current?.setData(ribbons.map(r => ({ time: r.time as any, value: r.lowUpperWMA })))
        lowLowerEMARef.current?.setData(ribbons.map(r => ({ time: r.time as any, value: r.lowLowerEMA })))
        lowLowerWMARef.current?.setData(ribbons.map(r => ({ time: r.time as any, value: r.lowLowerWMA })))
            
        baselineRef.current?.setData(ribbons.map(r => ({ time: r.time as any, value: r.baseline })))
    }, [candles, showRibbons, ribbonLength, ribbonMult])

    useEffect(() => {
        if (!upperSeriesRef.current || !lowerSeriesRef.current || candles.length < 30) return
        if (!showAtrBands) {
            markersRef.current?.setMarkers([])
            return
        }
        const bands = calculateRollingAtrBands(candles, atrBandsLength, atrBandsMult, 10)

        // v useEffect:
        if (seriesRef.current) {
          const markers = bands
            .filter(b => b.label)
            .map(b => ({
              time: b.time as any,
              position: b.labelPosition === 'above' ? 'aboveBar' as const : 'belowBar' as const,
              color: b.label === 'B' ? '#2196f3' : (b.labelPosition === 'above' ? '#ef5350' : '#26a69a'),
              shape: 'circle' as const,
              text: b.label!,
              size: 1
            }))
    
            // Vytvor len raz
            if (!markersRef.current) {
              markersRef.current = createSeriesMarkers(seriesRef.current, markers)
            } else {
              markersRef.current.setMarkers(markers)
            }
        }
    }, [candles, atrBandsLength, atrBandsMult, showAtrBands])

    useEffect(() => {
        if (!histogramSeriesRef.current || candles.length < 30) return
        if (!showSqueeze) {
            histogramSeriesRef.current.setData([])
            return
        }
        const squeeze = calculateSqueezeMomentum(candles, squeezeLength, squeezeBbMult, squeezeLength, squeezeKcMult)

        histogramSeriesRef.current.setData(
          squeeze.map(s => ({
            time: s.time as any,
            value: s.momentum,
            color: s.squeeze ? '#ffeb3b' : s.color
          }))
        )
    }, [candles, showSqueeze, squeezeLength, squeezeBbMult, squeezeKcMult])

    useEffect(() => {
        if (!atrUpperRef.current || !atrLowerRef.current || candles.length < 30) return

        if (!showAtr) {
          atrUpperRef.current.setData([])
          atrLowerRef.current.setData([])
          return
        }
    
        const bands = calculateAtrBands(candles, atrPeriod, atrSourceUpper, atrSourceLower, atrMultUpper, atrMultLower)
    
        atrUpperRef.current.setData(bands.map(b => ({ time: b.time as any, value: b.upper })))
        atrLowerRef.current.setData(bands.map(b => ({ time: b.time as any, value: b.lower })))
    }, [candles, showAtr, atrPeriod, atrSourceUpper, atrSourceLower, atrMultUpper, atrMultLower])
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
        rightPriceScale: {
          borderColor: isDark ? '#363c4e' : '#e0e3eb'
        },
        timeScale: {
          borderColor: isDark ? '#363c4e' : '#e0e3eb'
        }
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
        <div style={{ position: 'relative' }}>
          <button
            onClick={() => setDropdownOpen(v => !v)}
            style={{
              background: '#1e222d',
              color: '#d1d4dc',
              border: '1px solid #363c4e',
              borderRadius: 4,
              padding: '6px 12px',
              fontSize: 12,
              cursor: 'pointer'
            }}
          >
            Indicators ▾
          </button>

          {dropdownOpen && (
            <div
              style={{
                position: 'absolute',
                top: '100%',
                right: 0,
                marginTop: 4,
                background: '#1e222d',
                border: '1px solid #363c4e',
                borderRadius: 6,
                padding: 8,
                minWidth: 220,
                zIndex: 100
              }}
            >
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 4px', fontSize: 12, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={showRibbons}
                onChange={e => setShowRibbons(e.target.checked)}
              />
              Buy/Sell Ribbons
              {showRibbons && (
                <span
                  onClick={e => {
                    e.preventDefault()
                    e.stopPropagation()
                    setRibbonSettingsOpen(v => !v)
                  }}
                  style={{ marginLeft: 'auto', cursor: 'pointer', color: '#787b86' }}
                >
                  ⚙
                </span>
              )}
            </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 4px', fontSize: 12, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={showAtrBands}
                  onChange={e => setShowAtrBands(e.target.checked)}
                />
                Rolling ATR Bands
                {showAtrBands && (
                  <span
                    onClick={e => {
                      e.preventDefault()
                      e.stopPropagation()
                      setAtrSettingsOpen(v => !v)
                    }}
                    style={{ marginLeft: 'auto', cursor: 'pointer', color: '#787b86' }}
                  >
                    ⚙
                  </span>
                )}
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 4px', fontSize: 12, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={showSqueeze}
                  onChange={e => setShowSqueeze(e.target.checked)}
                />
                Squeeze Momentum
                {showSqueeze && (
                  <span
                    onClick={e => {
                      e.preventDefault()
                      e.stopPropagation()
                      setSqueezeSettingsOpen(v => !v)
                    }}
                    style={{ marginLeft: 'auto', cursor: 'pointer', color: '#787b86' }}
                  >
                    ⚙
                  </span>
                )}
             </label>
             <label style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 4px', fontSize: 12, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={showAtr}
                onChange={e => setShowAtr(e.target.checked)}
              />
              ATR Bands (Classic)
              {showAtr && (
                <span
                  onClick={e => {
                    e.preventDefault()
                    e.stopPropagation()
                    setAtrSettingsOpen2(v => !v)
                  }}
                  style={{ marginLeft: 'auto', cursor: 'pointer', color: '#787b86' }}
                >
                  ⚙
                </span>
              )}
            </label>
            </div>
          )}
          {showAtr && atrSettingsOpen2 && (
            <div style={{ position: 'absolute', top: '100%', right: 0, marginTop: 4, background: '#1e222d', border: '1px solid #363c4e', borderRadius: 6, padding: 12, minWidth: 200, zIndex: 101 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
                <span style={{ fontSize: 12, color: '#d1d4dc', fontWeight: 600 }}>ATR Bands</span>
                <span onClick={() => setAtrSettingsOpen2(false)} style={{ cursor: 'pointer', color: '#787b86' }}>✕</span>
              </div>
                  
              <div style={{ marginBottom: 8 }}>
                <label style={{ fontSize: 11, color: '#787b86' }}>Period</label>
                <input type="number" min={5} max={100} value={atrPeriod} onChange={e => setAtrPeriod(Number(e.target.value))}
                  style={{ width: '100%', background: '#131722', border: '1px solid #363c4e', color: '#d1d4dc', borderRadius: 4, padding: '4px 6px', marginTop: 2, boxSizing: 'border-box' }} />
              </div>
                  
              <div style={{ marginBottom: 8 }}>
                <label style={{ fontSize: 11, color: '#787b86' }}>Source Upper</label>
                <select value={atrSourceUpper} onChange={e => setAtrSourceUpper(e.target.value as SourceType)}
                  style={{ width: '100%', background: '#131722', border: '1px solid #363c4e', color: '#d1d4dc', borderRadius: 4, padding: '4px 6px', marginTop: 2 }}>
                  <option value="close">Close</option>
                  <option value="high">High</option>
                  <option value="low">Low</option>
                  <option value="hl2">HL2</option>
                  <option value="hlc3">HLC3</option>
                  <option value="ohlc4">OHLC4</option>
                </select>
              </div>
                  
              <div style={{ marginBottom: 8 }}>
                <label style={{ fontSize: 11, color: '#787b86' }}>Source Lower</label>
                <select value={atrSourceLower} onChange={e => setAtrSourceLower(e.target.value as SourceType)}
                  style={{ width: '100%', background: '#131722', border: '1px solid #363c4e', color: '#d1d4dc', borderRadius: 4, padding: '4px 6px', marginTop: 2 }}>
                  <option value="close">Close</option>
                  <option value="high">High</option>
                  <option value="low">Low</option>
                  <option value="hl2">HL2</option>
                  <option value="hlc3">HLC3</option>
                  <option value="ohlc4">OHLC4</option>
                </select>
              </div>
                  
              <div style={{ marginBottom: 8 }}>
                <label style={{ fontSize: 11, color: '#787b86' }}>Mult Upper</label>
                <input type="number" min={0.5} max={10} step={0.1} value={atrMultUpper} onChange={e => setAtrMultUpper(Number(e.target.value))}
                  style={{ width: '100%', background: '#131722', border: '1px solid #363c4e', color: '#d1d4dc', borderRadius: 4, padding: '4px 6px', marginTop: 2, boxSizing: 'border-box' }} />
              </div>
                  
              <div>
                <label style={{ fontSize: 11, color: '#787b86' }}>Mult Lower</label>
                <input type="number" min={0.5} max={10} step={0.1} value={atrMultLower} onChange={e => setAtrMultLower(Number(e.target.value))}
                  style={{ width: '100%', background: '#131722', border: '1px solid #363c4e', color: '#d1d4dc', borderRadius: 4, padding: '4px 6px', marginTop: 2, boxSizing: 'border-box' }} />
              </div>
            </div>
          )}
          {showSqueeze && squeezeSettingsOpen && (
            <div
              style={{
                position: 'absolute',
                top: '100%',
                right: 0,
                marginTop: 4,
                background: '#1e222d',
                border: '1px solid #363c4e',
                borderRadius: 6,
                padding: 12,
                minWidth: 180,
                zIndex: 101
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <span style={{ fontSize: 12, color: '#d1d4dc', fontWeight: 600 }}>Squeeze Settings</span>
                <span
                  onClick={() => setSqueezeSettingsOpen(false)}
                  style={{ cursor: 'pointer', color: '#787b86', fontSize: 16 }}
                >
                  ✕
                </span>
              </div>
          
              <div style={{ marginBottom: 8 }}>
                <label style={{ fontSize: 11, color: '#787b86' }}>Length</label>
                <input
                  type="number"
                  min={5}
                  max={100}
                  value={squeezeLength}
                  onChange={e => setSqueezeLength(Number(e.target.value))}
                  style={{ width: '100%', background: '#131722', border: '1px solid #363c4e', color: '#d1d4dc', borderRadius: 4, padding: '4px 6px', marginTop: 2, boxSizing: 'border-box' }}
                />
              </div>
          
              <div style={{ marginBottom: 8 }}>
                <label style={{ fontSize: 11, color: '#787b86' }}>BB Mult</label>
                <input
                  type="number"
                  min={0.5}
                  max={5}
                  step={0.1}
                  value={squeezeBbMult}
                  onChange={e => setSqueezeBbMult(Number(e.target.value))}
                  style={{ width: '100%', background: '#131722', border: '1px solid #363c4e', color: '#d1d4dc', borderRadius: 4, padding: '4px 6px', marginTop: 2, boxSizing: 'border-box' }}
                />
              </div>
          
              <div>
                <label style={{ fontSize: 11, color: '#787b86' }}>KC Mult</label>
                <input
                  type="number"
                  min={0.5}
                  max={5}
                  step={0.1}
                  value={squeezeKcMult}
                  onChange={e => setSqueezeKcMult(Number(e.target.value))}
                  style={{ width: '100%', background: '#131722', border: '1px solid #363c4e', color: '#d1d4dc', borderRadius: 4, padding: '4px 6px', marginTop: 2, boxSizing: 'border-box' }}
                />
              </div>
            </div>
          )}
          {showRibbons && ribbonSettingsOpen && (
            <div
              style={{
                position: 'absolute',
                top: '100%',
                right: 0,
                marginTop: 4,
                background: '#1e222d',
                border: '1px solid #363c4e',
                borderRadius: 6,
                padding: 12,
                minWidth: 180,
                zIndex: 101
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <span style={{ fontSize: 12, color: '#d1d4dc', fontWeight: 600 }}>Ribbon Settings</span>
                <span
                  onClick={() => setRibbonSettingsOpen(false)}
                  style={{ cursor: 'pointer', color: '#787b86', fontSize: 16 }}
                >
                  ✕
                </span>
              </div>
          
              <div style={{ marginBottom: 8 }}>
                <label style={{ fontSize: 11, color: '#787b86' }}>Length</label>
                <input
                  type="number"
                  min={5}
                  max={100}
                  value={ribbonLength}
                  onChange={e => setRibbonLength(Number(e.target.value))}
                  style={{
                    width: '100%',
                    background: '#131722',
                    border: '1px solid #363c4e',
                    color: '#d1d4dc',
                    borderRadius: 4,
                    padding: '4px 6px',
                    marginTop: 2,
                    boxSizing: 'border-box'
                  }}
                />
              </div>
              
              <div>
                <label style={{ fontSize: 11, color: '#787b86' }}>Multiplier</label>
                <input
                  type="number"
                  min={0.5}
                  max={5}
                  step={0.1}
                  value={ribbonMult}
                  onChange={e => setRibbonMult(Number(e.target.value))}
                  style={{
                    width: '100%',
                    background: '#131722',
                    border: '1px solid #363c4e',
                    color: '#d1d4dc',
                    borderRadius: 4,
                    padding: '4px 6px',
                    marginTop: 2,
                    boxSizing: 'border-box'
                  }}
                />
              </div>
            </div>
          )}
          {showAtrBands && atrSettingsOpen && (
            <div
              style={{
                position: 'absolute',
                top: '100%',
                right: 0,
                marginTop: 4,
                background: '#1e222d',
                border: '1px solid #363c4e',
                borderRadius: 6,
                padding: 12,
                minWidth: 180,
                zIndex: 101
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <span style={{ fontSize: 12, color: '#d1d4dc', fontWeight: 600 }}>ATR Settings</span>
                <span
                  onClick={() => setAtrSettingsOpen(false)}
                  style={{ cursor: 'pointer', color: '#787b86', fontSize: 16, lineHeight: 1 }}
                >
                  ✕
                </span>
              </div>
          
              <div style={{ marginBottom: 8 }}>
                <label style={{ fontSize: 11, color: '#787b86' }}>Length</label>
                <input
                  type="number"
                  min={5}
                  max={100}
                  value={atrBandsLength}
                  onChange={e => setAtrBandsLength(Number(e.target.value))}
                  style={{
                    width: '100%',
                    background: '#131722',
                    border: '1px solid #363c4e',
                    color: '#d1d4dc',
                    borderRadius: 4,
                    padding: '4px 6px',
                    marginTop: 2,
                    boxSizing: 'border-box'
                  }}
                />
              </div>
              
              <div style={{ marginBottom: 8 }}>
                <label style={{ fontSize: 11, color: '#787b86' }}>Multiplier</label>
                <input
                  type="number"
                  min={0.5}
                  max={5}
                  step={0.1}
                  value={atrBandsMult}
                  onChange={e => setAtrBandsMult(Number(e.target.value))}
                  style={{
                    width: '100%',
                    background: '#131722',
                    border: '1px solid #363c4e',
                    color: '#d1d4dc',
                    borderRadius: 4,
                    padding: '4px 6px',
                    marginTop: 2,
                    boxSizing: 'border-box'
                  }}
                />
              </div>
              
              <div>
                <label style={{ fontSize: 11, color: '#787b86' }}>Color</label>
                <input
                  type="color"
                  value={atrColor}
                  onChange={e => setAtrColor(e.target.value)}
                  style={{
                    width: '100%',
                    height: 28,
                    border: 'none',
                    borderRadius: 4,
                    marginTop: 2,
                    cursor: 'pointer'
                  }}
                />
              </div>
            </div>
          )}
        </div>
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