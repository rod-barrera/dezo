import { useState } from 'react'
import type { FormEvent } from 'react'
import { civilDateAsUTC } from '../calendar'
import { dayTypeLabels, targetFields } from '../diaryCorrection'
import {
  dayTypeAdjustment, formatNumberInput, goalStateForDate, habitualDayType, parseMacroNumber, parseNumber, sameGoalTargets,
  withDayTypeAdjustment, withNutritionTarget, type AppData, type DiaryChange, type DiaryCorrection, type GoalKind, type GoalTargets, type UpdateData,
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

type EditorProps = { data: AppData; date: string; update: UpdateData; onClose: () => void }

export function DiaryDayTypeCorrection({ data, date, update, onClose }: EditorProps) {
  const [type, setType] = useState<GoalKind | ''>(dayTypeAdjustment(data, date) ?? '')
  const [error, setError] = useState(false)
  const habitual = habitualDayType(data, date)

  async function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (await update((current) => withDayTypeAdjustment(current, date, type || null))) onClose()
    else setError(true)
  }

  return <AppDialog title="Editar Entreno o Descanso" onClose={onClose}>
    <form className="stack" onSubmit={apply}>
      <label className="field">Tipo de día<select value={type} onChange={(event) => setType(event.target.value as GoalKind | '')}>
        <option value="">{habitual ? `Según la pauta · ${dayTypeLabels[habitual]}` : 'Según la pauta · Sin asignar'}</option>
        <option value="training">Entreno</option>
        <option value="rest">Descanso</option>
      </select></label>
      {error && <p className="diary-error" role="alert">No se pudo actualizar el borrador.</p>}
      <button className="button primary" type="submit">Listo</button>
    </form>
  </AppDialog>
}

export function DiaryNutritionCorrection({ data, date, update, onClose }: EditorProps) {
  const previous = goalStateForDate(data, date).goal?.targets
  const [values, setValues] = useState(() => Object.fromEntries(targetFields.map(({ key }) => [key,
    previous?.[key] === undefined ? '' : formatNumberInput(previous[key]),
  ])))
  const [error, setError] = useState('')

  async function apply(targets: GoalTargets | null) {
    const saved = await update((current) => withNutritionTarget(current, date, targets))
    if (saved) onClose()
    else setError('No se pudo actualizar el borrador.')
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const calories = parseNumber(values.calories)
    if (calories === null || calories <= 0) { setError('Ingresa una meta de calorías mayor que cero.'); return }
    const targets: GoalTargets = { calories }
    for (const key of ['protein', 'carbs', 'fat'] as const) {
      if (!values[key].trim()) continue
      const value = parseMacroNumber(values[key], previous?.[key])
      if (value === null) { setError('Revisa los macros. Puedes usar hasta dos decimales.'); return }
      targets[key] = value
    }
    if (previous && sameGoalTargets(targets, previous)) onClose()
    else void apply(targets)
  }

  return <AppDialog title="Editar meta de calorías y macros" onClose={onClose}>
    <form className="stack" onSubmit={submit}>
      {targetFields.map(({ key, label, unit }) => <label key={key} className="field">{label} ({unit})
        <input inputMode="decimal" value={values[key]} onChange={(event) => setValues({ ...values, [key]: event.target.value })} />
      </label>)}
      {error && <p className="diary-error" role="alert">{error}</p>}
      <button className="button primary" type="submit">Listo</button>
      {data.nutritionByDate?.[date] && <button type="button" className="button quiet" onClick={() => void apply(null)}>Volver a la meta programada</button>}
    </form>
  </AppDialog>
}
