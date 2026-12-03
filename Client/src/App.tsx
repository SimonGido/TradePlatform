import { useRef, useEffect } from 'react'
import type { ISeriesApi } from 'lightweight-charts'
import { Header } from './components/Header'
import { ChartSection } from './components/ChartSection'
import { Sidebar } from './components/Sidebar'
import { SymbolSelect } from './components/SymbolSelect'
import { useChartData } from './hooks/useChartData'
import { useAssets } from './hooks/useAssets'
import './App.css'
import { useIntervals } from './hooks/useIntervals'
import { IntervalSelect } from './components/IntervalSelect'
import { usePersistedState } from './hooks/usePersistedState'

function App() {
  const seriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null)
  const { assets, loading: assetsLoading } = useAssets()
  const { intervals, loading: intervalsLoading } = useIntervals()

  const [symbol, setSymbol] = usePersistedState('symbol', '')
  const [interval, setInterval] = usePersistedState('interval', '5s')
  const [isDark, setIsDark] = usePersistedState('isDark', true)

  useEffect(() => {
    if (assets.length > 0 && symbol === '') {
      setSymbol(assets[0].symbol || '')
    }
  }, [assets, symbol])

  useEffect(() => {
    if (intervals.length > 0 && !intervals.includes(interval)) {
      setInterval(intervals[0])
    }
  }, [intervals, interval])

  useEffect(() => {
    document.documentElement.classList.toggle('light', !isDark)
  }, [isDark])

  const { candles, status, lastPrice } = useChartData(seriesRef, {
    symbol,
    interval
  })
  
  const last = candles[candles.length - 1]

  return (
    <div className="app">
      <Header last={last} status={status} />

      <main className="main">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button
              onClick={() => setIsDark(v => !v)}
              style={{
                background: isDark ? '#363c4e' : '#e0e3eb',
                color: isDark ? '#d1d4dc' : '#131722',
                border: 'none',
                borderRadius: 4,
                padding: '6px 10px',
                fontSize: 14,
                cursor: 'pointer'
              }}
            >
              {isDark ? '🌙' : '☀️'}
            </button>
            <IntervalSelect
              intervals={intervals}
              value={interval}
              onChange={setInterval}
              loading={intervalsLoading}
            />
            <SymbolSelect
              assets={assets}
              value={symbol}
              onChange={setSymbol}
              loading={assetsLoading}
            />
          </div>

          <ChartSection
            candles={candles}
            lastPrice={lastPrice}
            status={status}
            seriesRef={seriesRef}
            isDark={isDark}
          />
        </div>

        <Sidebar last={last} status={status} candlesCount={candles.length} interval={interval} />
      </main>

      <footer className="footer">
        <span>BINODEX © 2026</span>
        <span>POWERED BY LIGHTWEIGHT CHARTS</span>
      </footer>
    </div>
  )
}

export default App