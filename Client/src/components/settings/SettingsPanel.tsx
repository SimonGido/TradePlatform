import { useState, type ReactNode } from 'react'

const panelStyle: React.CSSProperties = {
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
}

const labelStyle: React.CSSProperties = { fontSize: 11, color: '#787b86' }

const inputStyle: React.CSSProperties = {
  width: '100%',
  background: '#131722',
  border: '1px solid #363c4e',
  color: '#d1d4dc',
  borderRadius: 4,
  padding: '4px 6px',
  marginTop: 2,
  boxSizing: 'border-box'
}

export function SettingsPanel({ title, onClose, children }: {
  title: string
  onClose: () => void
  children: ReactNode
}) {
  return (
    <div style={panelStyle}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
        <span style={{ fontSize: 12, color: '#d1d4dc', fontWeight: 600 }}>{title}</span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          style={{ cursor: 'pointer', color: '#787b86', fontSize: 16, background: 'none', border: 'none', padding: 0 }}
        >
          ✕
        </button>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>{children}</div>
    </div>
  )
}

// Number input that only commits values within [min, max] (integers when `step` is omitted),
// so the indicators never receive an empty or out-of-range value while the user is typing.
export function NumberField({ label, value, onChange, min, max, step }: {
  label: string
  value: number
  onChange: (v: number) => void
  min: number
  max: number
  step?: number
}) {
  const [text, setText] = useState(String(value))
  const [syncedValue, setSyncedValue] = useState(value)

  // Show the new value when it is changed from outside (e.g. after a valid edit or reset)
  if (value !== syncedValue) {
    setSyncedValue(value)
    setText(String(value))
  }

  const isValid = (n: number) =>
    Number.isFinite(n) && n >= min && n <= max && (step !== undefined || Number.isInteger(n))

  return (
    <label style={labelStyle}>
      {label}
      <input
        type="number"
        min={min}
        max={max}
        step={step ?? 1}
        value={text}
        onChange={e => {
          setText(e.target.value)
          const n = e.target.valueAsNumber
          if (isValid(n)) onChange(n)
        }}
        onBlur={() => setText(String(value))}
        style={inputStyle}
      />
    </label>
  )
}

export function SelectField<T extends string>({ label, value, options, onChange }: {
  label: string
  value: T
  options: readonly T[]
  onChange: (v: T) => void
}) {
  return (
    <label style={labelStyle}>
      {label}
      <select value={value} onChange={e => onChange(e.target.value as T)} style={inputStyle}>
        {options.map(o => <option key={o} value={o}>{o.toUpperCase()}</option>)}
      </select>
    </label>
  )
}

export function ColorField({ label, value, onChange }: {
  label: string
  value: string
  onChange: (v: string) => void
}) {
  return (
    <label style={labelStyle}>
      {label}
      <input
        type="color"
        value={value}
        onChange={e => onChange(e.target.value)}
        style={{ display: 'block', width: '100%', height: 28, border: 'none', borderRadius: 4, marginTop: 2, cursor: 'pointer' }}
      />
    </label>
  )
}
