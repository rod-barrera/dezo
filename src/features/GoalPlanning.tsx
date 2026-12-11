import { ChevronDown, Plus } from 'lucide-react'
import { useId, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { formatMacro, formatNumber, formatNumberInput, goalStateForDate, isCivilDate, parseMacroNumber, parseNumber, searchableName, setGoalPlan, WEEKDAYS } from '../model'
import type { AppData, DaySchedule, GoalKind, GoalPlan, GoalRule, GoalTargets, Supplement, UpdateData, Weekday } from '../model'
import { addSupplementToCatalog } from '../supplements'
import { civilDateAsUTC } from '../calendar'
import { AppDialog } from './AppDialog'
import './goal-planning.css'

const weekdays = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']
const shortDays = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do']
const shortDate = new Intl.DateTimeFormat('es-CL', { dateStyle: 'medium', timeZone: 'UTC' })
const singleGoalLabel = 'Meta única'
const fields = [
  { key: 'calories', label: 'Calorías', unit: 'kcal' },
  { key: 'protein', label: 'Proteínas', unit: 'g' },
  { key: 'carbs', label: 'Carbohidratos', unit: 'g' },
  { key: 'fat', label: 'Grasas', unit: 'g' },
] as const

type PlanningProps = { data: AppData; update: UpdateData; today: string }
type PlanningSection = keyof GoalPlan
const sectionLabels = { dayType: 'Entreno y Descanso', nutrition: 'Calorías y macros', supplements: 'Suplementos' }
const sectionNames: Record<PlanningSection, string> = { dayType: 'Entreno', nutrition: 'Alimentación', supplements: 'Suplementos' }
const sectionOrder = ['dayType', 'nutrition', 'supplements'] as const
type NutritionMode = 'none' | GoalRule['mode']
type Profile = { label: string; targets?: GoalTargets | null }
type NutritionDraft = { mode: NutritionMode; values: Record<keyof GoalTargets, string>[] }

function defaultWeek(): DaySchedule<GoalKind> {
  return { mode: 'weekly', days: { mon: 'training', tue: 'training', wed: 'training', thu: 'training', fri: 'training', sat: 'rest', sun: 'rest' } }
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
    for (const { key } of fields) {
      if (key === 'calories' || !values[key].trim()) continue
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

export function GoalPlanning({ data, update, today }: PlanningProps) {
  const [editing, setEditing] = useState<{ date: string; section: PlanningSection } | null>(null)
  const [notice, setNotice] = useState('')
  const heading = useId()
  const { plan, rule, presets } = goalStateForDate(data, today)
  const profiles = profilesFor(rule, presets)
  const dayType = plan?.dayType
  const supplements = (data.supplements?.catalog ?? []).flatMap(({ id, name }) => {
    const frequency = supplementScheduleSummary(plan?.supplements[id])
    return frequency ? [{ id, name, frequency }] : []
  })
  const configured = Boolean(dayType || profiles.length || supplements.length)
  const future = Object.entries(data.goalPlans ?? {}).filter(([date]) => date > today).sort(([left], [right]) => left.localeCompare(right))

  function edit(date: string, section: PlanningSection) {
    setNotice('')
    setEditing({ date, section })
  }

  return (
    <section className="stack goal-planning" aria-labelledby={heading}>
      <header className="planning-overview-heading">
        <h2 id={heading}>{configured ? 'Programación actual' : 'Configura tus metas'}</h2>
      </header>
      <section className="panel planning-block" aria-label="Entreno y Descanso">
        <div className="row planning-heading">
          <h3>Entreno y Descanso</h3>
          <button type="button" className="planning-action" aria-label={`${dayType ? 'Editar' : 'Configurar'} entreno y descanso`} onClick={() => edit(today, 'dayType')}>{dayType ? 'Editar' : 'Configurar'}</button>
        </div>
        {dayType?.mode === 'weekly' ? <>
          <ul className="planning-week planning-week-summary" aria-label="Semana habitual">
            {WEEKDAYS.map((day, index) => {
              const kind = dayType.days[day]
              const description = kind === 'training' ? 'Entreno' : kind === 'rest' ? 'Descanso' : 'Sin asignar'
              return <li key={day} data-training={kind === 'training'} aria-label={`${weekdays[index]}, ${description}`}>
                <span>{shortDays[index]}</span><strong>{kind === 'training' ? 'E' : kind === 'rest' ? 'D' : '—'}</strong>
              </li>
            })}
          </ul>
          <p className="muted planning-caption">E Entreno · D Descanso</p>
        </> : <p className="muted planning-caption">{dayType ? `${dayType.value === 'training' ? 'Entreno' : 'Descanso'} todos los días` : 'Elige tus días de entreno y descanso.'}</p>}
      </section>
      <section className="panel planning-block" aria-label="Calorías y macros">
        <div className="row planning-heading">
          <h3>Calorías y macros</h3>
          <button type="button" className="planning-action" aria-label={`${profiles.length ? 'Editar' : 'Configurar'} calorías y macros`} onClick={() => edit(today, 'nutrition')}>{profiles.length ? 'Editar' : 'Configurar'}</button>
        </div>
        {profiles.length > 0 ? <NutritionSummary profiles={profiles} /> : <p className="muted planning-caption">Elige una meta para todos los días o una para cada tipo de día.</p>}
      </section>
      <section className="panel planning-block" aria-label="Rutina de suplementos">
        <div className="row planning-heading">
          <h3>Suplementos</h3>
          <button type="button" className="planning-action" aria-label={`${supplements.length ? 'Editar' : 'Configurar'} suplementos`} onClick={() => edit(today, 'supplements')}>{supplements.length ? 'Editar' : 'Configurar'}</button>
        </div>
        {supplements.length > 0 ? <ul className="planning-summary-list">
          {supplements.map(({ id, name, frequency }) => <li className="row" key={id}><span>{name}</span><span className="muted planning-caption">{frequency}</span></li>)}
        </ul> : <p className="muted planning-caption">Programa qué suplementos aparecerán como pendientes en el Diario.</p>}
      </section>
      {notice && <p className="muted goals-note" role="status">{notice}</p>}
      {future.length > 0 && <section className="panel planning-block" aria-label="Próximas programaciones">
        <div className="row planning-heading"><h3>Próximas programaciones</h3></div>
        <ul className="planning-summary-list">
          {future.map(([date, version]) => {
            const label = shortDate.format(civilDateAsUTC(date))
            const sections = 'changes' in version ? sectionOrder.filter((section) => version.changes[section] !== undefined) : sectionOrder
            return <li className="planning-upcoming" key={date}>
              <time dateTime={date}>{label}</time>
              <div className="planning-upcoming-actions">{sections.map((section) => <button type="button" key={section} className="planning-action" aria-label={`Editar ${sectionLabels[section]} del ${label}`} onClick={() => edit(date, section)}>{sectionNames[section]}</button>)}</div>
            </li>
          })}
        </ul>
      </section>}
      {editing && <PlanningEditor key={`${editing.date}-${editing.section}`} data={data} update={update} today={today} baseDate={editing.date} section={editing.section}
        onClose={() => setEditing(null)} onSaved={(from) => {
          setEditing(null)
          setNotice(`Programación guardada desde el ${shortDate.format(civilDateAsUTC(from))}.`)
        }} />}
    </section>
  )
}

type SectionEditorProps = PlanningProps & {
  baseDate: string
  onClose: () => void
  onSaved: (from: string) => void
}

function PlanningEditor({ section, ...props }: SectionEditorProps & { section: PlanningSection }) {
  switch (section) {
    case 'dayType': return <DayTypeEditor {...props} />
    case 'nutrition': return <NutritionEditor {...props} />
    case 'supplements': return <SupplementEditor {...props} />
  }
}

function SectionDialog({ title, update, today, baseDate, onClose, onSaved, readChanges, children }: Omit<SectionEditorProps, 'data'> & {
  title: string
  readChanges: () => Partial<GoalPlan> | undefined
  children: (onBusy: (busy: boolean) => void) => ReactNode
}) {
  const [from, setFrom] = useState(baseDate)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const validFrom = isCivilDate(from) && from >= today

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || !validFrom) return
    const changes = readChanges()
    if (!changes) {
      setError('Revisa las calorías y los macros. Las calorías deben ser mayores que cero.')
      return
    }
    setError('')
    setBusy(true)
    try {
      const saved = await update((current) => setGoalPlan(current, from, { changes }))
      if (saved) onSaved(from)
      else setError('No se pudo guardar. Revisa la fecha e inténtalo otra vez.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <AppDialog title={title} onClose={onClose} closeDisabled={busy} className="planning-dialog">
      <form className="stack planning-form" onSubmit={save} noValidate>
        <fieldset disabled={busy} className="stack planning-fields">
          <label className="field planning-start">Vigente desde<input type="date" min={today} value={from} aria-invalid={!validFrom} onChange={(event) => {
            setFrom(event.target.value)
            setError('')
          }} /></label>
          {!validFrom && <p className="goals-error" role="alert">Elige una fecha desde hoy.</p>}
          {children(setBusy)}
        </fieldset>
        {error && <p className="goals-error" role="alert">{error}</p>}
        <button type="submit" className="button primary" disabled={busy || !validFrom}>{busy ? 'Guardando…' : 'Guardar'}</button>
      </form>
    </AppDialog>
  )
}

function DayTypeEditor({ data, ...props }: SectionEditorProps) {
  const [dayType, setDayType] = useState<GoalPlan['dayType']>(() => goalStateForDate(data, props.baseDate).plan?.dayType ?? null)
  const trainingMode = dayType?.mode ?? 'general'

  return (
    <SectionDialog {...props} title={sectionLabels.dayType} readChanges={() => ({ dayType })}>
      {() => <>
        <fieldset className="goals-mode" aria-label="Programación del tipo de día">
          {(['weekly', 'general'] as const).map((mode) => <label className="goals-mode-option" key={mode}>
            <input type="radio" name="day-type-mode" checked={trainingMode === mode} onChange={() => setDayType(mode === 'weekly' ? defaultWeek() : null)} />
            <span>{mode === 'weekly' ? 'Semanal' : 'Meta general'}</span>
          </label>)}
        </fieldset>
        {dayType?.mode === 'weekly' ? <>
          <WeekButtons label="Entreno y Descanso por día" active={(day) => dayType.days[day] === 'training'} mark={(day) => {
            const kind = dayType.days[day]
            return kind === 'training' ? ['E', 'Entreno'] : kind === 'rest' ? ['D', 'Descanso'] : ['—', 'Sin asignar']
          }} onToggle={(day) => setDayType({ ...dayType, days: { ...dayType.days, [day]: dayType.days[day] === 'training' ? 'rest' : 'training' } })} />
          <p className="muted planning-caption">E Entreno · D Descanso</p>
        </> : <label className="field">Tipo de día habitual
          <select value={dayType?.value ?? ''} onChange={(event) => {
            const value = event.target.value as GoalKind | ''
            setDayType(value ? { mode: 'general', value } : null)
          }}><option value="">Elegir en el Diario</option><option value="training">Entreno</option><option value="rest">Descanso</option></select>
        </label>}
      </>}
    </SectionDialog>
  )
}

function NutritionEditor({ data, ...props }: SectionEditorProps) {
  const { rule, presets } = goalStateForDate(data, props.baseDate)
  const profiles = profilesFor(rule, presets)
  const [draft, setDraft] = useState(() => makeNutritionDraft(rule?.mode ?? (profiles.length > 1 ? 'by-day' : 'daily'), profiles))

  return (
    <SectionDialog {...props} title={sectionLabels.nutrition} readChanges={() => {
      const nutrition = readNutrition(draft, profiles)
      return nutrition === undefined ? undefined : { nutrition }
    }}>
      {() => <>
        <label className="field">Tipo de meta<select value={draft.mode} onChange={(event) => setDraft(makeNutritionDraft(event.target.value as NutritionMode, profiles))}>
          <option value="daily">{singleGoalLabel}</option><option value="by-day">Entreno y Descanso</option><option value="none">Sin meta</option>
        </select></label>
        {draft.mode !== 'none' && <div className="planning-nutrition-fields">
          {draft.values.map((values, index) => {
            const label = draft.mode === 'daily' ? singleGoalLabel : index === 0 ? 'Entreno' : 'Descanso'
            return <fieldset className="stack" key={label}><legend>{label}</legend>
              {fields.map(({ key, label: field, unit }) => <label className="field" key={key}>{field} ({unit})
                <input inputMode="decimal" value={values[key]} onChange={(event) => {
                  const value = event.target.value
                  setDraft((current) => ({ ...current, values: current.values.map((profile, position) => position === index ? { ...profile, [key]: value } : profile) }))
                }} />
              </label>)}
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
    <SectionDialog {...props} title={sectionLabels.supplements} readChanges={() => ({ supplements })}>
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
      <label className="field">Nombre del suplemento<input value={name} autoComplete="off" autoFocus onChange={(event) => setName(event.target.value)} onKeyDown={(event) => {
        if (event.key !== 'Enter') return
        event.preventDefault()
        void add()
      }} /></label>
      {error && <p className="goals-error" role="alert">No se pudo crear el suplemento.</p>}
      <div className="goals-actions"><button className="planning-action" type="button" onClick={() => setName(null)}>Cancelar</button><button className="button quiet" type="button" disabled={!searchableName(name)} onClick={() => void add()}>Crear</button></div>
    </div>
  )
}
