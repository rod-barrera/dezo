import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Download, Upload } from 'lucide-react'
import { formatNumberInput, NUTRIENT_FIELDS, parseNumber, todayKey } from '../model'
import type { AppData, NutrientKey, NutrientLimit, UpdateData } from '../model'
import { GoalPlanning } from './GoalPlanning'
import { PersonalProfile } from './PersonalProfile'
import './goals.css'

interface GoalsProps {
  data: AppData
  update: UpdateData
  onExport: () => void
  onRestore: (file: File) => void | Promise<void>
}

const INDICATORS = NUTRIENT_FIELDS.filter(({ key }) => !['calories', 'protein', 'carbs', 'fat'].includes(key))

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

export function Goals({ data, update, onExport, onRestore }: GoalsProps) {
  const [editingIndicator, setEditingIndicator] = useState<NutrientKey | null>(null)
  const upload = useRef<HTMLInputElement>(null)
  const today = todayKey()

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
      </header>
      <GoalPlanning data={data} update={update} today={today} />
      <PersonalProfile data={data} update={update} />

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
