import type { GraphicCandle, ConnectionStatus } from '../types'
import { normalizeTimestamp } from '../utils/candles'

type Props = {
  last?: GraphicCandle
  status: ConnectionStatus
  candlesCount: number
  interval: string
}

export function Sidebar({ last, status, candlesCount, interval }: Props) {
  return (
    <aside className="sidebar">
      <div className="panel">
        <div className="panel-heading">MARKET OVERVIEW</div>

        <div className="stat">
          <span>Last price</span>
          <strong>{last?.close.toFixed(5) ?? '---'}</strong>
        </div>
        <div className="stat">
          <span>Symbol</span>
          <strong>{last?.symbol ?? '---'}</strong>
        </div>
        <div className="stat">
          <span>Open</span>
          <strong>{last?.open.toFixed(5) ?? '---'}</strong>
        </div>
        <div className="stat">
          <span>High</span>
          <strong>{last?.high.toFixed(5) ?? '---'}</strong>
        </div>
        <div className="stat">
          <span>Low</span>
          <strong>{last?.low.toFixed(5) ?? '---'}</strong>
        </div>
        <div className="stat">
          <span>Close</span>
          <strong>{last?.close.toFixed(5) ?? '---'}</strong>
        </div>
        <div className="stat">
          <span>Timestamp</span>
          <strong>
            {last
              ? new Date(normalizeTimestamp(last.timestamp) * 1000).toLocaleTimeString('sk-SK', {
                  timeZone: 'Europe/Prague'
                })
              : '---'}
          </strong>
        </div>
        <div className="stat">
          <span>Market status</span>
          <strong className={status === 'LIVE' ? 'green' : 'red'}>{status}</strong>
        </div>
      </div>

      <div className="panel">
        <div className="panel-heading">PLATFORM</div>

        <div className="platform-status">
          <span>API CONNECTION</span>
          <span className="green">{status}</span>
        </div>
        <div className="platform-status">
          <span>DATA FEED</span>
          <span className={candlesCount > 0 ? 'green' : 'red'}>
            {candlesCount > 0 ? 'ACTIVE' : 'WAITING'}
          </span>
        </div>
        <div className="platform-status">
          <span>TRANSPORT</span>
          <span className="green">WEBSOCKET</span>
        </div>
        <div className="platform-status">
          <span>INTERVAL</span>
          <span className="green">{interval}</span>
        </div>
      </div>
    </aside>
  )
}