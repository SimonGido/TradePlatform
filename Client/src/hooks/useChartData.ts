import { useEffect, useRef, useState, type RefObject } from 'react'
import type { ISeriesApi } from 'lightweight-charts'
import type { Candle, GraphicCandle, GraphicTick, ConnectionStatus } from '../types'
import {
  isValidCandle,
  isValidTick,
  formatCandle,
  mapHttpCandle,
  normalizeTimestamp,
  getCandleTimestamp,
  intervalToSeconds,
  updateCandleFromTick
} from '../utils/candles'
import { CandleAnimator } from '../utils/candleAnimator'

type UseChartDataOptions = {
  symbol: string
  interval?: string
  limit?: number
}

const MAX_RECONNECT_DELAY = 10000

export function useChartData(
  seriesRef: RefObject<ISeriesApi<'Candlestick'> | null>,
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
    const intervalSeconds = intervalToSeconds(interval)
    const animator = new CandleAnimator(() => seriesRef.current)

    const wsConfig = {
      symbol: symbol.replace('-OTC', ''),
      interval,
      otc: symbol.includes('-OTC')
    }

    function setAll(next: GraphicCandle[]) {
      candlesRef.current = next
      setCandles(next)
      setLastPrice(next.length > 0 ? next[next.length - 1].close : null)
    }

    // Drop data of the previous symbol/interval right away.
    seriesRef.current?.setData([])
    animator.reset(undefined)
    setAll([])

    function scheduleReconnect() {
      if (stopped) return
      reconnectTimer = setTimeout(connect, reconnectDelay)
      reconnectDelay = Math.min(reconnectDelay * 2, MAX_RECONNECT_DELAY)
    }

    function handleTick(event: MessageEvent) {
      let tick: GraphicTick
      try {
        tick = JSON.parse(event.data)
      } catch (error) {
        console.error('Invalid WebSocket message:', error)
        return
      }
      if (!isValidTick(tick)) return

      const series = seriesRef.current
      if (!series) return

      const normalizedTick = { ...tick, timestamp: normalizeTimestamp(tick.timestamp) }
      const all = candlesRef.current
      const last = all[all.length - 1]

      // Ignore late ticks that belong to an already closed candle.
      if (last && getCandleTimestamp(normalizedTick.timestamp, intervalSeconds) < last.timestamp) return

      const updated = updateCandleFromTick(last, normalizedTick, intervalSeconds)
      const next = last && updated.timestamp === last.timestamp
        ? [...all.slice(0, -1), updated]
        : [...all, updated].slice(-limit)

      animator.animateTo(updated)
      setAll(next)
      setStatus('LIVE')
    }

    async function connect() {
      if (stopped) return

      try {
        setStatus('CONNECTING')

        // 1. Historical candles
        const response = await fetch('/api/candles', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ symbol, interval, limit }),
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

        const sorted = history
          .map(c => mapHttpCandle(c, symbol, intervalSeconds))
          .filter(isValidCandle)
          .sort((a, b) => a.timestamp - b.timestamp)

        // Keep the last candle for each timestamp.
        const unique = Array.from(new Map(sorted.map(c => [c.timestamp, c])).values())

        series.setData(unique.map(formatCandle))
        animator.reset(unique[unique.length - 1])
        setAll(unique)
        setStatus(unique.length > 0 ? 'CONNECTING' : 'WAITING FOR DATA')

        // 2. Live ticks (proxied by Vite in dev, same origin otherwise)
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
        socket = new WebSocket(`${protocol}//${window.location.host}/ws/candles`)

        socket.onopen = () => {
          reconnectDelay = 1000
          socket?.send(JSON.stringify(wsConfig))
        }
        socket.onmessage = handleTick
        socket.onerror = () => {
          if (!stopped) setStatus('CONNECTION ERROR')
        }
        socket.onclose = () => {
          if (stopped) return
          setStatus('DISCONNECTED')
          scheduleReconnect()
        }
      } catch (error) {
        if (stopped) return
        console.error('Connection error:', error)
        setStatus('CONNECTION ERROR')
        scheduleReconnect()
      }
    }

    connect()

    return () => {
      stopped = true
      abortController.abort()
      animator.dispose()
      if (reconnectTimer) clearTimeout(reconnectTimer)
      if (socket) {
        socket.onclose = null
        socket.close()
      }
    }
  }, [symbol, interval, limit, seriesRef])

  return { candles, status, lastPrice }
}
