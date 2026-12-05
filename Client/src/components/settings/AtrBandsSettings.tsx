type Props = {
  open: boolean
  onClose: () => void
  length: number
  setLength: (v: number) => void
  mult: number
  setMult: (v: number) => void
  color: string
  setColor: (v: string) => void
}

export function AtrBandsSettings({ open, onClose, length, setLength, mult, setMult, color, setColor }: Props) {
  if (!open) return null

  return (
    <div style={{ position: 'absolute', top: '100%', right: 0, marginTop: 4, background: '#1e222d', border: '1px solid #363c4e', borderRadius: 6, padding: 12, minWidth: 180, zIndex: 101 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
        <span style={{ fontSize: 12, color: '#d1d4dc', fontWeight: 600 }}>ATR Settings</span>
        <span onClick={onClose} style={{ cursor: 'pointer', color: '#787b86', fontSize: 16 }}>✕</span>
      </div>
      <div style={{ marginBottom: 8 }}>
        <label style={{ fontSize: 11, color: '#787b86' }}>Length</label>
        <input type="number" min={5} max={100} value={length} onChange={e => setLength(Number(e.target.value))}
          style={{ width: '100%', background: '#131722', border: '1px solid #363c4e', color: '#d1d4dc', borderRadius: 4, padding: '4px 6px', marginTop: 2, boxSizing: 'border-box' }} />
      </div>
      <div style={{ marginBottom: 8 }}>
        <label style={{ fontSize: 11, color: '#787b86' }}>Multiplier</label>
        <input type="number" min={0.5} max={5} step={0.1} value={mult} onChange={e => setMult(Number(e.target.value))}
          style={{ width: '100%', background: '#131722', border: '1px solid #363c4e', color: '#d1d4dc', borderRadius: 4, padding: '4px 6px', marginTop: 2, boxSizing: 'border-box' }} />
      </div>
      <div>
        <label style={{ fontSize: 11, color: '#787b86' }}>Color</label>
        <input type="color" value={color} onChange={e => setColor(e.target.value)}
          style={{ width: '100%', height: 28, border: 'none', borderRadius: 4, marginTop: 2, cursor: 'pointer' }} />
      </div>
    </div>
  )
}
