import { NumberField, SettingsPanel } from './SettingsPanel'

type Props = {
  open: boolean
  onClose: () => void
  length: number
  setLength: (v: number) => void
  bbMult: number
  setBbMult: (v: number) => void
  kcMult: number
  setKcMult: (v: number) => void
}

export function SqueezeSettings({ open, onClose, length, setLength, bbMult, setBbMult, kcMult, setKcMult }: Props) {
  if (!open) return null

  return (
    <SettingsPanel title="Squeeze Settings" onClose={onClose}>
      <NumberField label="Length" min={5} max={100} value={length} onChange={setLength} />
      <NumberField label="BB Mult" min={0.5} max={5} step={0.1} value={bbMult} onChange={setBbMult} />
      <NumberField label="KC Mult" min={0.5} max={5} step={0.1} value={kcMult} onChange={setKcMult} />
    </SettingsPanel>
  )
}
