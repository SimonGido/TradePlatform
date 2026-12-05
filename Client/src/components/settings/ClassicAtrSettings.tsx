import { SOURCE_TYPES, type SourceType } from '../../utils/atrBands'
import { NumberField, SelectField, SettingsPanel } from './SettingsPanel'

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

export function ClassicAtrSettings({
  open, onClose, period, setPeriod, sourceUpper, setSourceUpper,
  sourceLower, setSourceLower, multUpper, setMultUpper, multLower, setMultLower
}: Props) {
  if (!open) return null

  return (
    <SettingsPanel title="ATR Bands (Classic)" onClose={onClose}>
      <NumberField label="Period" min={5} max={100} value={period} onChange={setPeriod} />
      <SelectField label="Source Upper" value={sourceUpper} options={SOURCE_TYPES} onChange={setSourceUpper} />
      <SelectField label="Source Lower" value={sourceLower} options={SOURCE_TYPES} onChange={setSourceLower} />
      <NumberField label="Mult Upper" min={0.5} max={10} step={0.1} value={multUpper} onChange={setMultUpper} />
      <NumberField label="Mult Lower" min={0.5} max={10} step={0.1} value={multLower} onChange={setMultLower} />
    </SettingsPanel>
  )
}
