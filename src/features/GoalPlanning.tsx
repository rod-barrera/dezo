import { ChevronDown, ChevronRight, Plus } from 'lucide-react'
import { useId, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { canEditNutritionDate, dayTypeAdjustment, formatMacro, formatNumber, formatNumberInput, goalStateForDate, habitualDayType, isCivilDate, parseMacroNumber, parseNumber, programmedNutritionTargets, searchableName, setDayTypeAdjustment, setGoalPlan, setNutritionForDate, WEEKDAYS } from '../model'
import type { AppData, DaySchedule, GoalKind, GoalPlan, GoalRule, GoalTargets, Supplement, UpdateData, Weekday } from '../model'
import { addSupplementToCatalog } from '../supplements'
import { civilDateAsUTC, shiftCivilDate } from '../calendar'
import { AppDialog } from './AppDialog'
import { OptionalField } from './OptionalField'
import './goal-planning.css'

const weekdays = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']
const shortDays = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do']
const shortDate = new Intl.DateTimeFormat('es-CL', { dateStyle: 'medium', timeZone: 'UTC' })
const adjustmentDate = new Intl.DateTimeFormat('es-CL', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
const historyTime = new Intl.DateTimeFormat('es-CL', { dateStyle: 'short', timeStyle: 'short' })
const singleGoalLabel = 'Meta única'
const dayTypeLabels = { training: 'Entreno', rest: 'Descanso' }
const calorieField = { key: 'calories', label: 'Calorías', unit: 'kcal' } as const
const macroFields = [
  { key: 'protein', label: 'Proteínas', unit: 'g' },
  { key: 'carbs', label: 'Carbohidratos', unit: 'g' },
  { key: 'fat', label: 'Grasas', unit: 'g' },
] as const
const fields = [calorieField, ...macroFields]

type PlanningProps = { data: AppData; update: UpdateData; today: string }
type PlanningSection = keyof GoalPlan
type EditorSection = PlanningSection | 'dayTypeAdjustment' | 'nutritionAdjustment'
const sectionLabels = { dayType: 'Entreno y Descanso', nutrition: 'Calorías y macros', supplements: 'Suplementos' }
const sectionNames: Record<PlanningSection, string> = { dayType: 'Entreno', nutrition: 'Alimentación', supplements: 'Suplementos' }
const sectionOrder = ['dayType', 'nutrition', 'supplements'] as const
type NutritionMode = 'none' | GoalRule['mode']
type NutritionTiming = 'from' | 'today' | 'tomorrow' | 'past'
type Profile = { label: string; targets?: GoalTargets | null }
type NutritionDraft = { mode: NutritionMode; values: Record<keyof GoalTargets, string>[] }
type PlanningChange = { changes: Partial<GoalPlan> } | { nutritionForDate: GoalTargets | null }
const oneDayTiming = [
  { value: 'today', label: 'Solo hoy' },
  { value: 'tomorrow', label: 'Solo mañana' },
] as const

function trainingWeek(schedule: GoalPlan['dayType'] | undefined): Weekday[] {
  return WEEKDAYS.filter((day) => (schedule?.mode === 'general' ? schedule.value : schedule?.days[day]) === 'training')
}

function WeekButtons({ label, active, mark, onToggle }: {
  label: string
  active: (day: Weekday) => boolean
  mark: (day: Weekday) => [string, string]
  onToggle: (day: Weekday) => void
}) {
  return (
    <div role="group" aria-label={label} className="planning-week">
      {WEEKDAYS.map((day, index) => {
        const [symbol, description] = mark(day)
        return <button key={day} type="button" aria-pressed={active(day)} aria-label={`${weekdays[index]}, ${description}`} onClick={() => onToggle(day)}>
          <span>{shortDays[index]}</span><strong aria-hidden="true">{symbol}</strong>
        </button>
      })}
    </div>
  )
}

function profilesFor(rule: GoalRule | null | undefined, presets: AppData['goalPresets'] | null): Profile[] {
  if (rule?.mode === 'daily') return [{ label: singleGoalLabel, targets: rule.targets }]
  const values = rule?.presets ?? presets
  return values && (values.training || values.rest)
    ? [{ label: 'Entreno', targets: values.training }, { label: 'Descanso', targets: values.rest }] : []
}

function NutritionSummary({ profiles }: { profiles: Profile[] }) {
  if (!profiles.length) return <p className="muted planning-caption">Sin meta configurada.</p>
  return (
    <table className="planning-targets" aria-label="Metas nutricionales">
      <thead><tr><th scope="col">Meta</th>{profiles.map(({ label }) => <th scope="col" key={label}>{label}</th>)}</tr></thead>
      <tbody>{fields.map(({ key, label, unit }) => <tr key={key}><th scope="row">{label}</th>
        {profiles.map((profile) => {
          const value = profile.targets?.[key]
          return <td key={profile.label}>{value === undefined ? '—' : `${key === 'calories' ? formatNumber(value, 0) : formatMacro(value)} ${unit}`}</td>
        })}
      </tr>)}</tbody>
    </table>
  )
}

function supplementScheduleSummary(schedule?: DaySchedule<true>) {
  if (schedule?.mode === 'general') return 'Todos los días'
  const selected = WEEKDAYS.flatMap((day, index) => schedule?.days[day] ? [index] : [])
  if (!selected.length) return undefined
  if (selected.length === WEEKDAYS.length) return 'Todos los días'
  const end = selected[selected.length - 1]
  return selected.length > 2 && end - selected[0] + 1 === selected.length
    ? `${shortDays[selected[0]]} a ${shortDays[end]}` : selected.map((index) => shortDays[index]).join(' · ')
}

function makeNutritionDraft(mode: NutritionMode, profiles: Profile[]): NutritionDraft {
  const first = profiles[0]?.targets ?? profiles[1]?.targets
  const second = profiles[1] ? profiles[1].targets : first
  const values = (mode === 'by-day' ? [first, second] : [first]).map((targets) => ({
    calories: targets ? formatNumberInput(targets.calories) : '',
    protein: targets?.protein === undefined ? '' : formatNumberInput(targets.protein),
    carbs: targets?.carbs === undefined ? '' : formatNumberInput(targets.carbs),
    fat: targets?.fat === undefined ? '' : formatNumberInput(targets.fat),
  }))
  return { mode, values }
}

function readNutrition(draft: NutritionDraft, previous: Profile[]): GoalRule | null | undefined {
  if (draft.mode === 'none') return null
  const profiles: GoalTargets[] = []
  for (const [index, values] of draft.values.entries()) {
    const calories = parseNumber(values.calories)
    if (calories === null || calories <= 0) return undefined
    const targets: GoalTargets = { calories }
    for (const { key } of macroFields) {
      if (!values[key].trim()) continue
      const original = previous[index]?.targets ?? previous[0]?.targets
      const amount = parseMacroNumber(values[key], original?.[key])
      if (amount === null) return undefined
      targets[key] = amount
    }
    profiles.push(targets)
  }
  return draft.mode === 'daily' ? { mode: 'daily', targets: profiles[0] }
    : { mode: 'by-day', presets: { training: profiles[0], rest: profiles[1] } }
}

function AdjustmentList({ entries, label, onOpen }: {
  entries: { date: string; value: string }[]
  label: string
  onOpen: (date: string) => void
}) {
  if (!entries.length) return <p className="muted planning-caption">Sin ajustes por fecha.</p>
  return <ul className="planning-summary-list" aria-label={label}>
    {entries.map(({ date, value }) => <li key={date}>
      <button className="planning-adjustment-row" type="button" aria-haspopup="dialog" onClick={() => onOpen(date)}>
        <time dateTime={date}>{adjustmentDate.format(civilDateAsUTC(date))}</time>
        <strong>{value}</strong><ChevronRight size={15} aria-hidden="true" />
      </button>
    </li>)}
  </ul>
}

function DayTypeHistory({ changes }: { changes: AppData['dayTypeHistory'] }) {
  const records = Object.entries(changes ?? {}).flatMap(([date, items]) => items.map((item, index) => ({ ...item, date, index })))
    .sort((left, right) => right.at.localeCompare(left.at))
  if (!records.length) return null
  return <details className="planning-history">
    <summary>Historial de cambios</summary>
    <ul className="planning-summary-list" aria-label="Cambios de Entreno y Descanso">
      {records.map(({ date, index, at, before, after, removed }) => <li key={`${date}-${index}`}>
        <time dateTime={date}>{shortDate.format(civilDateAsUTC(date))}</time>
        <span>{removed && 'Ajuste quitado · '}{before ? dayTypeLabels[before] : 'Sin asignar'} → {after ? dayTypeLabels[after] : 'Sin asignar'}</span>
        <time className="muted planning-caption" dateTime={at}>{historyTime.format(new Date(at))}</time>
      </li>)}
    </ul>
  </details>
}

export function GoalPlanning({ data, update, today, requestedDate, onCloseRequest }: PlanningProps & {
  requestedDate: string | null
  onCloseRequest: () => void
}) {
  const [editing, setEditing] = useState<{ date: string; section: EditorSection } | null>(null)
  const [notice, setNotice] = useState('')
  const heading = useId()
  const { plan, rule, presets } = goalStateForDate(data, today)
  const profiles = profilesFor(rule, presets)
  const dayType = plan?.dayType
  const canScheduleDayType = rule?.mode === 'by-day'
  const trainingDays = trainingWeek(dayType)
  const supplements = (data.supplements?.catalog ?? []).map(({ id, name }) => ({
    id, name, frequency: supplementScheduleSummary(plan?.supplements[id]) ?? 'Sin programar',
  }))
  const future = Object.entries(data.goalPlans ?? {}).filter(([date]) => date > today).sort(([left], [right]) => left.localeCompare(right))
  const oneDayGoals = oneDayTiming.flatMap(({ value }) => {
    const date = value === 'today' ? today : shiftCivilDate(today, 1)
    const targets = data.nutritionByDate?.[date]
    return targets ? [{ date, value: `${formatNumber(targets.calories, 0)} kcal` }] : []
  })
  const unlocked = data.diaryPreferences?.unlockedNutritionDate
  const pastDates = new Set(Object.keys(data.nutritionByDate ?? {}).filter((date) => date < today))
  if (unlocked && unlocked < today) pastDates.add(unlocked)
  const pastGoals = [...pastDates].sort().reverse().map((date) => {
    const targets = data.nutritionByDate?.[date]
    const label = targets ? `${formatNumber(targets.calories, 0)} kcal` : 'Ajustar meta'
    return { date, value: date === unlocked ? `${label} · Desbloqueada` : label }
  })
  const activeEditor = requestedDate ? { date: requestedDate, section: 'nutritionAdjustment' as const } : editing
  const dayTypeDates = new Set([...Object.keys(data.dayOverrides ?? {}), ...Object.keys(data.dailyGoals)])
  const oneDayTypes = [...dayTypeDates].filter((date) => date >= today).sort().flatMap((date) => {
    const kind = dayTypeAdjustment(data, date)
    return kind ? [{ date, value: dayTypeLabels[kind] }] : []
  })

  function edit(date: string, section: EditorSection) {
    setNotice('')
    setEditing({ date, section })
  }

  return (
    <section className="stack goal-planning" aria-labelledby={heading}>
      <header className="planning-overview-heading">
        <h2 id={heading}>Metas</h2>
      </header>
      <section className="panel planning-block" aria-label="Entreno y Descanso">
        <h3>Entreno y Descanso</h3>
        <div className="row planning-subheading">
          <h4>Programación habitual</h4>
          <button type="button" className="planning-action" disabled={!canScheduleDayType} onClick={() => edit(today, 'dayType')}>{dayType ? 'Editar pauta' : 'Configurar pauta'}</button>
        </div>
        {!canScheduleDayType ? <p className="muted planning-caption">Disponible con metas por tipo de día.</p> : dayType ? <>
          <ul className="planning-week planning-week-summary" aria-label="Semana habitual">
            {WEEKDAYS.map((day, index) => {
              const training = trainingDays.includes(day)
              return <li key={day} data-training={training} aria-label={`${weekdays[index]}, ${training ? 'Entreno' : 'Descanso'}`}>
                <span>{shortDays[index]}</span><strong>{training ? 'E' : 'D'}</strong>
              </li>
            })}
          </ul>
          <p className="muted planning-caption">E Entreno · D Descanso</p>
        </> : <p className="muted planning-caption">Sin programación.</p>}
        <div className="planning-adjustments">
          <div className="row planning-subheading">
            <h4>Ajustes por fecha</h4>
            <button type="button" className="planning-action" onClick={() => edit(today, 'dayTypeAdjustment')}><Plus size={15} aria-hidden="true" />Ajustar un día</button>
          </div>
          <AdjustmentList entries={oneDayTypes} label="Ajustes de Entreno y Descanso" onOpen={(date) => edit(date, 'dayTypeAdjustment')} />
          <DayTypeHistory changes={data.dayTypeHistory} />
        </div>
      </section>
      <section className="panel planning-block" aria-label="Calorías y macros">
        <h3>Calorías y macros</h3>
        <div className="row planning-subheading">
          <h4>Programación habitual</h4>
          <button type="button" className="planning-action" onClick={() => edit(today, 'nutrition')}>{profiles.length ? 'Editar metas' : 'Configurar metas'}</button>
        </div>
        {profiles.length > 0 ? <NutritionSummary profiles={profiles} /> : <p className="muted planning-caption">Sin meta programada.</p>}
        <div className="planning-adjustments">
          <div className="row planning-subheading">
            <h4>Ajustes por fecha</h4>
            <button type="button" className="planning-action" onClick={() => edit(today, 'nutritionAdjustment')}><Plus size={15} aria-hidden="true" />Ajustar un día</button>
          </div>
          <AdjustmentList entries={oneDayGoals} label="Metas de un día" onOpen={(date) => edit(date, 'nutritionAdjustment')} />
          {pastGoals.length > 0 && <details className="planning-history" open={Boolean(unlocked)}>
            <summary>Metas de días anteriores</summary>
            <AdjustmentList entries={pastGoals} label="Ajustes de metas anteriores" onOpen={(date) => edit(date, 'nutritionAdjustment')} />
          </details>}
        </div>
      </section>
      <section className="panel planning-block" aria-label="Rutina de suplementos">
        <div className="row planning-heading">
          <h3>Suplementos</h3>
          <button type="button" className="planning-action" aria-label={`${supplements.length ? 'Editar' : 'Configurar'} suplementos`} onClick={() => edit(today, 'supplements')}>{supplements.length ? 'Editar' : 'Configurar'}</button>
        </div>
        {supplements.length > 0 ? <ul className="planning-summary-list">
          {supplements.map(({ id, name, frequency }) => <li className="row" key={id}><span>{name}</span><span className="muted planning-caption">{frequency}</span></li>)}
        </ul> : <p className="muted planning-caption">Añade suplementos y elige cuáles aparecerán como pendientes en el Diario.</p>}
      </section>
      {notice && <p className="muted goals-note" role="status">{notice}</p>}
      {future.length > 0 && <section className="panel planning-block" aria-label="Próximas programaciones">
        <div className="row planning-heading"><h3>Próximas programaciones</h3></div>
        <ul className="planning-summary-list">
          {future.map(([date, version]) => {
            const label = shortDate.format(civilDateAsUTC(date))
            const futureRule = goalStateForDate(data, date).rule
            const sections = 'changes' in version ? sectionOrder.filter((section) =>
              version.changes[section] !== undefined || (section === 'dayType' && version.changes.nutrition?.mode === 'by-day'),
            ) : sectionOrder
            return <li className="planning-upcoming" key={date}>
              <time dateTime={date}>{label}</time>
              <div className="planning-upcoming-actions">{sections.map((section) => <button type="button" key={section} className="planning-action" aria-label={`Editar ${sectionLabels[section]} del ${label}`} disabled={section === 'dayType' && futureRule?.mode !== 'by-day'} onClick={() => edit(date, section)}>{sectionNames[section]}</button>)}</div>
            </li>
          })}
        </ul>
      </section>}
      {activeEditor && <PlanningEditor key={`${activeEditor.date}-${activeEditor.section}`} data={data} update={update} today={today} baseDate={activeEditor.date} section={activeEditor.section}
        onClose={() => { setEditing(null); onCloseRequest() }} onSaved={(message) => {
          setEditing(null)
          onCloseRequest()
          setNotice(message)
        }} />}
    </section>
  )
}

type SectionEditorProps = PlanningProps & {
  baseDate: string
  onClose: () => void
  onSaved: (message: string) => void
}

function PlanningEditor({ section, ...props }: SectionEditorProps & { section: EditorSection }) {
  switch (section) {
    case 'dayType': return <DayTypeEditor {...props} />
    case 'nutrition': return <NutritionEditor {...props} />
    case 'dayTypeAdjustment': return <DayTypeAdjustmentEditor {...props} />
    case 'nutritionAdjustment': return <NutritionEditor {...props} adjustment />
    case 'supplements': return <SupplementEditor {...props} />
  }
}

function SectionDialog({ title, data, update, today, baseDate, onClose, onSaved, readChanges, children, timing, requiresByDay = false }: SectionEditorProps & {
  title: string
  requiresByDay?: boolean
  timing?: { value: NutritionTiming; date: string; choosePast: boolean; canRemove: boolean; onChange: (value: NutritionTiming) => void; onChangeDate: (date: string) => void }
  readChanges: () => PlanningChange | undefined
  children: (onBusy: (busy: boolean) => void) => ReactNode
}) {
  const [from, setFrom] = useState(baseDate)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const date = timing?.date ?? from
  const validDate = timing ? (timing.value !== 'past' || date < today) && canEditNutritionDate(data, date, today)
    : isCivilDate(date) && date >= today
  const available = !requiresByDay || (validDate && goalStateForDate(data, date).rule?.mode === 'by-day')

  async function saveChange(change: PlanningChange) {
    if (busy || !validDate || !available) return
    setError('')
    setBusy(true)
    try {
      const saved = await update((current) => {
        if ('nutritionForDate' in change) return setNutritionForDate(current, date, change.nutritionForDate)
        if (requiresByDay && goalStateForDate(current, date).rule?.mode !== 'by-day') {
          throw new Error('La programación semanal requiere metas por tipo de día.')
        }
        return setGoalPlan(current, date, change)
      })
      if (saved) {
        const label = shortDate.format(civilDateAsUTC(date))
        if ('nutritionForDate' in change) onSaved(change.nutritionForDate ? `Meta guardada para el ${label}.` : `Meta del ${label} quitada.`)
        else onSaved(`Programación guardada desde el ${label}.`)
      } else setError('No se pudo guardar. Revisa la fecha e inténtalo otra vez.')
    } finally {
      setBusy(false)
    }
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || !validDate || !available) return
    const change = readChanges()
    if (change) void saveChange(change)
    else setError('Revisa las calorías y los macros. Las calorías deben ser mayores que cero.')
  }

  return (
    <AppDialog title={title} onClose={onClose} closeDisabled={busy} className="planning-dialog">
      <form className="stack planning-form" onSubmit={save} noValidate>
        <fieldset disabled={busy} className="stack planning-fields">
          {timing && <label className="field planning-start">Vigencia<select value={timing.value} onChange={(event) => {
            timing.onChange(event.target.value as NutritionTiming)
            setError('')
          }}>
            {oneDayTiming.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
            {(timing.choosePast || timing.value === 'past') && <option value="past">Fecha anterior</option>}
          </select></label>}
          {timing?.value === 'past' && <label className="field planning-start">Fecha<input type="date" max={shiftCivilDate(today, -1)} value={date}
            readOnly={!timing.choosePast} onChange={(event) => {
              timing.onChangeDate(event.target.value)
              setError('')
            }} /></label>}
          {!timing && <label className="field planning-start">Vigente desde<input type="date" min={today} value={from} aria-invalid={!validDate} onChange={(event) => {
            setFrom(event.target.value)
            setError('')
          }} /></label>}
          {!validDate && <p className="goals-error" role="alert">{timing?.value === 'past'
            ? isCivilDate(date) && date < today ? 'Desbloquea esta fecha en Preferencias del Diario para cambiar la meta.' : 'Elige una fecha anterior a hoy.'
            : timing ? 'Elige Hoy o Mañana.' : 'Elige una fecha desde hoy.'}</p>}
          {validDate && (available ? children(setBusy) : <p className="muted planning-caption">Elige una fecha con metas por tipo de día.</p>)}
        </fieldset>
        {error && <p className="goals-error" role="alert">{error}</p>}
        <button type="submit" className="button primary" disabled={busy || !validDate || !available}>{busy ? 'Guardando…' : 'Guardar'}</button>
        {timing?.canRemove && <button type="button" className="button danger-outline" disabled={busy || !validDate} onClick={() => void saveChange({ nutritionForDate: null })}>Quitar meta del día</button>}
      </form>
    </AppDialog>
  )
}

function DayTypeAdjustmentEditor({ data, update, today, baseDate, onClose, onSaved }: SectionEditorProps) {
  const [date, setDate] = useState(baseDate)
  const [picked, setPicked] = useState<GoalKind>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const validDate = isCivilDate(date) && date >= today
  const habitual = validDate ? habitualDayType(data, date) : undefined
  const adjustment = validDate ? dayTypeAdjustment(data, date) : undefined
  const presets = validDate ? goalStateForDate(data, date).presets : null
  const value = picked ?? adjustment ?? habitual
  const canSave = !!value && !!presets?.[value] && value !== (adjustment ?? habitual)

  async function save(kind: GoalKind | null) {
    if (busy || !validDate) return
    setBusy(true)
    setError('')
    try {
      const saved = await update((current) => setDayTypeAdjustment(current, date, kind))
      if (saved) {
        const label = shortDate.format(civilDateAsUTC(date))
        onSaved(kind ? `Ajuste guardado para el ${label}.` : `Ajuste del ${label} quitado.`)
      } else setError('No se pudo guardar. Revisa la fecha e inténtalo otra vez.')
    } finally {
      setBusy(false)
    }
  }

  return <AppDialog title="Ajustar Entreno o Descanso" onClose={onClose} closeDisabled={busy} className="planning-dialog">
    <form className="stack planning-form" noValidate onSubmit={(event) => {
      event.preventDefault()
      if (canSave && value) void save(value)
    }}>
      <fieldset disabled={busy} className="stack planning-fields">
        <label className="field planning-start">Fecha<input type="date" min={today} value={date} aria-invalid={!validDate} onChange={(event) => {
          setDate(event.target.value)
          setPicked(undefined)
          setError('')
        }} /></label>
        {!validDate ? <p className="goals-error" role="alert">Elige una fecha desde hoy.</p> : <>
          <p className="row muted planning-caption"><span>Programación habitual</span><strong>{habitual ? dayTypeLabels[habitual] : 'Sin programar'}</strong></p>
          {adjustment && <p className="row muted planning-caption"><span>Ajuste actual</span><strong>{dayTypeLabels[adjustment]}</strong></p>}
          {presets?.training || presets?.rest ? <label className="field planning-start">Tipo de día<select value={value ?? ''} onChange={(event) => {
            setPicked(event.target.value as GoalKind)
            setError('')
          }}>
            <option value="" disabled>Elige el tipo de día</option>
            <option value="training" disabled={!presets.training}>Entreno</option>
            <option value="rest" disabled={!presets.rest}>Descanso</option>
          </select></label> : <p className="muted planning-caption">Elige una fecha con metas por tipo de día.</p>}
        </>}
      </fieldset>
      {error && <p className="goals-error" role="alert">{error}</p>}
      <button type="submit" className="button primary" disabled={busy || !canSave}>{busy ? 'Guardando…' : 'Guardar'}</button>
      {adjustment && <button type="button" className="button danger-outline" disabled={busy} onClick={() => void save(null)}>Quitar ajuste</button>}
    </form>
  </AppDialog>
}

function DayTypeEditor({ data, ...props }: SectionEditorProps) {
  const dayType = goalStateForDate(data, props.baseDate).plan?.dayType
  const [weekly, setWeekly] = useState(Boolean(dayType))
  const [trainingDays, setTrainingDays] = useState(() => trainingWeek(dayType))

  return (
    <SectionDialog {...props} data={data} title={sectionLabels.dayType} requiresByDay readChanges={() => ({ changes: {
      dayType: weekly ? {
        mode: 'weekly',
        days: Object.fromEntries(WEEKDAYS.map((day) => [day, trainingDays.includes(day) ? 'training' : 'rest'])),
      } : null,
    } })}>
      {() => <>
        <fieldset className="goals-mode" aria-label="Programación del tipo de día">
          <label className="goals-mode-option">
            <input type="radio" name="day-type-mode" checked={weekly} onChange={() => setWeekly(true)} />
            <span>Semanal</span>
          </label>
          <label className="goals-mode-option">
            <input type="radio" name="day-type-mode" checked={!weekly} onChange={() => setWeekly(false)} />
            <span>Sin programación</span>
          </label>
        </fieldset>
        {weekly && <>
          <WeekButtons label="Entreno y Descanso por día" active={(day) => trainingDays.includes(day)}
            mark={(day) => trainingDays.includes(day) ? ['E', 'Entreno'] : ['D', 'Descanso']}
            onToggle={(day) => setTrainingDays((days) => days.includes(day) ? days.filter((item) => item !== day) : [...days, day])} />
          <p className="muted planning-caption">Marca los días de Entreno. El resto son de Descanso.</p>
        </>}
      </>}
    </SectionDialog>
  )
}

function NutritionEditor({ data, adjustment = false, ...props }: SectionEditorProps & { adjustment?: boolean }) {
  const { rule, presets } = goalStateForDate(data, props.baseDate)
  const profiles = profilesFor(rule, presets)
  const [openedToday] = useState(props.today)
  const [timing, setTiming] = useState<NutritionTiming>(() => !adjustment ? 'from'
    : props.baseDate < props.today ? 'past' : props.baseDate === props.today ? 'today' : 'tomorrow')
  const [pastDate, setPastDate] = useState(() => props.baseDate < props.today ? props.baseDate
    : data.diaryPreferences?.unlockedNutritionDate ?? shiftCivilDate(props.today, -1))
  const todayProfiles: Profile[] = [{ label: 'Meta del día', targets: goalStateForDate(data, openedToday).goal?.targets }]
  const tomorrow = shiftCivilDate(openedToday, 1)
  const tomorrowProfiles: Profile[] = [{ label: 'Meta del día', targets: goalStateForDate(data, tomorrow).goal?.targets }]
  const [drafts, setDrafts] = useState<Record<string, NutritionDraft>>(() => ({
    from: makeNutritionDraft(rule?.mode ?? (profiles.length > 1 ? 'by-day' : 'none'), profiles),
    today: makeNutritionDraft('daily', todayProfiles),
    tomorrow: makeNutritionDraft('daily', tomorrowProfiles),
  }))
  const singleDate = timing === 'from' ? undefined : timing === 'past' ? pastDate : timing === 'today' ? openedToday : tomorrow
  const previousProfiles = timing === 'from' ? profiles : timing === 'today' ? todayProfiles : timing === 'tomorrow' ? tomorrowProfiles
    : [{ label: 'Meta del día', targets: isCivilDate(pastDate) ? goalStateForDate(data, pastDate).goal?.targets : undefined }]
  const draftKey = timing === 'past' ? pastDate : timing
  const draft = drafts[draftKey] ?? makeNutritionDraft('daily', previousProfiles)
  const programmed = singleDate && isCivilDate(singleDate) ? programmedNutritionTargets(data, singleDate) : undefined
  const choosePast = data.diaryPreferences?.lockPastNutrition === false

  function targetField(index: number, { key, label, unit }: typeof fields[number]) {
    return <label className="field" key={key}>{label} ({unit})
      <input inputMode="decimal" value={draft.values[index][key]} onChange={(event) => {
        const value = event.target.value
        setDrafts((current) => {
          const prior = current[draftKey] ?? draft
          return { ...current, [draftKey]: { ...prior,
            values: prior.values.map((profile, position) => position === index ? { ...profile, [key]: value } : profile),
          } }
        })
      }} />
    </label>
  }

  return (
    <SectionDialog {...props} data={data} title={adjustment ? 'Ajustar calorías y macros' : sectionLabels.nutrition}
      timing={singleDate !== undefined ? { value: timing, date: singleDate, canRemove: !!data.nutritionByDate?.[singleDate], choosePast, onChange: setTiming, onChangeDate: setPastDate } : undefined}
      readChanges={() => {
        const nutrition = readNutrition(draft, previousProfiles)
        if (singleDate) return nutrition?.mode === 'daily' ? { nutritionForDate: nutrition.targets } : undefined
        return nutrition === undefined ? undefined : { changes: { nutrition } }
      }}>
      {() => <>
        {singleDate && <p className="row muted planning-caption"><span>Meta programada</span><strong>{programmed ? `${formatNumber(programmed.calories, 0)} kcal` : 'Sin meta'}</strong></p>}
        {!singleDate && <label className="field">Tipo de meta<select value={draft.mode} onChange={(event) => {
          const mode = event.target.value as NutritionMode
          setDrafts((current) => ({ ...current, from: makeNutritionDraft(mode, profiles) }))
        }}>
          <option value="daily">{singleGoalLabel}</option><option value="by-day">Metas por tipo de día</option><option value="none">Sin meta</option>
        </select></label>}
        {draft.mode !== 'none' && <div className="planning-nutrition-fields">
          {draft.values.map((values, index) => {
            const label = singleDate ? 'Meta del día' : draft.mode === 'daily' ? singleGoalLabel : index === 0 ? 'Entreno' : 'Descanso'
            const macroCount = macroFields.filter(({ key }) => values[key].trim()).length
            return <fieldset className="stack" key={label}><legend>{label}</legend>
              {targetField(index, calorieField)}
              <OptionalField label="Macros" emptyLabel="Añadir macros" value={macroCount ? `${macroCount} de ${macroFields.length}` : undefined}>
                <div className="stack planning-macro-fields">{macroFields.map((field) => targetField(index, field))}</div>
              </OptionalField>
            </fieldset>
          })}
        </div>}
      </>}
    </SectionDialog>
  )
}

function SupplementEditor({ data, ...props }: SectionEditorProps) {
  const [supplements, setSupplements] = useState<GoalPlan['supplements']>(() => goalStateForDate(data, props.baseDate).plan?.supplements ?? {})

  return (
    <SectionDialog {...props} data={data} title={sectionLabels.supplements} readChanges={() => ({ changes: { supplements } })}>
      {(onBusy) => <>
        {(data.supplements?.catalog ?? []).map((item) => <SupplementSchedule key={item.id} item={item} schedule={supplements[item.id]} onChange={(schedule) => {
          setSupplements((current) => {
            const next = { ...current }
            if (schedule) next[item.id] = schedule
            else delete next[item.id]
            return next
          })
        }} />)}
        <NewSupplement update={props.update} onBusy={onBusy} />
      </>}
    </SectionDialog>
  )
}

function SupplementSchedule({ item, schedule, onChange }: {
  item: Supplement; schedule?: DaySchedule<true>; onChange: (schedule?: DaySchedule<true>) => void
}) {
  const days = schedule?.mode === 'weekly' ? schedule.days : undefined
  const summary = supplementScheduleSummary(schedule) ?? 'Sin programar'

  return (
    <details className="planning-supplement">
      <summary><strong>{item.name}</strong><span>{summary}</span><ChevronDown size={15} aria-hidden="true" /></summary>
      <div className="stack">
        <label className="field">Frecuencia de {item.name}
          <select value={schedule?.mode ?? ''} onChange={(event) => {
            const mode = event.target.value
            onChange(mode === 'weekly' ? { mode, days: {} } : mode === 'general' ? { mode, value: true } : undefined)
          }}><option value="">Sin programar</option><option value="weekly">Semanal</option><option value="general">Meta general</option></select>
        </label>
        {days && <WeekButtons label={`Días de ${item.name}`} active={(day) => !!days[day]} mark={(day) => days[day] ? ['✓', 'Programado'] : ['·', 'Sin programar']} onToggle={(day) => {
          const next = { ...days }
          if (next[day]) delete next[day]
          else next[day] = true
          onChange({ mode: 'weekly', days: next })
        }} />}
      </div>
    </details>
  )
}

function NewSupplement({ update, onBusy }: { update: UpdateData; onBusy: (busy: boolean) => void }) {
  const [name, setName] = useState<string | null>(null)
  const [error, setError] = useState(false)
  async function add() {
    if (!name || !searchableName(name)) return
    onBusy(true)
    try {
      if (await update((current) => addSupplementToCatalog(current, name))) setName(null)
      else setError(true)
    } finally {
      onBusy(false)
    }
  }
  return name === null ? <button className="planning-action" type="button" onClick={() => { setName(''); setError(false) }}><Plus size={15} aria-hidden="true" />Crear suplemento</button> : (
    <div className="stack planning-new-supplement">
      <label className="field">Nombre del suplemento<input value={name} autoComplete="off" onChange={(event) => setName(event.target.value)} onKeyDown={(event) => {
        if (event.key !== 'Enter') return
        event.preventDefault()
        void add()
      }} /></label>
      {error && <p className="goals-error" role="alert">No se pudo crear el suplemento.</p>}
      <div className="goals-actions"><button className="planning-action" type="button" onClick={() => setName(null)}>Cancelar</button><button className="button quiet" type="button" disabled={!searchableName(name)} onClick={() => void add()}>Crear</button></div>
    </div>
  )
}
