import { useMacroDisplay } from './macroDisplay'
import { NutritionObjective, ProfileItem } from './ProfileMenu'
import { Target, Dumbbell, Pill, CalendarClock, ChevronDown, ChevronRight, Plus } from 'lucide-react'
import { useId, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { dayTypeAdjustment, formatNumber, formatNumberInput, goalStateForDate, habitualDayType, isCivilDate, isDiaryDateEditable, parseMacroNumber, parseNumber, programmedNutritionTargets, searchableName, setDayTypeAdjustment, setGoalPlan, setNutritionForDate, GOAL_TARGET_FIELDS, WEEKDAYS } from '../model'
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
type NutritionMode = 'none' | GoalRule['mode']
type NutritionTiming = 'from' | 'today' | 'tomorrow'
type Profile = { label: string; targets?: Partial<GoalTargets> | null }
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
  const formatMacro = useMacroDisplay()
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
    calories: targets?.calories === undefined ? '' : formatNumberInput(targets.calories),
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

export function GoalPlanning({ data, update, today }: PlanningProps) {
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
    .flatMap(([date, version]) => {
      const byDay = goalStateForDate(data, date).rule?.mode === 'by-day'
      const sections = sectionOrder.filter((section) => {
        if (section === 'dayType' && !byDay) return false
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

  const nutritionSummary = profiles.flatMap(({ label, targets }) => targets?.calories
    ? [`${label} ${formatNumber(targets.calories, 0)} kcal`] : []).join(' · ') || 'Sin meta'
  const days = weekdays.filter((_, index) => trainingDays.includes(WEEKDAYS[index]))
  const weekSummary = !dayType ? 'Sin programación' : !days.length ? 'Descanso toda la semana'
    : days.length === 7 ? 'Entreno todos los días'
    : new Intl.ListFormat('es').format(days.map((day, i) => i ? day.toLowerCase() : day))
  const scheduled = supplements.filter(({ id }) => plan?.supplements[id]).length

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
          <div className="row planning-subheading">
            <h4>Programación habitual</h4>
            <button type="button" className="planning-action" onClick={() => edit(today, 'nutrition')}>{profiles.length ? 'Editar metas' : 'Configurar metas'}</button>
          </div>
          {profiles.length > 0 ? <NutritionSummary profiles={profiles} /> : <p className="muted planning-caption">Sin meta</p>}
          <div className="planning-adjustments">
            <div className="row planning-subheading">
              <h4>Ajustes por fecha</h4>
              <button type="button" className="planning-action" onClick={() => edit(today, 'nutritionAdjustment')}><Plus size={15} aria-hidden="true" />Ajustar un día</button>
            </div>
            <AdjustmentList entries={oneDayGoals} label="Metas de un día" onOpen={(date) => edit(date, 'nutritionAdjustment')} />
          </div>
        </ProfileItem>
        {canScheduleDayType && <ProfileItem title="Entreno y Descanso" icon={Dumbbell} summary={weekSummary}>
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
        </ProfileItem>}
        <ProfileItem title="Suplementos" icon={Pill} summary={scheduled === 1 ? '1 suplemento programado' : scheduled ? `${scheduled} suplementos programados` : 'Sin programación'}>
          <div className="row planning-heading">
            <h3>Programación habitual</h3>
            <button type="button" className="planning-action" aria-label={`${supplements.length ? 'Editar' : 'Configurar'} suplementos`} onClick={() => edit(today, 'supplements')}>{supplements.length ? 'Editar' : 'Configurar'}</button>
          </div>
          {supplements.length > 0 ? <ul className="planning-summary-list">
            {supplements.map(({ id, name, frequency }) => <li className="row" key={id}><span>{name}</span><span className="muted planning-caption">{frequency}</span></li>)}
          </ul> : <p className="muted planning-caption">Añade suplementos y elige cuáles aparecerán como pendientes en el Diario.</p>}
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
    case 'nutrition': return <NutritionEditor {...props} />
    case 'dayTypeAdjustment': return <DayTypeAdjustmentEditor {...props} />
    case 'nutritionAdjustment': return <NutritionEditor {...props} adjustment />
    case 'supplements': return <SupplementEditor {...props} />
  }
}

function SectionDialog({ title, data, update, today, baseDate, onClose, onSaved, readChanges, children, modePicker, timing, requiresByDay = false }: SectionEditorProps & {
  title: string
  modePicker?: ReactNode
  requiresByDay?: boolean
  timing?: { value: NutritionTiming; date: string; canRemove: boolean; onChange: (value: NutritionTiming) => void }
  readChanges: () => PlanningChange | undefined
  children: (onBusy: (busy: boolean) => void) => ReactNode
}) {
  const [from, setFrom] = useState(baseDate)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const date = timing?.date ?? from
  const validDate = timing ? isDiaryDateEditable(date, today)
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
          {modePicker}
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
  const modeHelp = useId()
  const { rule, presets } = goalStateForDate(data, props.baseDate)
  const profiles = profilesFor(rule, presets)
  const [openedToday] = useState(props.today)
  const [timing, setTiming] = useState<NutritionTiming>(() => !adjustment ? 'from' : props.baseDate === props.today ? 'today' : 'tomorrow')
  const todayProfiles: Profile[] = [{ label: 'Meta del día', targets: goalStateForDate(data, openedToday).goal?.targets }]
  const tomorrow = shiftCivilDate(openedToday, 1)
  const tomorrowProfiles: Profile[] = [{ label: 'Meta del día', targets: goalStateForDate(data, tomorrow).goal?.targets }]
  const [drafts, setDrafts] = useState<Record<NutritionTiming, NutritionDraft>>(() => ({
    from: makeNutritionDraft(rule?.mode ?? (profiles.length > 1 ? 'by-day' : 'none'), profiles),
    today: makeNutritionDraft('daily', todayProfiles),
    tomorrow: makeNutritionDraft('daily', tomorrowProfiles),
  }))
  const singleDate = timing === 'from' ? undefined : timing === 'today' ? openedToday : tomorrow
  const previousProfiles = timing === 'from' ? profiles : timing === 'today' ? todayProfiles : tomorrowProfiles
  const draft = drafts[timing]
  const programmed = singleDate && isCivilDate(singleDate) ? programmedNutritionTargets(data, singleDate) : undefined

  function targetField(index: number, field: typeof fields[number]) {
    const { key } = field
    return <NutritionTargetField key={key} field={field} value={draft.values[index][key]} onChange={(value) => {
      setDrafts((current) => {
        const prior = current[timing]
        return { ...current, [timing]: { ...prior,
          values: prior.values.map((profile, position) => position === index ? { ...profile, [key]: value } : profile),
        } }
      })
    }} />
  }

  return (
    <SectionDialog {...props} data={data} title={adjustment ? 'Ajustar calorías y macros' : sectionLabels.nutrition}
      modePicker={!singleDate && <fieldset className="planning-goal-modes">
        <legend>Tipo de meta</legend>
        {([['daily', singleGoalLabel], ['by-day', 'Metas por tipo de día'], ['none', 'Sin meta']] as const).map(([mode, label]) =>
          <label className="planning-goal-mode" key={mode}>
            <input type="radio" name="nutrition-mode" aria-label={label} aria-describedby={mode === 'by-day' ? modeHelp : undefined}
              checked={draft.mode === mode} onChange={() => setDrafts((current) => ({ ...current, from: makeNutritionDraft(mode, profiles) }))} />
            <span>{label}{mode === 'by-day' && <small id={modeHelp} className="muted">Define objetivos distintos para Entreno y Descanso</small>}</span>
          </label>)}
      </fieldset>}
      timing={singleDate ? { value: timing, date: singleDate, canRemove: !!data.nutritionByDate?.[singleDate], onChange: setTiming } : undefined}
      readChanges={() => {
        const nutrition = readNutrition(draft, previousProfiles)
        if (singleDate) return nutrition?.mode === 'daily' ? { nutritionForDate: nutrition.targets } : undefined
        return nutrition === undefined ? undefined : { changes: { nutrition } }
      }}>
      {() => <>
        {singleDate && <p className="row muted planning-caption"><span>Meta programada</span><strong>{programmed ? `${formatNumber(programmed.calories, 0)} kcal` : 'Sin meta'}</strong></p>}
        {draft.mode !== 'none' && <div className="planning-nutrition-fields">
          {draft.values.map((_, index) => {
            const label = singleDate ? 'Meta del día' : draft.mode === 'daily' ? singleGoalLabel : index === 0 ? 'Entreno' : 'Descanso'
            return <fieldset className="nutrition-targets" key={label}><legend>{label}</legend>
              {fields.map(field => targetField(index, field))}
            </fieldset>
          })}
          <small className="muted">Los macros son opcionales.</small>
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
