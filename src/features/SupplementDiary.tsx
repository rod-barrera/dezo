import { ChevronDown, Circle, CircleCheck, Plus, Search, Trash2, X } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { automaticDiaryTime, compareDiaryTimes, isDiaryDateEditable, isValidTime, requireEditableDiaryDate, searchableName } from '../model'
import type { GoalPlan, SupplementIntake, SupplementLogData, UpdateData } from '../model'
import { addSupplementIntakes, recentSupplements, supplementScheduleProgress } from '../supplements'
import { AppDialog } from './AppDialog'
import { DeleteDiaryItem } from './DeleteDiaryItem'
import { DiaryTimeField } from './DiaryTimeField'
import './supplement-diary.css'

const emptyLog: SupplementLogData = { catalog: [], intakes: [] }

type SupplementOverlay =
  | { kind: 'register'; initialName?: string }
  | { kind: 'edit'; intakeId: string }

export function SupplementDiary({ log = emptyLog, plan, date, today, autoTime, update }: {
  log?: SupplementLogData
  plan?: GoalPlan
  date: string
  today: string
  autoTime?: boolean
  update: UpdateData
}) {
  const heading = useId()
  const details = useId()
  const register = useRef<HTMLButtonElement>(null)
  const [expanded, setExpanded] = useState(false)
  const [overlay, setOverlay] = useState<SupplementOverlay | null>(null)
  const names = new Map(log.catalog.map((item) => [item.id, item.name]))
  const intakes = log.intakes.filter((item) => item.date === date).sort(compareDiaryTimes)
  const { total, pending } = supplementScheduleProgress(log, plan, date)
  const done = total - pending.length
  const editable = isDiaryDateEditable(date, today)
  const status = date > today ? 'future' : !pending.length ? 'complete' : date === today ? 'pending' : 'missed'
  const ProgressIcon = status === 'complete' ? CircleCheck : Circle
  const editing = overlay?.kind === 'edit' ? intakes.find((item) => item.id === overlay.intakeId) : undefined
  const Row = editable ? 'button' : 'div'

  function close() { setOverlay(null) }

  return (
    <section className="supplement-diary" aria-labelledby={heading}>
      <header className="diary-inline">
        <h2 className="supplement-heading">
          <button type="button" className="supplement-toggle" aria-expanded={expanded} aria-controls={details} onClick={() => setExpanded(!expanded)}>
            <span id={heading}>Suplementos</span>
            {total > 0 && <small className="supplement-progress muted" data-status={status} aria-live="polite">
              <span aria-hidden="true">{done}/{total}</span>
              <span className="visually-hidden">{done} de {total} suplementos programados registrados{status === 'future' ? ', fecha futura' : ''}</span>
              <ProgressIcon size={15} aria-hidden="true" />
            </small>}
            <ChevronDown className="supplement-chevron" size={15} aria-hidden="true" />
          </button>
        </h2>
        {editable && <button type="button" ref={register} className="diary-icon-button" aria-label="Registrar suplemento" title="Registrar suplemento" aria-haspopup="dialog" onClick={() => setOverlay({ kind: 'register' })}>
          <Plus size={18} aria-hidden="true" />
        </button>}
      </header>
      <div id={details} hidden={!expanded}>
        {!pending.length && !intakes.length && <p className="muted diary-caption supplement-empty">Aún no hay tomas registradas.</p>}
        {pending.length > 0 && <ul className="supplement-entries" aria-label={status === 'missed' ? 'Suplementos sin registrar' : 'Suplementos pendientes'}>
          {pending.map(({ id, name }) => <li key={id}>
            <Row className="supplement-row" {...(editable && { type: 'button', 'aria-haspopup': 'dialog', 'aria-label': `${name}, pendiente. Registrar toma`, onClick: () => setOverlay({ kind: 'register', initialName: name }) })}>
              <Circle className="supplement-status" size={16} aria-hidden="true" />
              <span>{name}</span>
            </Row>
          </li>)}
        </ul>}
        {intakes.length > 0 && (
          <ul className="supplement-entries" aria-label="Tomas del día">
            {intakes.map((item) => {
              const name = names.get(item.supplementId) ?? 'Suplemento'
              return (
                <li key={item.id}>
                  <Row className="supplement-row" {...(editable && { type: 'button', 'aria-haspopup': 'dialog', 'aria-label': `${name}, registrado${item.time ? ` a las ${item.time}` : ''}. Editar toma`, onClick: () => setOverlay({ kind: 'edit', intakeId: item.id }) })}>
                    <CircleCheck className="supplement-status supplement-status-logged" size={16} aria-hidden="true" />
                    <span>{name}</span>
                    {item.time && <time className="diary-entry-time" dateTime={item.time}>{item.time}</time>}
                  </Row>
                </li>
              )
            })}
          </ul>
        )}
      </div>
      {editable && overlay?.kind === 'register' && (
        <SupplementDialog
          log={log}
          date={date}
          today={today}
          autoTime={autoTime}
          update={update}
          initialName={overlay.initialName}
          onClose={close}
          onSaved={() => { setExpanded(true); close() }}
        />
      )}
      {editable && editing && (
        <EditSupplementIntake
          key={editing.id}
          intake={editing}
          name={names.get(editing.supplementId) ?? 'Suplemento'}
          update={update}
          onClose={close}
          onRemoved={() => {
            close()
            requestAnimationFrame(() => register.current?.focus({ preventScroll: true }))
          }}
        />
      )}
    </section>
  )
}

function SupplementDialog({ log, date, today, autoTime, update, initialName, onClose, onSaved }: {
  log: SupplementLogData
  date: string
  today: string
  autoTime?: boolean
  update: UpdateData
  initialName?: string
  onClose: () => void
  onSaved: () => void
}) {
  const [time, setTime] = useState(() => autoTime ? automaticDiaryTime(date) : '')
  const [selected, setSelected] = useState<string[]>(() => initialName ? [initialName] : [])
  const [query, setQuery] = useState('')
  const [newName, setNewName] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const searchId = useId()
  const filter = searchableName(query)
  const available = filter ? log.catalog.filter((item) => searchableName(item.name).includes(filter)) : recentSupplements(log, today)
  const selectedKeys = new Set(selected.map(searchableName))
  const results = available.filter(({ name }) => !selectedKeys.has(searchableName(name)))

  function select(name: string) {
    setSelected((previous) => previous.some((item) => searchableName(item) === searchableName(name)) ? previous : [...previous, name])
    setQuery('')
    setNewName(null)
  }

  function createSupplement() {
    const name = newName?.trim() ?? ''
    if (!searchableName(name)) return
    const existing = log.catalog.find((item) => searchableName(item.name) === searchableName(name))
    select(existing?.name ?? name)
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving || newName !== null || !selected.length) return
    if (!isValidTime(time)) { setError('Escribe una hora válida.'); return }

    const savedTime = time || null
    setSaving(true)
    setError('')
    try {
      const saved = await update((current) => {
        requireEditableDiaryDate(date)
        return addSupplementIntakes(current, date, savedTime, selected)
      })
      if (saved) onSaved()
      else setError('No se pudo guardar. Intenta otra vez.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <AppDialog title="Registrar suplementos" className="supplement-dialog" onClose={onClose} closeDisabled={saving}>
      <form className="stack supplement-form" onSubmit={save} noValidate>
        <fieldset className="stack supplement-fields" disabled={saving}>
          <div className="diary-food-picker">
            <label className="field" htmlFor={searchId}>{selected.length ? 'Añadir otro suplemento' : 'Suplementos'}</label>
            <div className="diary-search">
              <Search size={17} aria-hidden="true" />
              <input id={searchId} type="search" autoComplete="off" value={query} placeholder="Buscar por nombre" onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') event.preventDefault() }} />
            </div>
            {!filter && results.length > 0 && <p className="muted diary-caption">Recientes</p>}
            {results.length > 0 && (
              <ul className="diary-search-results supplement-results" aria-label={filter ? 'Resultados de suplementos' : 'Suplementos recientes'}>
                {results.map(({ id, name }) => (
                  <li key={id}><button type="button" onClick={() => select(name)}><span>{name}</span><Plus size={15} aria-hidden="true" /></button></li>
                ))}
              </ul>
            )}
            {filter && !results.length && <p className="muted diary-caption">{available.length ? 'Ya seleccionaste estos suplementos.' : 'No encontramos suplementos para esa búsqueda.'}</p>}
            {newName === null ? (
              <button className="button quiet supplement-create" type="button" onClick={() => setNewName(query.trim())}><Plus size={15} aria-hidden="true" />Crear suplemento</button>
            ) : (
              <div className="stack supplement-new">
                <label className="field">Nombre del suplemento
                  <input type="text" autoComplete="off" value={newName} onChange={(event) => setNewName(event.target.value)} onKeyDown={(event) => {
                    if (event.key !== 'Enter') return
                    event.preventDefault()
                    createSupplement()
                  }} />
                </label>
                <div className="diary-confirm-actions">
                  <button type="button" className="diary-text-button" onClick={() => setNewName(null)}>Cancelar</button>
                  <button type="button" className="button quiet" disabled={!searchableName(newName)} onClick={createSupplement}>Crear y añadir</button>
                </div>
              </div>
            )}
          </div>
          {selected.length > 0 && (
            <ul className="supplement-selected" aria-label="Suplementos seleccionados">
              {selected.map((name) => (
                <li key={name} className="diary-inline">
                  <strong>{name}</strong>
                  <button className="diary-icon-button" type="button" aria-label={`Quitar ${name}`} onClick={() => setSelected((previous) => previous.filter((item) => item !== name))}><X size={17} aria-hidden="true" /></button>
                </li>
              ))}
            </ul>
          )}
          <DiaryTimeField value={time} onChange={setTime} />
        </fieldset>
        {error && <p className="diary-error" role="alert">{error}</p>}
        <button className="button primary diary-full-width" type="submit" disabled={saving || newName !== null || !selected.length}>
          {saving ? 'Guardando…' : 'Guardar suplementos'}
        </button>
      </form>
    </AppDialog>
  )
}

function EditSupplementIntake({ intake, name, update, onClose, onRemoved }: {
  intake: SupplementIntake
  name: string
  update: UpdateData
  onClose: () => void
  onRemoved: () => void
}) {
  const [time, setTime] = useState(intake.time ?? '')
  const [confirmingRemoval, setConfirmingRemoval] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function saveHour(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    if (!isValidTime(time)) { setError('Escribe una hora válida.'); return }

    setBusy(true)
    setError('')
    try {
      const saved = await update((current) => {
        const log = current.supplements
        const latest = log?.intakes.find(({ id }) => id === intake.id)
        if (!log || !latest) throw new Error('La toma ya no existe.')
        requireEditableDiaryDate(latest.date)
        const intakes = log.intakes.map((item) => item.id === intake.id ? { ...item, time: time || null } : item)
        return { ...current, supplements: { ...log, intakes } }
      })
      if (saved) onClose()
      else setError('No se pudo guardar la hora. Intenta otra vez.')
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    setBusy(true)
    try {
      const saved = await update((current) => {
        const log = current.supplements
        const latest = log?.intakes.find(({ id }) => id === intake.id)
        if (!log || !latest) return current
        requireEditableDiaryDate(latest.date)
        const intakes = log.intakes.filter(({ id }) => id !== intake.id)
        return { ...current, supplements: { ...log, intakes } }
      })
      if (saved) onRemoved()
      return saved
    } finally {
      setBusy(false)
    }
  }

  return (
    <AppDialog title={confirmingRemoval ? 'Eliminar toma' : `Toma de ${name}`} className="supplement-dialog" onClose={onClose} closeDisabled={busy}>
      {confirmingRemoval ? (
        <DeleteDiaryItem message={`¿Quieres eliminar la toma de «${name}»${intake.time ? ` de las ${intake.time}` : ''}?`}
          label="Eliminar toma" onCancel={() => setConfirmingRemoval(false)} onConfirm={remove} />
      ) : (
        <form className="stack supplement-form" onSubmit={saveHour} noValidate>
          <fieldset className="supplement-fields" disabled={busy}>
            <DiaryTimeField value={time} onChange={setTime} inline />
          </fieldset>
          {error && <p className="diary-error" role="alert">{error}</p>}
          <button className="button primary" type="submit" disabled={busy}>{busy ? 'Guardando…' : 'Guardar hora'}</button>
          <button className="button danger-outline" type="button" disabled={busy} onClick={() => setConfirmingRemoval(true)}>
            <Trash2 size={15} aria-hidden="true" /> Eliminar toma
          </button>
        </form>
      )}
    </AppDialog>
  )
}
