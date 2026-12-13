import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Download, Upload } from 'lucide-react'
import { formatNumberInput, isCivilDate, NUTRIENT_FIELDS, parseNumber, unlockNutritionDate } from '../model'
import type { AppData, DiaryPreferences, NutrientKey, NutrientLimit, UpdateData } from '../model'
import { shiftCivilDate } from '../calendar'
import { AppDialog } from './AppDialog'
import { GoalPlanning } from './GoalPlanning'
import { PersonalProfile } from './PersonalProfile'
import './goals.css'

interface ProfileProps {
  data: AppData
  update: UpdateData
  today: string
  onExport: () => void
  onRestore: (file: File) => void | Promise<void>
}

const INDICATORS = NUTRIENT_FIELDS.filter(({ key }) => !['calories', 'protein', 'carbs', 'fat'].includes(key))
const DIARY_OPTIONS = [
  { key: 'mealsExpanded', label: 'Comidas desplegadas por defecto', defaultValue: false },
  { key: 'mealTime', label: 'Hora automática en comidas', defaultValue: false },
  { key: 'supplementTime', label: 'Hora automática en suplementos', defaultValue: false },
  { key: 'lockPastNutrition', label: 'Bloquear metas de días anteriores', defaultValue: true },
  { key: 'lockUsedFoods', label: 'Bloquear fichas usadas en días anteriores', defaultValue: true },
] as const

function NutritionUnlock({ today, update, onClose, onUnlock }: {
  today: string; update: UpdateData; onClose: () => void; onUnlock: (date: string) => void
}) {
  const yesterday = shiftCivilDate(today, -1)
  const [date, setDate] = useState(yesterday)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const valid = isCivilDate(date) && date < today

  async function unlock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!valid || busy) return
    setBusy(true)
    setError(false)
    try {
      if (await update((current) => unlockNutritionDate(current, date))) onUnlock(date)
      else setError(true)
    } finally {
      setBusy(false)
    }
  }

  return <AppDialog title="Desbloquear una fecha" onClose={onClose} closeDisabled={busy}>
    <form className="stack" onSubmit={unlock}>
      <p className="muted goals-note">Podrás ajustar la meta de calorías y macros de esa fecha. Se volverá a bloquear al guardar.</p>
      <label className="field">Fecha<input type="date" value={date} max={yesterday} disabled={busy} onChange={(event) => setDate(event.target.value)} required /></label>
      {error && <p className="goals-error" role="alert">No se pudo desbloquear la fecha.</p>}
      <button className="button primary" type="submit" disabled={busy || !valid}>Desbloquear y ajustar</button>
    </form>
  </AppDialog>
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

export function Profile({ data, update, today, onExport, onRestore }: ProfileProps) {
  const [editingIndicator, setEditingIndicator] = useState<NutrientKey | null>(null)
  const [unlocking, setUnlocking] = useState(false)
  const [requestedNutritionDate, setRequestedNutritionDate] = useState<string | null>(null)
  const upload = useRef<HTMLInputElement>(null)

  function setDiaryPreference(key: Exclude<keyof DiaryPreferences, 'unlockedNutritionDate'>, enabled: boolean) {
    void update((current) => {
      const diaryPreferences = { ...current.diaryPreferences, [key]: enabled }
      if (key === 'lockPastNutrition') delete diaryPreferences.unlockedNutritionDate
      return { ...current, diaryPreferences }
    })
  }

  function setTracked(key: NutrientKey, enabled: boolean) {
    if (!enabled && editingIndicator === key) setEditingIndicator(null)
    void update((current) => {
      const keys = current.trackedNutrients.filter((tracked) => tracked !== key)
      return { ...current, trackedNutrients: enabled ? [...keys, key] : keys }
    })
  }

  return (
    <div className="profile-page stack">
      <h1>Perfil</h1>
      <PersonalProfile data={data} update={update} />
      <GoalPlanning data={data} update={update} today={today} requestedDate={requestedNutritionDate} onCloseRequest={() => setRequestedNutritionDate(null)} />

      <section className="panel goals-panel stack" aria-labelledby="diary-preferences">
        <h2 id="diary-preferences">Preferencias del Diario</h2>
        <div>
          {DIARY_OPTIONS.map(({ key, label, defaultValue }) => (
            <label className="profile-preference" key={key}>
              <span>{label}</span>
              <input className="visually-hidden" type="checkbox" role="switch" checked={data.diaryPreferences?.[key] ?? defaultValue} onChange={(event) => setDiaryPreference(key, event.target.checked)} />
              <span className="profile-switch-track" aria-hidden="true" />
            </label>
          ))}
          {data.diaryPreferences?.lockPastNutrition !== false && <button type="button" className="planning-action" aria-haspopup="dialog" onClick={() => setUnlocking(true)}>Desbloquear una fecha</button>}
        </div>
      </section>
      {unlocking && <NutritionUnlock today={today} update={update} onClose={() => setUnlocking(false)} onUnlock={(date) => {
        setUnlocking(false)
        setRequestedNutritionDate(date)
      }} />}

      <details className="panel goals-panel goals-indicators">
        <summary className="goals-summary">Indicadores nutricionales</summary>
        <p className="muted goals-note">Elige los nutrientes que quieres seguir y configura un mínimo o máximo diario si lo necesitas.</p>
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
