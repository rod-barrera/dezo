import { useState } from 'react'
import type { FormEvent } from 'react'
import { civilDateAsUTC } from '../calendar'
import {
  formatNumberInput, goalStateForDate, parseNumber, withCalorieTarget,
  type AppData, type DiaryChange, type DiaryCorrection, type UpdateData,
} from '../model'
import { AppDialog } from './AppDialog'
import './diary-corrections.css'

const dateFormatter = new Intl.DateTimeFormat('es-CL', { dateStyle: 'long', timeZone: 'UTC' })
const historyFormatter = new Intl.DateTimeFormat('es-CL', { dateStyle: 'medium', timeStyle: 'short' })

function Changes({ changes }: { changes: DiaryChange[] }) {
  return <ul className="diary-correction-changes" aria-label="Cambios">
    {changes.map(({ label, before, after }, index) => <li key={`${label}-${index}`}>
      <strong>{label}</strong>
      <dl>
        <div><dt>Antes</dt><dd>{before ?? 'Sin registro'}</dd></div>
        <div><dt>Después</dt><dd>{after ?? 'Quitado'}</dd></div>
      </dl>
    </li>)}
  </ul>
}

export function DiaryCorrectionReview({ date, changes, saving, error, onSave, onContinue, onDiscard }: {
  date: string; changes: DiaryChange[]; saving: boolean; error: string
  onSave: () => void; onContinue: () => void; onDiscard: () => void
}) {
  return <AppDialog title="Revisar cambios" onClose={onContinue} closeDisabled={saving}>
    <div className="stack">
      <time className="muted" dateTime={date}>{dateFormatter.format(civilDateAsUTC(date))}</time>
      <Changes changes={changes} />
      {error && <p className="diary-error" role="alert">{error}</p>}
      <div className="diary-review-actions">
        <button type="button" className="button primary" disabled={saving} onClick={onSave}>{saving ? 'Guardando…' : 'Guardar y bloquear'}</button>
        <button type="button" className="button quiet" disabled={saving} onClick={onContinue}>Seguir editando</button>
        <button type="button" className="button danger-outline" disabled={saving} onClick={onDiscard}>Descartar cambios</button>
      </div>
    </div>
  </AppDialog>
}

export function DiaryCorrectionHistory({ date, history, onClose }: { date: string; history: DiaryCorrection[]; onClose: () => void }) {
  return <AppDialog title="Historial de cambios" onClose={onClose}>
    <div className="stack">
      <time className="muted" dateTime={date}>{dateFormatter.format(civilDateAsUTC(date))}</time>
      {history.map(({ at, changes }, index) => <details className="diary-correction-history" key={`${at}-${index}`} open={index === 0}>
        <summary><time dateTime={at}>{historyFormatter.format(new Date(at))}</time></summary>
        <Changes changes={changes} />
      </details>)}
    </div>
  </AppDialog>
}

export function DiaryCalorieCorrection({ data, date, update, onClose }: {
  data: AppData; date: string; update: UpdateData; onClose: () => void
}) {
  const previous = goalStateForDate(data, date).goal?.targets.calories
  const [value, setValue] = useState(() => previous === undefined ? '' : formatNumberInput(previous))
  const [error, setError] = useState('')

  async function apply(calories: number | null) {
    const saved = await update((current) => withCalorieTarget(current, date, calories))
    if (saved) onClose()
    else setError('No se pudo actualizar el borrador.')
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const calories = parseNumber(value)
    if (calories === null || calories <= 0) { setError('Ingresa una meta de calorías mayor que cero.'); return }
    if (calories === previous) onClose()
    else void apply(calories)
  }

  return <AppDialog title="Editar meta de kcal" onClose={onClose}>
    <form className="stack" onSubmit={submit}>
      <label className="field">Calorías (kcal)<input inputMode="decimal" value={value} onChange={(event) => setValue(event.target.value)} /></label>
      {error && <p className="diary-error" role="alert">{error}</p>}
      <button className="button primary" type="submit">Listo</button>
      {data.caloriesByDate?.[date] !== undefined && <button type="button" className="button quiet" onClick={() => void apply(null)}>Quitar ajuste de kcal</button>}
    </form>
  </AppDialog>
}
