import { useState } from 'react'
import type { FormEvent } from 'react'
import { civilDateAsUTC } from '../calendar'
import {
  formatNumberInput, goalStateForDate, GOAL_TARGET_FIELDS, parseMacroNumber, parseNumber, programmedNutritionTargets, withNutritionOverrides,
  type AppData, type DiaryChange, type GoalTargets, type UpdateData,
} from '../model'
import { scheduledSupplements, withSupplementScheduleForDate } from '../supplements'
import { AppDialog } from './AppDialog'
import { OptionalField } from './OptionalField'
import './diary-corrections.css'

const dateFormatter = new Intl.DateTimeFormat('es-CL', { dateStyle: 'long', timeZone: 'UTC' })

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

export function DiaryGoalCorrection({ data, date, update, onClose }: {
  data: AppData; date: string; update: UpdateData; onClose: () => void
}) {
  const previous = goalStateForDate(data, date).goal?.targets
  const programmed = programmedNutritionTargets(data, date)
  const exact = data.nutritionByDate?.[date]
  const savedOverrides = data.nutritionOverridesByDate?.[date]
  const [edits, setEdits] = useState<Partial<Record<keyof GoalTargets, string | null>>>({})
  const [error, setError] = useState('')
  const [calorieField, ...macroFields] = GOAL_TARGET_FIELDS

  function numberInput(value?: number) {
    return value === undefined ? '' : formatNumberInput(value)
  }

  function targetField({ key, label, unit }: (typeof GOAL_TARGET_FIELDS)[number]) {
    const edit = edits[key]
    const usual = numberInput(programmed?.[key])
    const canReset = edit !== null && (edit === undefined
      ? typeof savedOverrides?.[key] === 'number' || (savedOverrides?.[key] === undefined && !!exact && exact[key] !== programmed?.[key])
      : edit.trim() !== usual)
    return <div className="diary-goal-field" key={key}>
      <label className="field">{label} ({unit})
        <input inputMode="decimal" value={edit === null ? usual : edit ?? numberInput(previous?.[key])} placeholder="Sin meta"
          onChange={(event) => setEdits({ ...edits, [key]: event.target.value })} />
      </label>
      {canReset && <button className="diary-text-button" type="button" aria-label={`Usar meta habitual de ${label.toLocaleLowerCase('es-CL')}`}
        onClick={() => setEdits({ ...edits, [key]: null })}>Usar habitual</button>}
    </div>
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const overrides = { ...savedOverrides }
    for (const { key, label } of GOAL_TARGET_FIELDS) {
      const edit = edits[key]
      if (edit === undefined) continue
      const usual = programmed?.[key]
      const baseline = exact ? exact[key] : usual
      if (edit === null || !edit.trim()) {
        if (usual === baseline) delete overrides[key]
        else overrides[key] = null
        continue
      }
      const value = key === 'calories' ? parseNumber(edit) : parseMacroNumber(edit, previous?.[key])
      if (value === null || (key === 'calories' && value <= 0)) {
        setError(key === 'calories' ? 'Ingresa una meta de calorías mayor que cero.' : `Revisa el valor de ${label.toLocaleLowerCase('es-CL')}. Puedes usar hasta dos decimales.`)
        return
      }
      if (value === baseline) delete overrides[key]
      else overrides[key] = value === usual ? null : value
    }
    if (await update((current) => withNutritionOverrides(current, date, overrides))) onClose()
    else setError('No se pudo actualizar el borrador.')
  }

  return <AppDialog title="Editar meta nutricional" onClose={onClose}>
    <form className="stack" onSubmit={submit}>
      {targetField(calorieField)}
      <OptionalField label="Macros" emptyLabel="Macros">
        <div className="stack">{macroFields.map(targetField)}</div>
      </OptionalField>
      <p className="muted diary-caption">Deja un campo vacío para usar la meta habitual de esa fecha.</p>
      {error && <p className="diary-error" role="alert">{error}</p>}
      <button className="button primary" type="submit">Listo</button>
    </form>
  </AppDialog>
}

export function DiarySupplementCorrection({ data, date, update, onClose }: {
  data: AppData; date: string; update: UpdateData; onClose: () => void
}) {
  const catalog = data.supplements?.catalog ?? []
  const [selected, setSelected] = useState(() => new Set(
    scheduledSupplements(data.supplements, goalStateForDate(data, date).plan, date, data.supplementScheduleByDate?.[date]).map(({ id }) => id),
  ))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    setSaving(true)
    setError('')
    try {
      if (await update((current) => withSupplementScheduleForDate(current, date, [...selected]))) onClose()
      else setError('No se pudo actualizar el borrador. Intenta otra vez.')
    } finally {
      setSaving(false)
    }
  }

  return <AppDialog title="Editar meta de suplementos" onClose={onClose} closeDisabled={saving}>
    {catalog.length ? <form className="stack" onSubmit={submit}>
      <fieldset className="diary-pauta-options" disabled={saving} aria-label="Suplementos previstos para esta fecha">
        {catalog.map(({ id, name }) => <label key={id}>
          <span>{name}</span>
          <input type="checkbox" checked={selected.has(id)} onChange={(event) => {
            const checked = event.target.checked
            setSelected((previous) => {
              const next = new Set(previous)
              if (checked) next.add(id)
              else next.delete(id)
              return next
            })
          }} />
        </label>)}
      </fieldset>
      {error && <p className="diary-error" role="alert">{error}</p>}
      <button className="button primary" type="submit" disabled={saving}>{saving ? 'Aplicando…' : 'Listo'}</button>
    </form> : <p className="muted">Añade suplementos en Perfil para configurar la pauta.</p>}
  </AppDialog>
}
