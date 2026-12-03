type Props = {
  intervals: string[]
  value: string
  onChange: (interval: string) => void
  loading?: boolean
}

export function IntervalSelect({ intervals, value, onChange, loading }: Props) {
  if (loading) {
    return <span style={{ color: '#787b86', fontSize: 13 }}>...</span>
  }

  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      style={{
        background: '#1e222d',
        color: '#d1d4dc',
        border: '1px solid #363c4e',
        borderRadius: 4,
        padding: '6px 10px',
        fontSize: 13,
        outline: 'none',
        cursor: 'pointer',
        minWidth: 80
      }}
    >
      {intervals.map((iv) => (
        <option key={iv} value={iv}>
          {iv}
        </option>
      ))}
    </select>
  )
}