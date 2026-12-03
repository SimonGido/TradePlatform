import { useState, useMemo, useRef, useEffect } from 'react'
import type { Asset } from '../types'

type Props = {
  assets: Asset[]
  value: string
  onChange: (symbol: string) => void
  loading?: boolean
}

export function SymbolSelect({ assets, value, onChange, loading }: Props) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const containerRef = useRef<HTMLDivElement>(null)

  const selected = assets.find(a => a.symbol === value)

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim()
    if (!q) return assets

    return assets.filter(asset => {
      const label = (asset.label || '').toLowerCase()
      const symbol = (asset.symbol || '').toLowerCase()
      return label.includes(q) || symbol.includes(q)
    })
  }, [assets, search])

  // Zatvor pri kliknutí mimo
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
        setSearch('')
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  if (loading) {
    return <span style={{ color: '#787b86', fontSize: 13 }}>Načítavam...</span>
  }

  const displayLabel = selected
    ? (selected.isOTC ? `${selected.label} (OTC)` : selected.label)
    : 'Vyber symbol'

  return (
    <div ref={containerRef} style={{ position: 'relative', minWidth: 200 }}>
      {/* Trigger */}
      <div
        onClick={() => setOpen(o => !o)}
        style={{
          background: '#1e222d',
          color: '#d1d4dc',
          border: '1px solid #363c4e',
          borderRadius: 4,
          padding: '6px 10px',
          fontSize: 13,
          cursor: 'pointer',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}
      >
        <span>{displayLabel}</span>
        <span style={{ fontSize: 10, opacity: 0.6 }}>▼</span>
      </div>

      {/* Dropdown */}
      {open && (
        <div
          style={{
            position: 'absolute',
            top: '100%',
            left: 0,
            right: 0,
            marginTop: 4,
            background: '#1e222d',
            border: '1px solid #363c4e',
            borderRadius: 4,
            zIndex: 100,
            maxHeight: 280,
            display: 'flex',
            flexDirection: 'column'
          }}
        >
          {/* Search input */}
          <input
            autoFocus
            type="text"
            placeholder="Hľadať symbol..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{
              background: '#131722',
              color: '#d1d4dc',
              border: 'none',
              borderBottom: '1px solid #363c4e',
              padding: '8px 10px',
              fontSize: 13,
              outline: 'none'
            }}
          />

          {/* List */}
          <div style={{ overflowY: 'auto', maxHeight: 230 }}>
            {filtered.length === 0 && (
              <div style={{ padding: '10px', color: '#787b86', fontSize: 12 }}>
                Nič sa nenašlo
              </div>
            )}

            {filtered.map((asset) => {
              const symbol = asset.symbol || ''
              const label = asset.label || symbol
              const displayText = asset.isOTC ? `${label} (OTC)` : label
              const isSelected = symbol === value

              return (
                <div
                  key={symbol}
                  onClick={() => {
                    console.log('CLICKED:', symbol)   // ← pridaj dočasne
                    onChange(symbol)
                    setOpen(false)
                    setSearch('')
                  }}
                  style={{
                    padding: '8px 10px',
                    fontSize: 13,
                    cursor: 'pointer',
                    background: isSelected ? '#252a37' : 'transparent',
                    color: isSelected ? '#26a69a' : '#d1d4dc'
                  }}
                  onMouseEnter={(e) => {
                    if (!isSelected) e.currentTarget.style.background = '#252a37'
                  }}
                  onMouseLeave={(e) => {
                    if (!isSelected) e.currentTarget.style.background = 'transparent'
                  }}
                >
                  {displayText}
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}