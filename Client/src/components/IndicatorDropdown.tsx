import { useEffect, useRef } from 'react'

type Props = {
  open: boolean
  onToggle: () => void
  onClose: () => void
  showRibbons: boolean
  setShowRibbons: (v: boolean) => void
  onRibbonSettings: () => void
  showAtrBands: boolean
  setShowAtrBands: (v: boolean) => void
  onAtrBandsSettings: () => void
  showSqueeze: boolean
  setShowSqueeze: (v: boolean) => void
  onSqueezeSettings: () => void
  showAtr: boolean
  setShowAtr: (v: boolean) => void
  onAtrSettings: () => void
}

export function IndicatorDropdown({
  open, onToggle, onClose,
  showRibbons, setShowRibbons, onRibbonSettings,
  showAtrBands, setShowAtrBands, onAtrBandsSettings,
  showSqueeze, setShowSqueeze, onSqueezeSettings,
  showAtr, setShowAtr, onAtrSettings
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null)

  // Close when clicking outside
  useEffect(() => {
    if (!open) return
    function handleClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        onClose()
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [open, onClose])

  return (
    <div ref={containerRef} style={{ position: 'relative' }}>
      <button
        type="button"
        onClick={onToggle}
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

      {open && (
        <div style={{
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
        }}>
          <IndicatorRow label="Buy/Sell Ribbons" checked={showRibbons} onChange={setShowRibbons} onSettings={onRibbonSettings} />
          <IndicatorRow label="Rolling ATR Bands" checked={showAtrBands} onChange={setShowAtrBands} onSettings={onAtrBandsSettings} />
          <IndicatorRow label="Squeeze Momentum" checked={showSqueeze} onChange={setShowSqueeze} onSettings={onSqueezeSettings} />
          <IndicatorRow label="ATR Bands (Classic)" checked={showAtr} onChange={setShowAtr} onSettings={onAtrSettings} />
        </div>
      )}
    </div>
  )
}

function IndicatorRow({ label, checked, onChange, onSettings }: {
  label: string
  checked: boolean
  onChange: (v: boolean) => void
  onSettings: () => void
}) {
  return (
    <label style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 4px', fontSize: 12, cursor: 'pointer', color: '#d1d4dc' }}>
      <input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} />
      {label}
      {checked && (
        <span
          onClick={e => { e.preventDefault(); e.stopPropagation(); onSettings() }}
          title="Settings"
          style={{ marginLeft: 'auto', cursor: 'pointer', color: '#787b86' }}
        >
          ⚙
        </span>
      )}
    </label>
  )
}
