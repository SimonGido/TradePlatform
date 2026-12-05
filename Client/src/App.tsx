import { useRef, useEffect } from 'react'
import type { ISeriesApi } from 'lightweight-charts'
import { Header } from './components/Header'
import { ChartSection } from './components/ChartSection'
import { Sidebar } from './components/Sidebar'
import { SymbolSelect } from './components/SymbolSelect'
import { IntervalSelect } from './components/IntervalSelect'
import { useChartData } from './hooks/useChartData'
import { useAssets } from './hooks/useAssets'
import { useIntervals } from './hooks/useIntervals'
import { usePersistedState } from './hooks/usePersistedState'
import './App.css'

function App() {
  const seriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null)
  const { assets, loading: assetsLoading } = useAssets()
  const { intervals, loading: intervalsLoading } = useIntervals()

  const [symbol, setSymbol] = usePersistedState('symbol', '')
  const [interval, setChartInterval] = usePersistedState('interval', '5s')
  const [isDark, setIsDark] = usePersistedState('isDark', true)

  // Fall back to the first asset when nothing (or an asset that no longer exists) is selected
  useEffect(() => {
    if (assets.length > 0 && !assets.some(a => a.symbol === symbol)) {
      setSymbol(assets[0].symbol ?? '')
    }
  }, [assets, symbol, setSymbol])

  useEffect(() => {
    if (intervals.length > 0 && !intervals.includes(interval)) {
      setChartInterval(intervals[0])
    }
  }, [intervals, interval, setChartInterval])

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
      <Header symbol={last?.symbol ?? symbol} status={status} />

      <main className="main">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button
              type="button"
              onClick={() => setIsDark(v => !v)}
              title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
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
              onChange={setChartInterval}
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
