import { shiftCivilDate } from '../calendar'
import { isDiaryDateEditable } from '../model'

export function DiaryDestination({ today, value, onChange }: {
  today: string
  value: string
  onChange: (date: string) => void
}) {
  const valid = isDiaryDateEditable(value, today)

  return (
    <label className="field">Fecha de destino
      <select value={valid ? value : ''} onChange={(event) => onChange(event.target.value)}>
        {!valid && <option value="" disabled>Elige una fecha</option>}
        <option value={today}>Hoy</option>
        <option value={shiftCivilDate(today, 1)}>Mañana</option>
      </select>
    </label>
  )
}
