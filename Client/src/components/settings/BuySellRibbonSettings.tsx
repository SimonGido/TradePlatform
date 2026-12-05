import { NumberField, SettingsPanel } from './SettingsPanel'

type Props = {
  open: boolean
  onClose: () => void
  length: number
  setLength: (v: number) => void
  mult: number
  setMult: (v: number) => void
}

export function BuySellRibbonSettings({ open, onClose, length, setLength, mult, setMult }: Props) {
  if (!open) return null

  return (
    <SettingsPanel title="Ribbon Settings" onClose={onClose}>
      <NumberField label="Length" min={5} max={100} value={length} onChange={setLength} />
      <NumberField label="Multiplier" min={0.5} max={5} step={0.1} value={mult} onChange={setMult} />
    </SettingsPanel>
  )
}
