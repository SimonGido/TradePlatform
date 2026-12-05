import { ColorField, NumberField, SettingsPanel } from './SettingsPanel'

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
    <SettingsPanel title="Rolling ATR Bands" onClose={onClose}>
      <NumberField label="Length" min={5} max={100} value={length} onChange={setLength} />
      <NumberField label="Multiplier" min={0.5} max={5} step={0.1} value={mult} onChange={setMult} />
      <ColorField label="Color" value={color} onChange={setColor} />
    </SettingsPanel>
  )
}
