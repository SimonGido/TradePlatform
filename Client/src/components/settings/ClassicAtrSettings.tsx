import type { SourceType } from '../../utils/atrBands'

type Props = {
  open: boolean
  onClose: () => void
  period: number
  setPeriod: (v: number) => void
  sourceUpper: SourceType
  setSourceUpper: (v: SourceType) => void
  sourceLower: SourceType
  setSourceLower: (v: SourceType) => void
  multUpper: number
  setMultUpper: (v: number) => void
  multLower: number
  setMultLower: (v: number) => void
}

const sourceOptions: SourceType[] = ['close', 'high', 'low', 'hl2', 'hlc3', 'ohlc4']

export function ClassicAtrSettings({
  open, onClose, period, setPeriod, sourceUpper, setSourceUpper,
  sourceLower, setSourceLower, multUpper, setMultUpper, multLower, setMultLower
}: Props) {
  if (!open) return null

  return (
    <div style={{ position: 'absolute', top: '100%', right: 0, marginTop: 4, background: '#1e222d', border: '1px solid #363c4e', borderRadius: 6, padding: 12, minWidth: 200, zIndex: 101 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
        <span style={{ fontSize: 12, color: '#d1d4dc', fontWeight: 600 }}>ATR Bands</span>
        <span onClick={onClose} style={{ cursor: 'pointer', color: '#787b86' }}>✕</span>
      </div>
      <div style={{ marginBottom: 8 }}>
        <label style={{ fontSize: 11, color: '#787b86' }}>Period</label>
        <input type="number" min={5} max={100} value={period} onChange={e => setPeriod(Number(e.target.value))}
          style={{ width: '100%', background: '#131722', border: '1px solid #363c4e', color: '#d1d4dc', borderRadius: 4, padding: '4px 6px', marginTop: 2, boxSizing: 'border-box' }} />
      </div>
      <div style={{ marginBottom: 8 }}>
        <label style={{ fontSize: 11, color: '#787b86' }}>Source Upper</label>
        <select value={sourceUpper} onChange={e => setSourceUpper(e.target.value as SourceType)}
          style={{ width: '100%', background: '#131722', border: '1px solid #363c4e', color: '#d1d4dc', borderRadius: 4, padding: '4px 6px', marginTop: 2 }}>
          {sourceOptions.map(s => <option key={s} value={s}>{s.toUpperCase()}</option>)}
        </select>
      </div>
      <div style={{ marginBottom: 8 }}>
        <label style={{ fontSize: 11, color: '#787b86' }}>Source Lower</label>
        <select value={sourceLower} onChange={e => setSourceLower(e.target.value as SourceType)}
          style={{ width: '100%', background: '#131722', border: '1px solid #363c4e', color: '#d1d4dc', borderRadius: 4, padding: '4px 6px', marginTop: 2 }}>
          {sourceOptions.map(s => <option key={s} value={s}>{s.toUpperCase()}</option>)}
        </select>
      </div>
      <div style={{ marginBottom: 8 }}>
        <label style={{ fontSize: 11, color: '#787b86' }}>Mult Upper</label>
        <input type="number" min={0.5} max={10} step={0.1} value={multUpper} onChange={e => setMultUpper(Number(e.target.value))}
          style={{ width: '100%', background: '#131722', border: '1px solid #363c4e', color: '#d1d4dc', borderRadius: 4, padding: '4px 6px', marginTop: 2, boxSizing: 'border-box' }} />
      </div>
      <div>
        <label style={{ fontSize: 11, color: '#787b86' }}>Mult Lower</label>
        <input type="number" min={0.5} max={10} step={0.1} value={multLower} onChange={e => setMultLower(Number(e.target.value))}
          style={{ width: '100%', background: '#131722', border: '1px solid #363c4e', color: '#d1d4dc', borderRadius: 4, padding: '4px 6px', marginTop: 2, boxSizing: 'border-box' }} />
      </div>
    </div>
  )
}
