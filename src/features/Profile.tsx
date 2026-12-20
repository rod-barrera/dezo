import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { AppDialog } from './AppDialog'
import { mealHours, supplementHours, planningEnabled, supplementsEnabled } from '../preferences'
import { ProfileItem, Preference } from './ProfileMenu'
import { Download, Upload, SlidersHorizontal, ChartNoAxesColumn, HardDrive } from 'lucide-react'
import { formatNumberInput, NUTRIENT_FIELDS, parseNumber } from '../model'
import type { AppData, DiaryPreferences, NutrientKey, NutrientLimit, UpdateData } from '../model'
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
const groups = [
  ['Visualización', [
    ['macroDecimals','Mostrar decimales en macros'],
    ['mealsExpanded','Comidas desplegadas por defecto'],
    ['showSaved','Mostrar Guardadas en la navegación'],
  ]],
  ['Registro de comidas', [
    ['confirmMeals','Confirmar consumo de comidas'],
    ['showMealTime','Registrar hora de las comidas'],
    ['mealTime','Usar hora actual automáticamente'],
  ]],
  ['Registro de suplementos', [
    ['showSupplementTime','Registrar hora de los suplementos'],
    ['supplementTime','Usar hora actual automáticamente'],
  ]],
  ['Planificación y edición', [
    ['planFuture','Planificar días futuros'],
    ['correctPast','Permitir corregir días anteriores'],
  ]],
  ['Protección', [['lockUsedFoods','Bloquear fichas usadas en días anteriores']]],
] as const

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
  const upload = useRef<HTMLInputElement>(null)

  const checked: DiaryPreferences = {
    lockUsedFoods: true, showSaved: true, ...data.diaryPreferences,
    planFuture: planningEnabled(data, today), showMealTime: mealHours(data), showSupplementTime: supplementHours(data),
  }

  function setDiaryPreference(key: keyof DiaryPreferences, enabled: boolean) {
    void update((current) => ({
      ...current,
      meals: key === 'confirmMeals' && enabled
        ? current.meals.map(meal => meal.date > today ? { ...meal, pending: true } : meal)
        : current.meals,
      diaryPreferences: { ...current.diaryPreferences, [key]: enabled },
    }))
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
      <GoalPlanning data={data} update={update} today={today} />

      <section className="stack profile-options">
        <h2>Configuración</h2>
        <div className="profile-menu">
          <ProfileItem title="Preferencias del Diario" icon={SlidersHorizontal}>
            {groups.map(([heading, options]) => heading === 'Registro de suplementos' && !supplementsEnabled(data) ? null :
              <section key={heading} className="preference-group" aria-label={heading}>
                <h3>{heading}</h3>
                {options.map(([key,label]) => {
                  const automatic = key === 'mealTime' || key === 'supplementTime'
                  if ((key === 'mealTime' && !checked.showMealTime) || (key === 'supplementTime' && !checked.showSupplementTime)) return null
                  return <div key={key} className={automatic ? 'preference-child' : undefined}>
                    <Preference label={label} checked={!!checked[key]} onChange={enabled => setDiaryPreference(key,enabled)} />
                  </div>
                })}
              </section>)}
          </ProfileItem>
          <ProfileItem title="Indicadores nutricionales" icon={ChartNoAxesColumn}>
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
          </ProfileItem>
          <ProfileItem title="Respaldos" icon={HardDrive}>
            {close => <AppDialog title="Respaldos" onClose={close}>
              <div className="stack">
                <p className="muted goals-note">Guarda una copia del catálogo, el diario, las comidas guardadas y las metas en un archivo JSON.</p>
                <div className="goals-actions goals-backup">
                  <button className="button quiet" type="button" onClick={() => { onExport(); close() }}><Download size={16} aria-hidden="true" /> Exportar</button>
                  <button className="button quiet" type="button" onClick={() => upload.current?.click()}><Upload size={16} aria-hidden="true" /> Restaurar</button>
                </div>
                <input ref={upload} type="file" accept=".json,application/json" hidden onChange={(event) => {
                  const file = event.target.files?.[0]
                  event.target.value = ''
                  if (file) { close(); void onRestore(file) }
                }} />
              </div>
            </AppDialog>}
          </ProfileItem>
        </div>
      </section>
    </div>
  )
}
