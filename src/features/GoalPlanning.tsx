import { useMacroDisplay } from './macroDisplay'
import { nutritionEnabled, classificationEnabled, supplementsEnabled } from '../preferences'
import { Preference, NutritionObjective, ProfileItem } from './ProfileMenu'
import { Target, Dumbbell, Pill, CalendarClock, Pencil, ChevronRight, Plus } from 'lucide-react'
import { useId, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { dayTypeAdjustment, formatNumber, formatNumberInput, goalStateForDate, habitualDayType, isCivilDate, isNutritionAdjustmentDate, parseMacroNumber, parseNumber, programmedNutritionTargets, searchableName, setDayTypeAdjustment, setGoalPlan, setNutritionForDate, GOAL_TARGET_FIELDS, WEEKDAYS } from '../model'
import type { AppData, DaySchedule, GoalKind, GoalPlan, GoalRule, GoalTargets, Supplement, UpdateData, Weekday } from '../model'
import { addSupplementToCatalog } from '../supplements'
import { civilDateAsUTC, shiftCivilDate } from '../calendar'
import { AppDialog } from './AppDialog'
import { NutritionTargetField } from './NutritionTargetField'
import './goal-planning.css'

const weekdays = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']
const shortDays = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do']
const shortDate = new Intl.DateTimeFormat('es-CL', { dateStyle: 'medium', timeZone: 'UTC' })
const adjustmentDate = new Intl.DateTimeFormat('es-CL', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
const singleGoalLabel = 'Meta única'
const dayTypeLabels = { training: 'Entreno', rest: 'Descanso' }
const fields = GOAL_TARGET_FIELDS
const macroFields = fields.slice(1)

type PlanningProps = { data: AppData; update: UpdateData; today: string }
type PlanningSection = keyof GoalPlan
type EditorSection = PlanningSection | 'dayTypeAdjustment' | 'nutritionAdjustment'
const sectionLabels = { dayType: 'Entreno y Descanso', nutrition: 'Calorías y macros', supplements: 'Suplementos' }
const sectionNames: Record<PlanningSection, string> = { dayType: 'Entreno', nutrition: 'Alimentación', supplements: 'Suplementos' }
const sectionOrder = ['nutrition', 'dayType', 'supplements'] as const
type NutritionMode = GoalRule['mode']
type NutritionTiming = 'today' | 'tomorrow'
type Profile = { label: string; targets?: Partial<GoalTargets> | null }
type NutritionDraft = Record<keyof GoalTargets, string>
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

function NutritionSummary({ profiles, open }: { profiles: Profile[]; open: (index: number) => void }) {
  const formatMacro = useMacroDisplay()
  return (
    <table className="planning-targets" aria-label="Metas nutricionales">
      <thead><tr><th scope="col">Meta</th>{profiles.map(({ label }, i) => <th scope="col" key={label}>
        <button type="button" className="target-edit" aria-label={`Editar ${label}`} onClick={() => open(i)}>{label}<Pencil size={14} aria-hidden /></button>
      </th>)}</tr></thead>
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

function makeNutritionDraft(targets?: Profile['targets']): NutritionDraft {
  const value = (key: keyof GoalTargets) => targets?.[key] === undefined ? '' : formatNumberInput(targets[key])
  return { calories: value('calories'), protein: value('protein'), carbs: value('carbs'), fat: value('fat') }
}

function readNutrition(draft: NutritionDraft, previous?: Profile['targets']): GoalTargets | undefined {
  const calories = parseNumber(draft.calories)
  if (calories === null || calories <= 0) return
  const targets: GoalTargets = { calories }
  for (const { key } of macroFields) {
    if (!draft[key].trim()) continue
    const amount = parseMacroNumber(draft[key], previous?.[key])
    if (amount === null) return
    targets[key] = amount
  }
  return targets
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

export function GoalPlanning({ data, update, today }: PlanningProps) {
  const [editing, setEditing] = useState<{ date: string; section: EditorSection } | null>(null)
  const [notice, setNotice] = useState('')
  const heading = useId()
  const { plan, rule, presets } = goalStateForDate(data, today)
  const profiles = profilesFor(rule, presets)
  const dayType = plan?.dayType
  const nutrition = nutritionEnabled(data)
  const types = classificationEnabled(data, today)
  const tracking = supplementsEnabled(data)
  function toggle(key: 'useNutrition' | 'useDayType' | 'trackSupplements', value: boolean) {
    void update(current => ({ ...current, diaryPreferences: { ...current.diaryPreferences, [key]: value } }))
  }
  const canScheduleDayType = nutrition && rule?.mode === 'by-day'
  const trainingDays = trainingWeek(dayType)
  const supplements = (data.supplements?.catalog ?? []).map(({ id, name }) => ({
    id, name, frequency: supplementScheduleSummary(plan?.supplements[id]),
  }))
  const future = Object.entries(data.goalPlans ?? {}).filter(([date]) => date > today).sort(([left], [right]) => left.localeCompare(right))
    .flatMap(([date, version]) => {
      const byDay = goalStateForDate(data, date).rule?.mode === 'by-day'
      const sections = sectionOrder.filter((section) => {
        if (section === 'supplements' ? !tracking : !nutrition) return false
        if (section === 'dayType' && (!byDay || data.diaryPreferences?.useDayType === false)) return false
        if (!('changes' in version)) return true
        return version.changes[section] !== undefined || (section === 'dayType' && version.changes.nutrition?.mode === 'by-day')
      })
      return sections.length ? [{ date, sections }] : []
    })
  const oneDayGoals = oneDayTiming.flatMap(({ value }) => {
    const date = value === 'today' ? today : shiftCivilDate(today, 1)
    const targets = data.nutritionByDate?.[date]
    return targets ? [{ date, value: `${formatNumber(targets.calories, 0)} kcal` }] : []
  })
  const dayTypeDates = new Set([...Object.keys(data.dayOverrides ?? {}), ...Object.keys(data.dailyGoals)])
  const oneDayTypes = [...dayTypeDates].filter((date) => date >= today).sort().flatMap((date) => {
    const kind = dayTypeAdjustment(data, date)
    return kind && goalStateForDate(data, date).rule?.mode === 'by-day' ? [{ date, value: dayTypeLabels[kind] }] : []
  })

  const nutritionSummary = !nutrition ? 'Desactivado' : profiles.length === 2 ? 'Por tipo de día' : profiles.length ? singleGoalLabel : 'Sin configurar'
  const weekSummary = dayType ? 'Semanal' : 'Sin programación'
  const scheduled = supplements.filter(({ frequency }) => frequency !== undefined).length

  function edit(date: string, section: EditorSection) {
    setNotice('')
    setEditing({ date, section })
  }

  return (
    <section className="stack goal-planning" aria-labelledby={heading}>
      <header className="planning-overview-heading">
        <h2 id={heading}>Metas</h2>
      </header>
      <div className="profile-menu">
        <NutritionObjective data={data} update={update} />
        <ProfileItem title="Calorías y macros" icon={Target} summary={nutritionSummary}>
          <Preference label="Usar metas nutricionales" checked={nutrition} onChange={value => toggle('useNutrition', value)} />
          {nutrition && <>
          <NutritionPanel data={data} update={update} today={today} baseDate={today} />
          <div className="planning-adjustments">
            <div className="row planning-subheading">
              <h4>Ajustes por fecha</h4>
              <button type="button" className="planning-action" onClick={() => edit(today, 'nutritionAdjustment')}><Plus size={15} aria-hidden="true" />Ajustar un día</button>
            </div>
            <AdjustmentList entries={oneDayGoals} label="Metas de un día" onOpen={(date) => edit(date, 'nutritionAdjustment')} />
          </div>
          </>}
        </ProfileItem>
        <ProfileItem title="Entreno y Descanso" icon={Dumbbell} locked={!canScheduleDayType}
          summary={!canScheduleDayType ? 'Requiere metas por tipo de día' : types ? weekSummary : 'Desactivado'}>
          <Preference label="Usar Entreno y Descanso" checked={types} onChange={value => toggle('useDayType', value)} />
          {types && <>
          <div className="row planning-subheading">
            <h4>Programación habitual</h4>
            <button type="button" className="planning-action" onClick={() => edit(today, 'dayType')}>{dayType ? 'Editar pauta' : 'Configurar pauta'}</button>
          </div>
          {dayType ? <>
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
          </div>
          </>}
        </ProfileItem>
        <ProfileItem title="Suplementos" icon={Pill} summary={!tracking ? 'Desactivado' : scheduled ? `${scheduled} programado${scheduled === 1 ? '' : 's'}` : 'Sin programación'}>
          <Preference label="Usar suplementos" checked={tracking} onChange={value => toggle('trackSupplements', value)} />
          {tracking && <SupplementList data={data} update={update} today={today} baseDate={today} />}
        </ProfileItem>
        {future.length > 0 && <ProfileItem title="Próximas programaciones" icon={CalendarClock}
          summary={`Desde el ${shortDate.format(civilDateAsUTC(future[0].date))}`}>
          <ul className="planning-summary-list">
            {future.map(({ date, sections }) => {
              const label = shortDate.format(civilDateAsUTC(date))
              return <li className="planning-upcoming" key={date}>
                <time dateTime={date}>{label}</time>
                <div className="planning-upcoming-actions">{sections.map((section) => <button type="button" key={section} className="planning-action" aria-label={`Editar ${sectionLabels[section]} del ${label}`} onClick={() => edit(date, section)}>{sectionNames[section]}</button>)}</div>
              </li>
            })}
          </ul>
        </ProfileItem>}
      </div>
      {notice && <p className="muted goals-note" role="status">{notice}</p>}
      {editing && <PlanningEditor key={`${editing.date}-${editing.section}`} data={data} update={update} today={today} baseDate={editing.date} section={editing.section}
        onClose={() => setEditing(null)} onSaved={(message) => {
          setEditing(null)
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
    case 'nutrition': return <AppDialog title={sectionLabels.nutrition} onClose={props.onClose}><NutritionPanel {...props} /></AppDialog>
    case 'dayTypeAdjustment': return <DayTypeAdjustmentEditor {...props} />
    case 'nutritionAdjustment': return <NutritionEditor {...props} />
    case 'supplements': return <AppDialog title={sectionLabels.supplements} onClose={props.onClose}><SupplementList {...props} /></AppDialog>
  }
}

function SectionDialog({ title, data, update, today, baseDate, onClose, onSaved, readChanges, children, timing, requiresByDay = false }: SectionEditorProps & {
  title: string
  requiresByDay?: boolean
  timing?: { value: NutritionTiming; date: string; canRemove: boolean; onChange: (value: NutritionTiming) => void }
  readChanges: () => PlanningChange | undefined
  children: () => ReactNode
}) {
  const [from, setFrom] = useState(baseDate)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const date = timing?.date ?? from
  const validDate = timing ? isNutritionAdjustmentDate(date, today)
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
          </select></label>}
          {!timing && <label className="field planning-start">Vigente desde<input type="date" min={today} value={from} aria-invalid={!validDate} onChange={(event) => {
            setFrom(event.target.value)
            setError('')
          }} /></label>}
          {!validDate && <p className="goals-error" role="alert">{timing ? 'Elige Hoy o Mañana.' : 'Elige una fecha desde hoy.'}</p>}
          {validDate && (available ? children() : <p className="muted planning-caption">Elige una fecha con metas por tipo de día.</p>)}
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
  const [weekly, setWeekly] = useState(dayType !== null)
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

type PanelProps = PlanningProps & { baseDate: string }

function NutritionPanel({ data, today, update, baseDate }: PanelProps) {
  const [date, setDate] = useState(baseDate)
  return <div className="stack">
    <label className="field planning-start">Vigente desde<input type="date" min={today} value={date} onChange={event => setDate(event.target.value)} /></label>
    {isCivilDate(date) && date >= today
      ? <TargetTable key={date} data={data} update={update} date={date} />
      : <p role="alert">Elige una fecha desde hoy.</p>}
  </div>
}

function TargetTable({ data, update, date }: Pick<PlanningProps, 'data' | 'update'> & { date: string }) {
  const { rule, presets } = goalStateForDate(data, date)
  const profiles = profilesFor(rule, presets)
  const [mode, setMode] = useState<NutritionMode>(profiles.length === 2 ? 'by-day' : 'daily')
  const [index, setIndex] = useState<number | null>(null)
  const [staged, setStaged] = useState<Profile[]>()
  const shown = staged ?? (mode === 'daily'
    ? [profiles.length === 1 ? profiles[0] : { label: singleGoalLabel }]
    : profiles.length === 2 ? profiles : [{ label: 'Entreno' }, { label: 'Descanso' }])

  async function save(i: number, targets: GoalTargets) {
    const next = shown.map((item, n) => n === i ? { ...item, targets } : item)
    if (next.some(p => !p.targets?.calories)) {
      setStaged(next)
      setIndex(null)
      return true
    }
    const nutrition: GoalRule = mode === 'daily' ? { mode, targets } : { mode, presets: {
      training: next[0].targets as GoalTargets, rest: next[1].targets as GoalTargets,
    } }
    const saved = await update(current => {
      if (JSON.stringify(goalStateForDate(current,date).rule) !== JSON.stringify(rule)) throw Error('Las metas cambiaron. Vuelve a abrir la tabla.')
      return setGoalPlan(current, date, { changes: { nutrition } })
    })
    if (saved) {
      setStaged(undefined)
      setIndex(null)
    }
    return saved
  }
  return <>
    <fieldset className="goals-mode" aria-label="Tipo de meta">
      {(['daily','by-day'] as const).map(value => <label className="goals-mode-option" key={value}>
        <input type="radio" name="nutrition-mode" checked={mode === value} onChange={() => { setMode(value); setStaged(undefined) }} />
        <span>{value === 'daily' ? singleGoalLabel : 'Por tipo de día'}</span>
      </label>)}
    </fieldset>
    <NutritionSummary profiles={shown} open={setIndex} />
    {staged ? <small role="status">Completa {staged.find(p => !p.targets?.calories)?.label} para guardar ambas metas. Cerrar o cambiar de fecha o modo descarta el borrador.</small>
      : !shown[0].targets && <small className="muted">Usa el lápiz para definir {mode === 'daily' ? 'tu meta' : 'ambas metas'}.</small>}
    {index !== null && <ColumnEditor profile={shown[index]} close={() => setIndex(null)} save={targets => save(index, targets)} />}
  </>
}

function ColumnEditor({ profile, close, save }: { profile: Profile; close: () => void; save: (targets: GoalTargets) => Promise<boolean> }) {
  const [draft,setDraft] = useState(() => makeNutritionDraft(profile.targets))
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  return <AppDialog title={`Editar ${profile.label}`} onClose={close} closeDisabled={busy}>
    <form className="stack" noValidate onSubmit={async event => {
      event.preventDefault()
      const result = readNutrition(draft, profile.targets)
      if (!result) return setError('Revisa los macros y escribe calorías mayores que cero.')
      setBusy(true)
      if (!await save(result)) { setError('No se pudo guardar la meta.'); setBusy(false) }
    }}>
      <fieldset className="nutrition-targets" disabled={busy}>
        {fields.map(field => <NutritionTargetField key={field.key} field={field} value={draft[field.key]}
          onChange={value => setDraft({ ...draft, [field.key]: value })} />)}
      </fieldset>
      <small className="muted">Los macros son opcionales.</small>
      {error && <p role="alert">{error}</p>}
      <button className="button primary" disabled={busy}>Guardar {profile.label}</button>
    </form>
  </AppDialog>
}

function NutritionEditor({ data, ...props }: SectionEditorProps) {
  const [today] = useState(props.today)
  const tomorrow = shiftCivilDate(today, 1)
  const [timing, setTiming] = useState<NutritionTiming>(props.baseDate === today ? 'today' : 'tomorrow')
  const date = timing === 'today' ? today : tomorrow
  const targets = (day: string) => goalStateForDate(data, day).goal?.targets
  const [drafts, setDrafts] = useState(() => ({
    today: makeNutritionDraft(targets(today)), tomorrow: makeNutritionDraft(targets(tomorrow)),
  }))
  const programmed = programmedNutritionTargets(data,date)
  const draft = drafts[timing]
  return <SectionDialog {...props} data={data} title="Ajustar calorías y macros"
    timing={{ value: timing, date, canRemove: !!data.nutritionByDate?.[date], onChange: setTiming }}
    readChanges={() => {
      const nutrition = readNutrition(draft, targets(date))
      return nutrition ? { nutritionForDate: nutrition } : undefined
    }}>
    {() => <>
      <p className="row muted planning-caption"><span>Meta programada</span><strong>{programmed ? `${formatNumber(programmed.calories, 0)} kcal` : 'Sin meta'}</strong></p>
      <fieldset className="nutrition-targets"><legend>Meta del día</legend>
        {fields.map(field => <NutritionTargetField key={field.key} field={field} value={draft[field.key]}
          onChange={value => setDrafts({ ...drafts, [timing]: { ...draft, [field.key]: value } })} />)}
      </fieldset>
      <small className="muted">Los macros son opcionales.</small>
    </>}
  </SectionDialog>
}

function SupplementList(props: PanelProps) {
  const [editing,setEditing] = useState<Supplement | 'new'>()
  const catalog = props.data.supplements?.catalog ?? []
  const schedules = goalStateForDate(props.data, props.baseDate).plan?.supplements
  return <div className="stack">
    {catalog.length ? <ul className="planning-summary-list">
      {catalog.map(item => <li key={item.id}>
        <button type="button" className="planning-adjustment-row" onClick={() => setEditing(item)}>
          <span>{item.name}</span><small>{supplementScheduleSummary(schedules?.[item.id]) ?? 'Sin programación'}</small><ChevronRight size={15} aria-hidden />
        </button>
      </li>)}
    </ul> : <p className="muted planning-caption">Añade tu primer suplemento para registrarlo en el Diario.</p>}
    <button className="planning-action" type="button" onClick={() => setEditing('new')}><Plus size={16} aria-hidden />Añadir suplemento</button>
    {editing && <SupplementForm {...props} item={editing === 'new' ? undefined : editing} close={() => setEditing(undefined)} />}
  </div>
}

function SupplementForm({ data, update, today, baseDate, item, close }: PanelProps & { item?: Supplement; close: () => void }) {
  const [name,setName] = useState('')
  const [from,setFrom] = useState(baseDate)
  const initial = item && goalStateForDate(data,baseDate).plan?.supplements[item.id]
  const [frequency,setFrequency] = useState(initial?.mode ?? (item ? '' : 'general'))
  const [selected,setSelected] = useState(() => WEEKDAYS.filter(day => initial?.mode === 'weekly' && initial.days[day]))
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  const valid = isCivilDate(from) && from >= today && (item || searchableName(name)) && (frequency !== 'weekly' || selected.length > 0)
  async function save(event: FormEvent) {
    event.preventDefault()
    if (busy || !valid) return
    if (!item && data.supplements?.catalog.some(entry => searchableName(entry.name) === searchableName(name))) {
      setError('Ya existe un suplemento con ese nombre.')
      return
    }
    setBusy(true)
    const ok = await update(current => {
      const next = item ? current : addSupplementToCatalog(current,name)
      if (!item && next === current) throw Error('Ya existe ese suplemento.')
      const id = item?.id ?? next.supplements!.catalog.at(-1)!.id
      const supplements = { ...goalStateForDate(next,from).plan?.supplements }
      if (frequency === 'general') supplements[id] = { mode: 'general', value: true }
      else if (frequency === 'weekly') supplements[id] = { mode: 'weekly', days: Object.fromEntries(selected.map(day => [day,true])) }
      else delete supplements[id]
      return setGoalPlan(next,from,{ changes: { supplements } })
    })
    if (ok) close()
    else {
      setError('No se pudo guardar. Comprueba el nombre y la fecha.')
      setBusy(false)
    }
  }
  return <AppDialog title={item?.name ?? 'Nuevo suplemento'} onClose={close} closeDisabled={busy}>
    <form className="stack" onSubmit={save}>
      <fieldset className="stack planning-fields" disabled={busy}>
        {!item && <label className="field">Nombre del suplemento<input value={name} onChange={event => setName(event.target.value)} /></label>}
        <label className="field">Frecuencia<select value={frequency} onChange={event => setFrequency(event.target.value)}>
          <option value="general">Todos los días</option><option value="weekly">Días específicos</option><option value="">Sin programación</option>
        </select></label>
        {frequency === 'weekly' && <WeekButtons label="Días de toma" active={day => selected.includes(day)}
          mark={day => selected.includes(day) ? ['✓', 'Programado'] : ['·', 'Sin programar']}
          onToggle={day => setSelected(days => days.includes(day) ? days.filter(d => d !== day) : [...days,day])} />}
        <label className="field planning-start">Vigente desde<input type="date" min={today} value={from} onChange={event => setFrom(event.target.value)} /></label>
      </fieldset>
      {error && <p role="alert">{error}</p>}
      <button className="button primary" disabled={busy || !valid}>Guardar suplemento</button>
    </form>
  </AppDialog>
}
