import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Download, Pencil, Upload } from 'lucide-react'
import { formatMacro, formatNumber, formatNumberInput, NUTRIENT_FIELDS, parseMacroNumber, parseNumber } from '../model'
import type { AppData, GoalKind, GoalTargets, NutrientKey, NutrientLimit, UpdateData } from '../model'
import './goals.css'

interface GoalsProps {
  data: AppData
  update: UpdateData
  date: string
  onExport: () => void
  onRestore: (file: File) => void | Promise<void>
}

const PRESETS: Array<{ key: GoalKind; label: string }> = [
  { key: 'training', label: 'Entreno' },
  { key: 'rest', label: 'Descanso' },
]

const FIELDS: Array<{ key: keyof GoalTargets; label: string; unit: string }> = [
  { key: 'calories', label: 'Energía', unit: 'kcal' },
  { key: 'protein', label: 'Proteínas', unit: 'g' },
  { key: 'carbs', label: 'Carbohidratos', unit: 'g' },
  { key: 'fat', label: 'Grasas', unit: 'g' },
]

const INDICATORS = NUTRIENT_FIELDS.filter(({ key }) => !FIELDS.some((field) => field.key === key))
const DAY = 86_400_000
const shortDate = new Intl.DateTimeFormat('es-CL', { dateStyle: 'medium', timeZone: 'UTC' })
const monthDate = new Intl.DateTimeFormat('es-CL', { month: 'long', year: 'numeric', timeZone: 'UTC' })

type Period = 'week' | 'month' | 'range'
type GoalForm = Record<keyof GoalTargets, string>

const PERIODS: Array<{ key: Period; label: string }> = [
  { key: 'week', label: 'Semana' },
  { key: 'month', label: 'Mes' },
  { key: 'range', label: 'Rango' },
]

function dayMillis(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  const parsed = new Date(`${value}T00:00:00Z`)
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) return null
  return parsed.getTime()
}

function dayKey(millis: number) {
  return new Date(millis).toISOString().slice(0, 10)
}

function resolvePeriod(period: Period, reference: string, from: string, through: string) {
  if (period === 'range') {
    const start = dayMillis(from)
    const end = dayMillis(through)
    if (start === null || end === null || start > end) return null
    return { start, end }
  }

  const stamp = dayMillis(reference)
  if (stamp === null) return null
  const day = new Date(stamp)
  if (period === 'week') {
    const daysSinceMonday = (day.getUTCDay() + 6) % 7
    const start = stamp - daysSinceMonday * DAY
    return { start, end: start + 6 * DAY }
  }

  day.setUTCDate(1)
  const start = day.getTime()
  day.setUTCMonth(day.getUTCMonth() + 1)
  return { start, end: day.getTime() - DAY }
}

function PresetEditor({ kind, targets, onClose, update }: {
  kind: GoalKind
  targets: GoalTargets | null
  onClose: () => void
  update: UpdateData
}) {
  const [values, setValues] = useState<GoalForm>(() => ({
    calories: targets ? formatNumberInput(targets.calories) : '',
    protein: targets ? formatNumberInput(targets.protein) : '',
    carbs: targets ? formatNumberInput(targets.carbs) : '',
    fat: targets ? formatNumberInput(targets.fat) : '',
  }))
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    const calories = parseNumber(values.calories)
    const protein = parseMacroNumber(values.protein, targets?.protein)
    const carbs = parseMacroNumber(values.carbs, targets?.carbs)
    const fat = parseMacroNumber(values.fat, targets?.fat)
    if (calories === null || calories <= 0 || protein === null || protein < 0 || carbs === null || carbs < 0 || fat === null || fat < 0) {
      setError('Ingresa calorías mayores a cero y completa los tres macros con valores desde cero y hasta dos decimales.')
      return
    }

    setError('')
    setSaving(true)
    const saved = await update((current) => ({
      ...current,
      goalPresets: { ...current.goalPresets, [kind]: { calories, protein, carbs, fat } },
    }))
    setSaving(false)
    if (saved) onClose()
  }

  return (
    <form className="goals-editor stack" onSubmit={save} noValidate>
      <div className="goals-fields">
        {FIELDS.map(({ key, label, unit }) => (
          <label className="field" key={key}>
            <span>{label} ({unit})</span>
            <input inputMode="decimal" required value={values[key]} onChange={(event) => {
              setValues((current) => ({ ...current, [key]: event.target.value }))
              setError('')
            }} />
          </label>
        ))}
      </div>
      {error && <p className="goals-error" role="alert">{error}</p>}
      <div className="goals-actions">
        <button type="button" className="button quiet" onClick={onClose} disabled={saving}>Cancelar</button>
        <button className="button primary" type="submit" disabled={saving}>Guardar meta</button>
      </div>
    </form>
  )
}

function GoalPlanner({ data, update, date }: Pick<GoalsProps, 'data' | 'update' | 'date'>) {
  const [period, setPeriod] = useState<Period>('week')
  const [reference, setReference] = useState(date)
  const [from, setFrom] = useState(date)
  const [through, setThrough] = useState(date)
  const [pickedPreset, setPickedPreset] = useState<GoalKind | null>(null)
  const [replaceManual, setReplaceManual] = useState(false)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState('')

  const readyPresets = PRESETS.filter(({ key }) => data.goalPresets[key] !== null)
  const preset = pickedPreset && data.goalPresets[pickedPreset] ? pickedPreset : readyPresets[0]?.key
  const range = resolvePeriod(period, reference, from, through)
  const firstDay = range ? dayKey(range.start) : ''
  const lastDay = range ? dayKey(range.end) : ''
  const dayCount = range ? (range.end - range.start) / DAY + 1 : 0
  const overlapping = Object.entries(data.dailyGoals).filter(([day]) => day >= firstDay && day <= lastDay)
  const manualCount = overlapping.filter(([, goal]) => goal.manual).length
  const applyCount = dayCount - (replaceManual ? 0 : manualCount)

  function resetPlanConfirmation() {
    setReplaceManual(false)
    setNotice('')
  }

  async function apply() {
    if (!range || !preset || saving || applyCount === 0) return
    setNotice('')
    setSaving(true)
    let savedDays = 0
    const saved = await update((current) => {
      const targets = current.goalPresets[preset]
      if (!targets) return current

      const dailyGoals = { ...current.dailyGoals }
      let applied = 0
      for (let stamp = range.start; stamp <= range.end; stamp += DAY) {
        const key = dayKey(stamp)
        if (!replaceManual && dailyGoals[key]?.manual) continue
        dailyGoals[key] = { preset, targets: { ...targets } }
        applied += 1
      }
      savedDays = applied
      return { ...current, dailyGoals }
    })
    setSaving(false)
    if (saved) {
      setReplaceManual(false)
      setNotice(savedDays === 1 ? 'Meta aplicada a 1 día.' : `Meta aplicada a ${formatNumber(savedDays, 0)} días.`)
    }
  }

  return (
    <section className="panel goals-panel stack" aria-labelledby="goals-plan">
      <h2 id="goals-plan">Planificar metas</h2>
      <div className="goals-periods" role="group" aria-label="Tipo de período">
        {PERIODS.map(({ key, label }) => (
          <button key={key} type="button" className="button quiet" aria-pressed={period === key} onClick={() => {
            setPeriod(key)
            resetPlanConfirmation()
          }}>
            {label}
          </button>
        ))}
      </div>
      {period === 'range' ? (
        <div className="goals-fields">
          <label className="field"><span>Desde</span><input type="date" value={from} max={through || undefined} onChange={(event) => {
            setFrom(event.target.value)
            resetPlanConfirmation()
          }} /></label>
          <label className="field"><span>Hasta</span><input type="date" value={through} min={from || undefined} onChange={(event) => {
            setThrough(event.target.value)
            resetPlanConfirmation()
          }} /></label>
        </div>
      ) : (
        <label className="field">
          <span>{period === 'week' ? 'Día de la semana' : 'Día del mes'}</span>
          <input type="date" value={reference} onChange={(event) => {
            setReference(event.target.value)
            resetPlanConfirmation()
          }} />
        </label>
      )}
      {range ? (
        <p className="goals-preview">
          {period === 'month' ? monthDate.format(range.start) : `${shortDate.format(range.start)} — ${shortDate.format(range.end)}`}
          <span>{formatNumber(dayCount, 0)} {dayCount === 1 ? 'día' : 'días'}</span>
        </p>
      ) : <p className="muted goals-note">Elige fechas válidas para el período.</p>}
      <label className="field">
        <span>Meta para el período</span>
        <select value={preset ?? ''} onChange={(event) => {
          const selected = PRESETS.find(({ key }) => key === event.target.value)
          setPickedPreset(selected?.key ?? null)
          resetPlanConfirmation()
        }} disabled={readyPresets.length === 0}>
          {readyPresets.length === 0 && <option value="">Configura una meta primero</option>}
          {readyPresets.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
        </select>
      </label>
      {overlapping.length > 0 && (
        <p className="muted goals-note">
          {overlapping.length === 1 ? 'Un día ya tiene una meta.' : `${formatNumber(overlapping.length, 0)} días ya tienen meta.`}
          {manualCount > 0 && !replaceManual && (manualCount === 1
            ? ' Se conserva el ajuste manual.'
            : ` Se conservan los ${formatNumber(manualCount, 0)} ajustes manuales.`)}
        </p>
      )}
      {manualCount > 0 && (
        <label className="goals-check">
          <input type="checkbox" checked={replaceManual} onChange={(event) => {
            setReplaceManual(event.target.checked)
            setNotice('')
          }} />
          <span>Reemplazar ajustes manuales</span>
        </label>
      )}
      <button className="button primary goals-wide" type="button" onClick={apply} disabled={!range || !preset || saving || applyCount === 0}>
        {applyCount > 0 ? `Aplicar a ${formatNumber(applyCount, 0)} ${applyCount === 1 ? 'día' : 'días'}` : 'Aplicar meta'}
      </button>
      {notice && <p className="goals-note" role="status">{notice}</p>}
    </section>
  )
}

function PersonalWeight({ data, update }: Pick<GoalsProps, 'data' | 'update'>) {
  const [draft, setDraft] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState('')
  const value = draft ?? (data.currentWeightKg === null ? '' : formatNumberInput(data.currentWeightKg))
  const weight = parseNumber(value)
  const invalid = draft !== null && value.trim() !== '' && (weight === null || weight <= 0)

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving || invalid || draft === null) return
    setSaving(true)
    const saved = await update((current) => ({ ...current, currentWeightKg: value.trim() === '' ? null : weight }))
    setSaving(false)
    if (saved) {
      setDraft(null)
      setNotice('Peso actualizado.')
    }
  }

  return (
    <form className="panel goals-panel stack" onSubmit={save} noValidate aria-labelledby="goals-profile">
      <h2 id="goals-profile">Perfil</h2>
      <div className="goals-weight">
        <label className="field"><span>Peso actual (kg) <small>Opcional</small></span>
          <input inputMode="decimal" value={value} onChange={(event) => {
            setDraft(event.target.value)
            setNotice('')
          }} />
        </label>
        <button className="button quiet" type="submit" disabled={saving || invalid || draft === null}>Guardar</button>
      </div>
      {invalid && <p className="goals-error" role="alert">Ingresa un peso mayor a cero o deja el campo vacío.</p>}
      {notice && <p className="goals-note" role="status">{notice}</p>}
    </form>
  )
}

function IndicatorEditor({ indicator, limit, update, onClose }: {
  indicator: (typeof INDICATORS)[number]
  limit?: NutrientLimit
  update: UpdateData
  onClose: () => void
}) {
  const { key, label, unit } = indicator
  const [min, setMin] = useState(() => limit?.min === undefined ? '' : formatNumberInput(limit.min))
  const [max, setMax] = useState(() => limit?.max === undefined ? '' : formatNumberInput(limit.max))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    const lower = min.trim() ? parseNumber(min) : undefined
    const upper = max.trim() ? parseNumber(max) : undefined
    if (lower === null || upper === null || (lower !== undefined && upper !== undefined && lower > upper)) {
      setError('Escribe valores válidos. El mínimo debe ser menor o igual al máximo.')
      return
    }
    setError('')
    setSaving(true)
    const saved = await update((current) => {
      const nutrientLimits = { ...current.nutrientLimits }
      if (lower === undefined && upper === undefined) delete nutrientLimits[key]
      else nutrientLimits[key] = { min: lower, max: upper }
      return { ...current, nutrientLimits }
    })
    if (saved) onClose()
    else setSaving(false)
  }

  return (
    <form className="stack goals-indicator-editor" onSubmit={save} aria-label={`Límites de ${label}`}>
      <div className="goals-indicator-fields">
        <label className="field">Mínimo diario ({unit})<input inputMode="decimal" value={min} onChange={(event) => setMin(event.target.value)} disabled={saving} /></label>
        <label className="field">Máximo diario ({unit})<input inputMode="decimal" value={max} onChange={(event) => setMax(event.target.value)} disabled={saving} /></label>
      </div>
      {error && <p className="goals-error" role="alert">{error}</p>}
      <div className="goals-actions">
        <button className="button quiet" type="button" onClick={onClose} disabled={saving}>Cancelar</button>
        <button className="button primary" type="submit" disabled={saving}>{saving ? 'Guardando…' : 'Guardar límites'}</button>
      </div>
    </form>
  )
}

export function Goals({ data, update, date, onExport, onRestore }: GoalsProps) {
  const [editing, setEditing] = useState<GoalKind | null>(null)
  const [editingIndicator, setEditingIndicator] = useState<NutrientKey | null>(null)
  const upload = useRef<HTMLInputElement>(null)

  function setTracked(key: NutrientKey, enabled: boolean) {
    if (!enabled && editingIndicator === key) setEditingIndicator(null)
    void update((current) => {
      const keys = current.trackedNutrients.filter((tracked) => tracked !== key)
      return { ...current, trackedNutrients: enabled ? [...keys, key] : keys }
    })
  }

  return (
    <div className="goals-page stack">
      <header className="goals-heading">
        <h1>Metas</h1>
        <p className="muted">Calorías y macros por día</p>
      </header>
      <div className="goals-presets stack">
        {PRESETS.map(({ key, label }) => {
          const targets = data.goalPresets[key]
          return (
            <section className="panel goals-panel stack" key={key} aria-labelledby={`goals-preset-${key}`}>
              <div className="row goals-panel-heading">
                <h2 id={`goals-preset-${key}`}>{label}</h2>
                {targets && <strong className="goals-calories">{formatNumber(targets.calories, 2)} kcal</strong>}
              </div>
              {targets && <p className="muted goals-note">Proteínas {formatMacro(targets.protein)} g · Carbos {formatMacro(targets.carbs)} g · Grasas {formatMacro(targets.fat)} g</p>}
              {editing === key ? (
                <PresetEditor kind={key} targets={targets} onClose={() => setEditing(null)} update={update} />
              ) : (
                <button className="button quiet goals-edit" type="button" onClick={() => setEditing(key)} aria-label={`${targets ? 'Editar' : 'Configurar'} meta de ${label.toLowerCase()}`}>
                  <Pencil size={15} aria-hidden="true" /> {targets ? 'Editar meta' : 'Configurar meta'}
                </button>
              )}
            </section>
          )
        })}
      </div>

      <GoalPlanner data={data} update={update} date={date} />
      <PersonalWeight data={data} update={update} />

      <details className="panel goals-panel goals-indicators">
        <summary className="goals-summary">Indicadores nutricionales</summary>
        <p className="muted goals-note">Elige qué datos quieres ver en el Diario. Puedes configurar un mínimo o máximo diario para cada indicador.</p>
        <div className="goals-indicator-list">
          {INDICATORS.map((indicator) => {
            const { key, label } = indicator
            const tracked = data.trackedNutrients.includes(key)
            const limit = data.nutrientLimits?.[key]
            return (
              <div key={key}>
                <div className="row">
                  <label className="goals-check">
                    <input type="checkbox" checked={tracked} onChange={(event) => setTracked(key, event.target.checked)} />
                    <span>{label}</span>
                  </label>
                  {tracked && <button type="button" className="goals-limit-button" aria-label={`Configurar límites de ${label}`} aria-expanded={editingIndicator === key} onClick={() => setEditingIndicator(editingIndicator === key ? null : key)}>
                    {limit ? 'Editar límites' : 'Añadir límites'}
                  </button>}
                </div>
                {tracked && editingIndicator === key && <IndicatorEditor indicator={indicator} limit={limit} update={update} onClose={() => setEditingIndicator(null)} />}
              </div>
            )
          })}
        </div>
      </details>

      <section className="panel goals-panel stack" aria-labelledby="goals-backup">
        <h2 id="goals-backup">Respaldos</h2>
        <p className="muted goals-note">Guarda una copia del catálogo, el diario, las comidas guardadas y las metas en un archivo JSON.</p>
        <div className="goals-actions goals-backup">
          <button className="button quiet" type="button" onClick={onExport}><Download size={16} aria-hidden="true" /> Exportar</button>
          <button className="button quiet" type="button" onClick={() => upload.current?.click()}><Upload size={16} aria-hidden="true" /> Restaurar</button>
        </div>
        <input ref={upload} type="file" accept=".json,application/json" hidden onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (file) void onRestore(file)
        }} />
      </section>
    </div>
  )
}
