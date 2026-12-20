import { useEffect, useState } from 'react'
import { CalendarDays, Check, ChevronLeft, ChevronRight, Dumbbell, ListChecks, Plus, Timer, UserRound, X } from 'lucide-react'
import { TRAINING_TYPES, createId, formatNumber, parseNumber, searchableName, todayKey, type UpdateData } from '../model'
import { mondayOffset, shiftCivilDate } from '../calendar'
import { elapsed, emptyTraining, previousSets, sessionOn, trainingSchema, trainingStreak, weekOn,
  type Exercise, type Routine, type Series, type TrainingData, type Workout } from '../training'
import { AppDialog } from './AppDialog'
import { DiaryCalendar } from './DiaryCalendar'
import './training.css'

const days = ['Lunes','Martes','Miércoles','Jueves','Viernes','Sábado','Domingo']
const tabs = [
  { title: 'Diario', icon: CalendarDays }, { title: 'Ejercicios', icon: Dumbbell },
  { title: 'Rutinas', icon: ListChecks }, { title: 'Perfil', icon: UserRound },
]
const short = (date: string) => date.slice(8) + '/' + date.slice(5,7)
const description = (s: Series) => formatNumber(s.kg, 2) + ' kg × ' + s.reps + (s.rest === null ? '' : ' · ' + s.rest + ' s')
const label = (e: Exercise) => e.name + ' · ' + e.equipment
const exercises = (data: TrainingData, id: string) => data.catalog.find(e => e.id === id)!
type Action = { kind: 'remove'; id: string } | { kind: 'routine'; index: number } | { kind: 'catalog'; id?: string } |
  { kind: 'pick' | 'finish' | 'reset' } | { kind: 'set'; id: string; index: number; start: number }
type Props = {
  trainingType?: string; data?: TrainingData; today: string; update: UpdateData
  onExport: () => void; onRestore: (file: File) => void
}
type Save = (data: TrainingData) => Promise<void>

function RestClock({ end }: { end: number }) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  const time = elapsed(end, now)
  if (time > 3600) return null
  return <span className="train-clock"><Timer size={15}/> Descanso {Math.floor(time/60)}:{String(time%60).padStart(2,'0')}</span>
}

function ExerciseForm({ data, save, select }: { data: TrainingData; save: Save; select?: (e: Exercise) => void }) {
  const [name, setName] = useState('')
  const [group, setGroup] = useState('')
  const [equipment, setEquipment] = useState('')
  const duplicate = data.catalog.some(e => searchableName(label(e)) === searchableName(name.trim() + ' · ' + equipment.trim()))
  return <form className="stack" onSubmit={event => {
    event.preventDefault()
    const item = { id: createId(), name: name.trim(), group: group.trim(), equipment: equipment.trim() }
    if (select) select(item)
    else void save({ ...data, catalog: [...data.catalog, item] })
  }}>
    <label className="field">Nombre<input required maxLength={100} placeholder="Press de banca" value={name} onChange={e => setName(e.target.value)}/></label>
    <label className="field">Grupo muscular<input required maxLength={100} placeholder="Pecho" value={group} onChange={e => setGroup(e.target.value)}/></label>
    <label className="field">Equipo o variante<input required maxLength={100} placeholder="Barra, mancuernas, peso corporal…" value={equipment} onChange={e => setEquipment(e.target.value)}/></label>
    {duplicate && <p role="alert">Ya existe esa variante en Ejercicios.</p>}
    <button className="button primary" disabled={duplicate || !name.trim() || !group.trim() || !equipment.trim()}>Crear ejercicio</button>
  </form>
}

function RoutineForm({ data, today, index, save }: { data: TrainingData; today: string; index: number; save: Save }) {
  const week = weekOn(data, today)
  const original = week[index]
  const [group, setGroup] = useState(original?.group ?? '')
  const [items, setItems] = useState<Routine['items']>(original?.items ?? [])
  const [catalog, setCatalog] = useState(data.catalog)
  const [creating, setCreating] = useState(false)
  function add(id: string) {
    setItems([...items, { id, count: 3, reps: 10, rest: 90 }])
  }
  function apply(plan: Routine | null) {
    const updated = week.map((day,i) => i === index ? plan : day)
    void save({ ...data, catalog: plan ? catalog : data.catalog, plans: { ...data.plans, [today]: updated } })
  }
  if (creating) return <div className="stack">
    <ExerciseForm data={{...data,catalog}} save={save} select={item => {
      setCatalog([...catalog,item]); add(item.id); setCreating(false)
      if (!group) setGroup(item.group)
    }}/>
    <button className="button quiet" onClick={() => setCreating(false)}>Volver a rutina</button>
  </div>
  return <form className="stack" onSubmit={e => { e.preventDefault(); apply({ group: group.trim(), items }) }}>
    <label className="field">Grupos musculares<input maxLength={100} required placeholder="Pecho y tríceps" value={group} onChange={e => setGroup(e.target.value)}/></label>
    {items.map(item => <div key={item.id} className="panel stack">
      <div className="row"><strong>{label(catalog.find(e => e.id === item.id)!)}</strong>
        <button type="button" className="diary-icon-button" aria-label="Quitar ejercicio" onClick={() => setItems(items.filter(v => v.id !== item.id))}><X size={16}/></button>
      </div>
      <div className="train-fields">{(['count','reps','rest'] as const).map((key,j) =>
        <label className="field" key={key}>{['Series','Reps','Pausa (s)'][j]}
          <input required inputMode="numeric" type="number" min={j === 2 ? 0 : 1} max={[100,9999,86400][j]}
            value={Number.isNaN(item[key]) ? '' : item[key]} onChange={e => setItems(items.map(v => v === item ? {...v,[key]:e.target.valueAsNumber} : v))}/>
        </label>)}</div>
    </div>)}
    {catalog.some(e => !items.some(v => v.id === e.id)) && <select aria-label="Añadir ejercicio" value="" onChange={e => add(e.target.value)}>
      <option value="" disabled>Añadir ejercicio</option>
      {catalog.filter(e => !items.some(v => v.id === e.id)).map(e => <option key={e.id} value={e.id}>{label(e)}</option>)}
    </select>}
    <button className="button quiet" type="button" onClick={() => setCreating(true)}><Plus size={16}/> Nuevo ejercicio</button>
    <p className="muted">Se repite cada semana desde hoy. Las sesiones iniciadas conservan su plan.</p>
    <button className="button primary" disabled={!group.trim()}>Guardar rutina</button>
    {original && <button className="button danger-outline" type="button" onClick={() => apply(null)}>Dejar como descanso</button>}
  </form>
}

function SetForm({ data, date, workout, action, commit }: {
  data: TrainingData; date: string; workout: Workout; action: Extract<Action,{kind:'set'}>; commit: (day: Workout) => void
}) {
  const { id, index, start } = action
  const item = workout.exercises.find(v => v.id === id)!
  const current = item.sets[index]
  const prior = previousSets(data,id,date)
  const previous = prior?.sets[index]
  const goal = workout.plan?.items.find(v => v.id === id)
  const last = item.sets[index - 1]
  const [kg,setKg] = useState(String(current?.kg ?? previous?.kg ?? last?.kg ?? ''))
  const [reps,setReps] = useState(String(current?.reps ?? previous?.reps ?? last?.reps ?? goal?.reps ?? ''))
  const [rest,setRest] = useState(String(current ? current.rest ?? '' : last?.ended && data.autoRest && date === todayKey() ? elapsed(last.ended,start) : ''))
  const [remove,setRemove] = useState(false)
  const weight = parseNumber(kg)
  function change(series?: Series) {
    const sets = [...item.sets]
    if (series) sets[index] = series
    else sets.splice(index,1)
    commit({ ...workout, exercises: workout.exercises.map(v => v === item ? {...v,sets} : v) })
  }
  if (remove) return <div className="stack"><p>¿Eliminar la serie {index+1}?</p>
    <button className="button danger-fill" onClick={() => change()}>Eliminar serie</button>
    <button className="button quiet" onClick={() => setRemove(false)}>Cancelar</button></div>
  return <form className="stack" onSubmit={event => {
    event.preventDefault()
    if (weight === null) return
    change({ kg: weight, reps: Number(reps), rest: rest === '' ? null : Number(rest),
      ended: current ? current.ended : date === todayKey() ? Date.now() : undefined })
  }}>
    <h3>{label(exercises(data,id))}</h3>
    {prior && previous && <p className="muted">Anterior · {short(prior.date)} · {description(previous)}</p>}
    {goal && <p className="muted">Objetivo · {goal.reps} reps · {goal.rest} s</p>}
    <div className="train-fields">
      <label className="field">Peso (kg)<input inputMode="decimal" required value={kg} placeholder="0" onChange={e => setKg(e.target.value)}/></label>
      <label className="field">Reps<input type="number" inputMode="numeric" required min={1} max={9999} value={reps} onChange={e => setReps(e.target.value)}/></label>
      <label className="field">Pausa (s)<input type="number" inputMode="numeric" placeholder="—" min={0} max={86400} value={rest} onChange={e => setRest(e.target.value)}/></label>
    </div>
    <small className="muted">Usa 0 kg para peso corporal. La pausa es el descanso previo a esta serie.</small>
    <button className="button primary" disabled={weight === null || weight > 10000}>Guardar serie</button>
    {current && <button type="button" className="button danger-outline" onClick={() => setRemove(true)}>Eliminar serie</button>}
  </form>
}

export function Training({ trainingType, data = emptyTraining, today, update, onExport, onRestore }: Props) {
  const [tab,setTab] = useState(0)
  const [date,setDate] = useState(today)
  useEffect(() => { window.scrollTo(0,0) }, [])
  const [modal,setModal] = useState<{ action: Action; base: TrainingData }>()
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  const [query,setQuery] = useState('')
  const action = modal?.action
  const base = modal?.base ?? data
  const workout = sessionOn(base,date)
  const week = weekOn(base,today)
  const sets = workout.exercises.flatMap(v => v.sets)
  const done = new Set(Object.keys(base.sessions).filter(key => key <= today && base.sessions[key].done))
  const canEdit = !workout.done && date <= today
  const routine = workout.plan
  const targetCount = routine?.items.reduce((n,v) => n+v.count,0)
  const streak = trainingStreak(base,today)
  const latest = sets.reduce((end,s) => Math.max(end,s.ended ?? 0),0)
  function open(action: Action) { setError(''); setModal({ action, base: data }) }
  function navigate(i: number) { setTab(i); setQuery(''); setError(''); window.scrollTo(0,0) }
  async function save(next: TrainingData) {
    if (busy) return
    if (!trainingSchema.safeParse(next).success) { setError('Revisa los datos de la sesión.'); return }
    if (next.sessions !== base.sessions && date > todayKey()) { setError('Solo puedes registrar sesiones hasta hoy.'); return }
    setBusy(true)
    const ok = await update(current => {
      if (JSON.stringify(current.training ?? emptyTraining) !== JSON.stringify(base)) throw Error('Conflicto')
      return { ...current, training: next }
    })
    setBusy(false)
    if (ok) { setModal(undefined); setError('') }
    else setError('No se guardó el cambio. Cierra y vuelve a abrir para revisar los datos.')
  }
  function commit(day: Workout) {
    void save({ ...base, sessions: { ...base.sessions, [date]: day } })
  }
  function add(e: Exercise) {
    const catalog = base.catalog.includes(e) ? base.catalog : [...base.catalog,e]
    void save({ ...base, catalog, sessions: { ...base.sessions, [date]: { ...workout, exercises: [...workout.exercises,{id:e.id,sets:[]}] } } })
  }
  const title = action?.kind === 'remove' ? 'Quitar ejercicio' : action?.kind === 'routine' ? days[action.index] : action?.kind === 'set' ? 'Serie ' + (action.index+1)
    : action?.kind === 'pick' ? 'Añadir ejercicio' : action?.kind === 'finish' ? workout.done ? 'Reabrir sesión' : 'Finalizar sesión'
    : action?.kind === 'reset' ? 'Descartar sesión' : action?.kind === 'catalog' && action.id ? 'Historial' : 'Nuevo ejercicio'
  const picker = base.catalog.filter(e => !workout.exercises.some(v => v.id === e.id))
  const catalog = base.catalog.filter(e => searchableName(label(e)+' '+e.group).includes(searchableName(query)))
  return <div className="training stack">
    {tab === 0 ? <>
      <header className="diary-page-header">
        <div className="diary-date-heading"><h1>{date === today ? 'Hoy' : short(date)}</h1></div>
        <DiaryCalendar training date={date} today={today} setDate={setDate} loggedDates={done}/>
        <p className="diary-streak-count" data-active={streak>0} aria-label="Racha de entrenamiento">
          <img src={import.meta.env.BASE_URL+'streak-flame.png'} width="20" height="20" alt=""/><strong>{streak}</strong>
        </p>
      </header>
      <section className={'panel stack train-hero'+(workout.done ? ' complete' : '')}>
        <div className="row"><span className="train-tag"><Dumbbell size={16}/> Entrenamiento · Beta</span>
          <div className="row">{[-1,1].map(n => <button key={n} className="diary-icon-button" aria-label={n<0?'Día anterior':'Día siguiente'} onClick={() => setDate(shiftCivilDate(date,n))}>{n<0?<ChevronLeft size={18}/>:<ChevronRight size={18}/>}</button>)}</div>
        </div>
        <div><small className="muted">{days[mondayOffset(date)]} · {workout.done ? 'Completada' : date > today ? 'Vista previa' : sets.length ? 'En curso' : 'Sin iniciar'}</small>
          <h2>{routine?.group ?? (workout.exercises.length ? 'Sesión libre' : Object.keys(base.plans).length ? 'Descanso' : 'Tu primera rutina')}</h2></div>
        {workout.exercises.length ? <>
          <div className="row"><span>{sets.length}{targetCount ? ' / '+targetCount : ''} series</span>
            <span>{formatNumber(sets.reduce((n,s) => n+s.kg*s.reps,0),2)} kg de volumen</span></div>
          {!!targetCount && <progress value={sets.length} max={targetCount}/>}
          {!!latest && base.autoRest && canEdit && date === today && <RestClock end={latest}/>}
        </> : <button className="button quiet" onClick={() => navigate(2)}><ListChecks size={17}/> {Object.keys(base.plans).length ? 'Ver rutina semanal' : 'Planificar mi semana'}</button>}
      </section>
      <div className="row"><h2>Ejercicios del día</h2>{canEdit && workout.exercises.length > 0 && <button className="diary-icon-button" aria-label="Añadir ejercicio" onClick={() => open({kind:'pick'})}><Plus size={20}/></button>}</div>
      {!workout.exercises.length && (canEdit ? <button className="button" onClick={() => open({kind:'pick'})}><Plus size={16}/> Añadir ejercicio</button> : <p className="muted">Sin ejercicios para esta fecha.</p>)}
      {workout.exercises.map(item => {
        const e = exercises(base,item.id)
        const goal = routine?.items.find(v => v.id === item.id)
        const prior = previousSets(base,item.id,date)
        return <details open key={date+item.id} className="panel train-card">
          <summary><strong>{e.name}</strong><span>{item.sets.length}{goal ? '/'+goal.count : ''} series</span></summary>
          <p className="muted">{e.group} · {e.equipment}</p>
          {goal && <p>Objetivo · {goal.count} × {goal.reps} · {goal.rest} s</p>}
          {prior && <small className="muted">Anterior · {short(prior.date)}</small>}
          {Array.from({length:Math.max(item.sets.length,prior?.sets.length ?? 0)},(_,i) => {
            const s = item.sets[i]
            const prev = prior?.sets[i]
            return <button key={i} className="train-line" disabled={!canEdit || !s} onClick={() => open({kind:'set',id:item.id,index:i,start:Date.now()})}>
              <span>{i+1}</span><span>{s ? description(s) : '—'}{prev && <small>Anterior · {description(prev)}</small>}</span>{s && <Check size={16}/>}
            </button>
          })}
          {canEdit && <div className="row"><button style={{flex:1}} className="button quiet" onClick={() => open({kind:'set',id:item.id,index:item.sets.length,start:Date.now()})}><Plus size={16}/> Añadir serie</button>
            <button className="diary-icon-button" aria-label={'Quitar '+e.name} onClick={() => open({kind:'remove',id:item.id})}><X size={16}/></button></div>}
        </details>
      })}
      {date <= today && !!sets.length && <button className={'button '+(workout.done?'quiet':'primary')} onClick={() => open({kind:'finish'})}>{workout.done?'Reabrir sesión':'Finalizar sesión'}</button>}
      {canEdit && base.sessions[date] && <button className="button quiet" onClick={() => open({kind:'reset'})}>Descartar sesión</button>}
    </> : tab === 1 ? <>
      <div className="row"><h1>Ejercicios</h1><button className="diary-icon-button" aria-label="Nuevo ejercicio" onClick={() => open({kind:'catalog'})}><Plus/></button></div>
      <input type="search" placeholder="Buscar ejercicio, grupo o equipo" aria-label="Buscar ejercicio" value={query} onChange={e => setQuery(e.target.value)}/>
      {catalog.map(e => <button className="panel train-row" key={e.id} onClick={() => open({kind:'catalog',id:e.id})}>
        <span>{e.name}<small>{e.group} · {e.equipment}</small></span><ChevronRight size={16}/></button>)}
      {!catalog.length && <button className="button primary" onClick={() => open({kind:'catalog'})}>Crear ejercicio</button>}
    </> : tab === 2 ? <>
      <h1>Rutinas</h1><p className="muted">Elige un día para programar tus grupos musculares y ejercicios.</p>
      {days.map((name,index) => <button className="panel train-row" key={name} onClick={() => open({kind:'routine',index})}>
        <span>{name}{index===mondayOffset(today) && <em> · Hoy</em>}<small>{week[index]?.group ?? 'Descanso'}</small></span>
        <span>{week[index]?.items.length || ''}</span><ChevronRight size={17}/></button>)}
    </> : <>
      <h1>Perfil</h1>
      <div className="panel stack"><h2>Entrenamiento</h2>
        <label className="field">Tipo de entrenamiento
          <select value={trainingType ?? ''} onChange={event => {
            const kind = TRAINING_TYPES.find(item => item === event.target.value)
            void update(current => {
              const profile = { ...current.profile }
              if (kind) profile.trainingType = kind
              else delete profile.trainingType
              return { ...current, profile }
            })
          }}>
            <option value="">Sin definir</option>
            {TRAINING_TYPES.map(kind => <option key={kind}>{kind}</option>)}
          </select>
        </label>
        <label className="row">Descanso automático<input type="checkbox" checked={base.autoRest} disabled={busy} onChange={e => void save({...base,autoRest:e.target.checked})}/></label>
        <p className="muted">Abre la serie al empezar y guárdala al terminar. La pausa se calcula desde la última serie del mismo ejercicio.</p>
        <p className="muted">Finalizar una sesión suma un día a la racha. Los descansos programados la mantienen.</p>
      </div>
      <div className="panel stack"><h2>Respaldos</h2><p className="muted">Incluyen Alimentación y Entrenamiento.</p>
        <button className="button" onClick={onExport}>Exportar</button>
        <label className="field">Restaurar respaldo<input type="file" accept=".json" onChange={e => { const file=e.target.files?.[0]; if (file) onRestore(file); e.target.value='' }}/></label>
      </div>
    </>}
    {!modal && error && <p role="alert">{error}</p>}
    <nav className="app-nav" aria-label="Entrenamiento"><div className="app-nav-items">
      {tabs.map(({title,icon:Icon},i) => <button className="nav-button" key={title} aria-current={tab===i?'page':undefined} onClick={() => navigate(i)}><Icon size={19}/>{title}</button>)}
    </div></nav>
    {action && <AppDialog title={title} onClose={() => setModal(undefined)} closeDisabled={busy}>
      <div className="stack train-dialog">
        {error && <p role="alert">{error}</p>}
        {action.kind === 'routine' && <RoutineForm data={base} today={today} index={action.index} save={save}/>}
        {action.kind === 'catalog' && (!action.id ? <ExerciseForm data={base} save={save}/> : <>
          <h3>{label(exercises(base,action.id))}</h3>
          {Array.from(done).sort().reverse().filter(key => base.sessions[key].exercises.some(v => v.id === action.id && v.sets.length)).map(key =>
            <button className="panel train-row" key={key} onClick={() => { setDate(key); navigate(0); setModal(undefined) }}>
              <span>{key.split('-').reverse().join('/')}
              {base.sessions[key].exercises.find(v => v.id === action.id)?.sets.map((s,i) => <small key={i}>{description(s)}</small>)}</span><ChevronRight size={16}/></button>)}
          {!previousSets(base,action.id,'9999-12-31') && <p className="muted">Sin sesiones completadas.</p>}
        </>)}
        {action.kind === 'pick' && <>
          {picker.map(e => <button className="button" key={e.id} onClick={() => add(e)}>{label(e)}</button>)}
          <details open={!picker.length}><summary>Nuevo ejercicio</summary><ExerciseForm data={base} save={save} select={add}/></details>
        </>}
        {action.kind === 'set' && <SetForm data={base} date={date} workout={workout} action={action} commit={commit}/>}
        {action.kind === 'finish' && <>
          <p>{workout.done ? 'La sesión dejará de contar para la racha hasta que vuelvas a finalizarla.' : 'Se registrarán las '+sets.length+' series realizadas, aunque queden ejercicios pendientes.'}</p>
          <button className="button primary" disabled={busy} onClick={() => commit({...workout,done:!workout.done})}>{workout.done?'Reabrir':'Confirmar sesión'}</button>
        </>}
        {action.kind === 'remove' && <>
          <p>¿Quitar {label(exercises(base,action.id))} y sus series de esta sesión? La rutina semanal se conserva.</p>
          <button className="button danger-fill" disabled={busy} onClick={() => commit({...workout,exercises:workout.exercises.filter(item => item.id !== action.id)})}>Quitar de la sesión</button>
        </>}
        {action.kind === 'reset' && <>
          <p>Se eliminarán las series de este día y volverás a la rutina prevista.</p>
          <button className="button danger-fill" disabled={busy} onClick={() => {
            const sessions = {...base.sessions}
            delete sessions[date]
            void save({...base,sessions})
          }}>Eliminar sesión</button>
        </>}
      </div>
    </AppDialog>}
  </div>
}
