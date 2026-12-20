import { shiftCivilDate } from '../calendar'

export function DiaryDestination({ today, value, future, onChange }: {
  today: string
  value: string
  future: boolean
  onChange: (date: string) => void
}) {
  const tomorrow = shiftCivilDate(today, 1)
  const label = value === today ? 'Hoy' : value === tomorrow ? 'Mañana' : 'Otra fecha'
  return <div className="stack">
    <label className="field">Fecha de destino
      <input type="date" min={today} max={future ? '9999-12-31' : today} value={value}
        onChange={event => onChange(event.target.value)} />
    </label>
    <div className="row">
      <button className="button quiet" type="button" aria-pressed={label === 'Hoy'} onClick={() => onChange(today)}>Hoy</button>
      {future && <button className="button quiet" type="button" aria-pressed={label === 'Mañana'} onClick={() => onChange(tomorrow)}>Mañana</button>}
      {!future && <small className="muted">Activa la planificación en Perfil para elegir días futuros.</small>}
    </div>
  </div>
}
