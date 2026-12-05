import type { ConnectionStatus } from '../types'

type Props = {
  symbol: string
  status: ConnectionStatus
}

export function Header({ symbol, status }: Props) {
  return (
    <header className="header">
      <div className="brand">
        <span className="brand-icon">B</span>
        <span>BINODEX</span>
        <span className="live-label">TERMINAL</span>
      </div>

      <div className="market">
        <span className="market-name">{symbol || '---'}</span>
        <span className="market-type">FOREX</span>
      </div>

      <div className="connection">
        <span className={`dot ${status === 'LIVE' ? 'active' : ''}`} />
        {status}
      </div>
    </header>
  )
}