import { useEffect, useRef, useState } from 'react'
import type { ISeriesApi, CandlestickData, Time } from 'lightweight-charts'
import type { Candle, GraphicCandle, GraphicTick, ConnectionStatus } from '../types'
import {
  isValidCandle,
  isValidTick,
  formatCandle,
  mapHttpCandle,
  normalizeTimestamp,
  getCandleTimestamp
} from '../utils/candles'

type UseChartDataOptions = {
  symbol: string
  interval?: string
  limit?: number
}

function intervalToSeconds(interval: string): number {
  const map: Record<string, number> = {
      '5s': 5,
      '15s': 15,
      '30s': 30,
      '1m': 60,
      '2m': 120,
      '3m': 180,
      '5m': 300,
      '10m': 600,
      '15m': 900,
      '30m': 1800,
      '1h': 3600,
      '4h': 14400,
      '1d': 86400
  }
  return map[interval] ?? 5
}

export function useChartData(
  seriesRef: React.MutableRefObject<ISeriesApi<'Candlestick'> | null>,
  { symbol, interval = '5s', limit = 5000 }: UseChartDataOptions
) {
  const candlesRef = useRef<GraphicCandle[]>([])

  const [candles, setCandles] = useState<GraphicCandle[]>([])
  const [status, setStatus] = useState<ConnectionStatus>('CONNECTING')
  const [lastPrice, setLastPrice] = useState<number | null>(null)

  useEffect(() => {
    if (!symbol) return

    let socket: WebSocket | null = null
    let reconnectTimer: ReturnType<typeof setTimeout> | undefined
    let reconnectDelay = 1000
    let stopped = false
    const abortController = new AbortController()

    const httpConfig = {
      symbol,
      interval,
      limit
    }

    const wsConfig = {
      symbol: symbol.replace('-OTC', ''),
      interval,
      otc: symbol.includes('-OTC')
    }

    async function connect() {
      if (stopped) return

      try {
        setStatus('CONNECTING')

        // 1. Vyžiadať nové historické candles
        const response = await fetch('/api/candles', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(httpConfig),
          cache: 'no-store',
          signal: abortController.signal
        })

        if (!response.ok) {
          throw new Error(`Backend HTTP error: ${response.status}`)
        }

        const history: Candle[] = await response.json()
        if (stopped) return

        const series = seriesRef.current
        if (!series) return
        const intervalSeconds = intervalToSeconds(interval)
        const mappedHistory = history
          .map(c => mapHttpCandle(c, symbol, intervalSeconds))
          .filter(isValidCandle)
          .sort((a, b) => a.timestamp - b.timestamp)

        const uniqueHistory = Array.from(
          new Map(mappedHistory.map(c => [c.timestamp, c])).values()
        )

        const formatted: CandlestickData<Time>[] = uniqueHistory.map(formatCandle)

        if (formatted.length > 0) {
          series.setData(formatted)
          candlesRef.current = uniqueHistory
          setCandles(uniqueHistory)
          setLastPrice(uniqueHistory[uniqueHistory.length - 1].close)
          setStatus('CONNECTING')
        } else {
          series.setData([])
          candlesRef.current = []
          setCandles([])
          setLastPrice(null)
          setStatus('WAITING FOR DATA')
        }

        if (stopped) return

        // 2. Pripojiť nový WebSocket a subscribnúť nový symbol
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
        socket = new WebSocket(`${protocol}//${window.location.hostname}:5000/ws/candles`)

        socket.onopen = () => {
          reconnectDelay = 1000
          socket?.send(JSON.stringify(wsConfig))
          setStatus('CONNECTING')
        }

        socket.onmessage = (event) => {
          
        try {
          const tick: GraphicTick = JSON.parse(event.data)
          if (!isValidTick(tick)) return

          const currentSeries = seriesRef.current
          if (!currentSeries) return

          const normalizedTick: GraphicTick = {
            ...tick,
            timestamp: normalizeTimestamp(tick.timestamp)
          }
        
          const intervalSeconds = intervalToSeconds(interval)
          const candleTime = getCandleTimestamp(normalizedTick.timestamp, intervalSeconds)
          const price = normalizedTick.price
        
          const all = candlesRef.current
          const last = all[all.length - 1]
        
          let updatedCandle: GraphicCandle
        
          if (!last || candleTime > last.timestamp) {
            // Nová sviečka
            const open = last ? last.close : price
            updatedCandle = {
              symbol: normalizedTick.symbol,
              timestamp: candleTime,
              open,
              high: Math.max(open, price),
              low: Math.min(open, price),
              close: price
            }
            candlesRef.current = [...all, updatedCandle].slice(-1000)
          } else {
            // Update poslednej
            updatedCandle = {
              symbol: last.symbol,
              timestamp: last.timestamp,
              open: last.open,
              high: Math.max(last.high, price),
              low: Math.min(last.low, price),
              close: price
            }
            candlesRef.current = [...all.slice(0, -1), updatedCandle]
        }

    currentSeries.update(formatCandle(updatedCandle))
    setCandles([...candlesRef.current])
    setLastPrice(price)
    setStatus('LIVE')

  } catch (error) {
    console.error('Invalid WebSocket message:', error)
  }
        }

        socket.onerror = () => setStatus('CONNECTION ERROR')

        socket.onclose = () => {
          if (stopped) return
          setStatus('DISCONNECTED')
          reconnectTimer = setTimeout(connect, reconnectDelay)
          reconnectDelay = Math.min(reconnectDelay * 2, 10000)
        }
      } catch (error) {
        console.error('Connection error:', error)
        if (stopped) return
        setStatus('CONNECTION ERROR')
        reconnectTimer = setTimeout(connect, reconnectDelay)
        reconnectDelay = Math.min(reconnectDelay * 2, 10000)
      }
    }

    connect()

    return () => {
      stopped = true
      if (reconnectTimer) clearTimeout(reconnectTimer)
      socket?.close()
    }
  }, [symbol, interval, limit, seriesRef])

  return { candles, status, lastPrice }
}