import { ChevronDown, Circle, CircleCheck, Pencil, Plus, Search, Trash2, X } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { automaticDiaryTime, compareDiaryTimes, isDiaryDateEditable, isValidTime, requireEditableDiaryDate, searchableName } from '../model'
import type { GoalPlan, Supplement, SupplementIntake, SupplementLogData, UpdateData } from '../model'
import { addSupplementIntakes, recentSupplements, supplementScheduleProgress } from '../supplements'
import { AppDialog } from './AppDialog'
import { DeleteDiaryItem } from './DeleteDiaryItem'
import { DiaryTimeField } from './DiaryTimeField'
import './supplement-diary.css'

const emptyLog: SupplementLogData = { catalog: [], intakes: [] }

type SupplementOverlay =
  | { kind: 'register' }
  | { kind: 'pending'; supplementId: string }
  | { kind: 'edit'; intakeId: string }

export function SupplementDiary({ log = emptyLog, plan, date, today, autoTime, update, drafting }: {
  log?: SupplementLogData
  plan?: GoalPlan
  date: string
  today: string
  autoTime?: boolean
  update: UpdateData
  drafting: boolean
}) {
  const heading = useId()
  const details = useId()
  const toggle = useRef<HTMLButtonElement>(null)
  const [expanded, setExpanded] = useState(false)
  const [editingRows, setEditingRows] = useState(false)
  const [overlay, setOverlay] = useState<SupplementOverlay | null>(null)
  const names = new Map(log.catalog.map((item) => [item.id, item.name]))
  const intakes = log.intakes.filter((item) => item.date === date).sort(compareDiaryTimes)
  const { total, pending } = supplementScheduleProgress(log, plan, date)
  const done = total - pending.length
  const editable = isDiaryDateEditable(date, today) || (drafting && editingRows)
  const status = date > today ? 'future' : !pending.length ? 'complete' : date === today ? 'pending' : 'missed'
  const ProgressIcon = status === 'complete' ? CircleCheck : Circle
  const recording = overlay?.kind === 'pending' ? log.catalog.find(({ id }) => id === overlay.supplementId) : undefined
  const editing = overlay?.kind === 'edit' ? intakes.find((item) => item.id === overlay.intakeId) : undefined
  const Row = editable ? 'button' : 'div'

  function close() { setOverlay(null) }

  function closeAndFocusHeader() {
    close()
    requestAnimationFrame(() => toggle.current?.focus({ preventScroll: true }))
  }

  return (
    <section className="supplement-diary" aria-labelledby={heading}>
      <header className={`supplement-header${drafting ? ' supplement-header-drafting' : ''}`}>
        <h2 className="supplement-heading">
          <button ref={toggle} type="button" className="diary-disclosure-header supplement-toggle" aria-expanded={expanded} aria-controls={details} onClick={() => setExpanded(!expanded)}>
            <span id={heading}>Suplementos</span>
            {total > 0 && <small className="supplement-progress muted" data-status={status} aria-live="polite">
              <span aria-hidden="true">{done}/{total}</span>
              <span className="visually-hidden">{done} de {total} suplementos programados registrados{status === 'future' ? ', fecha futura' : ''}</span>
              <ProgressIcon size={15} aria-hidden="true" />
            </small>}
            <ChevronDown className="diary-disclosure-chevron" size={18} aria-hidden="true" />
          </button>
        </h2>
        {drafting && <button type="button" className="diary-icon-button" aria-label="Editar suplementos" aria-pressed={editingRows} onClick={() => {
          setEditingRows(!editingRows)
          if (!editingRows) setExpanded(true)
        }}><Pencil size={16} aria-hidden="true" /></button>}
      </header>
      <div id={details} hidden={!expanded}>
        {!pending.length && !intakes.length && (!editable || log.catalog.length > 0) && <p className="muted diary-caption supplement-empty">Aún no hay tomas registradas.</p>}
        {pending.length > 0 && <ul className="supplement-entries" aria-label={status === 'missed' ? 'Suplementos sin registrar' : 'Suplementos pendientes'}>
          {pending.map(({ id, name }) => <li key={id}>
            <Row className="supplement-row" {...(editable && { type: 'button', 'aria-haspopup': 'dialog', 'aria-label': `${name}, pendiente. Registrar toma`, onClick: () => setOverlay({ kind: 'pending', supplementId: id }) })}>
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
        {editable && (log.catalog.length > 0 ? (
          <button className="diary-inline-add" type="button" aria-haspopup="dialog" onClick={() => setOverlay({ kind: 'register' })}>
            <Plus size={16} aria-hidden="true" /> Registrar suplemento
          </button>
        ) : <p className="muted diary-caption supplement-empty">Añade suplementos en Perfil para registrar tomas.</p>)}
      </div>
      {editable && (recording || overlay?.kind === 'register') && (
        <SupplementDialog
          key={recording?.id ?? 'catalog'}
          log={log}
          date={date}
          today={today}
          autoTime={autoTime}
          drafting={drafting}
          update={update}
          supplement={recording}
          onClose={close}
          onSaved={recording ? closeAndFocusHeader : close}
        />
      )}
      {editable && editing && (
        <EditSupplementIntake
          key={editing.id}
          intake={editing}
          name={names.get(editing.supplementId) ?? 'Suplemento'}
          update={update}
          drafting={drafting}
          onClose={close}
          onRemoved={closeAndFocusHeader}
        />
      )}
    </section>
  )
}

function SupplementDialog({ log, date, today, autoTime, update, supplement, onClose, onSaved, drafting }: {
  log: SupplementLogData
  date: string
  today: string
  autoTime?: boolean
  drafting: boolean
  update: UpdateData
  supplement?: Supplement
  onClose: () => void
  onSaved: () => void
}) {
  const [time, setTime] = useState(() => autoTime ? automaticDiaryTime(date) : '')
  const [selected, setSelected] = useState<string[]>(() => supplement ? [supplement.id] : [])
  const [query, setQuery] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const searchId = useId()
  const filter = searchableName(query)
  const selectedIds = new Set(selected)
  const remaining = log.catalog.filter(({ id }) => !selectedIds.has(id))
  const recents = !filter && !supplement ? recentSupplements(log, today).filter(({ id }) => !selectedIds.has(id)) : []
  const showingRecents = recents.length > 0
  const results = filter ? remaining.filter(({ name }) => searchableName(name).includes(filter)) : showingRecents ? recents : remaining

  function select(id: string) {
    setSelected((previous) => previous.includes(id) ? previous : [...previous, id])
    setQuery('')
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving || !selected.length) return
    if (!isValidTime(time)) { setError('Escribe una hora válida.'); return }

    const savedTime = time || null
    setSaving(true)
    setError('')
    try {
      const saved = await update((current) => {
        if (!drafting) requireEditableDiaryDate(date)
        return addSupplementIntakes(current, date, savedTime, selected)
      })
      if (saved) onSaved()
      else setError('No se pudo guardar. Intenta otra vez.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <AppDialog title={supplement ? `Registrar ${supplement.name}` : 'Registrar suplementos'} className="supplement-dialog" onClose={onClose} closeDisabled={saving}>
      <form className="stack supplement-form" onSubmit={save} noValidate>
        <fieldset className="stack supplement-fields" disabled={saving}>
          {!supplement && <div className="diary-food-picker">
            <label className="field" htmlFor={searchId}>{selected.length ? 'Añadir otro suplemento' : 'Suplementos'}</label>
            <div className="diary-search">
              <Search size={17} aria-hidden="true" />
              <input id={searchId} type="search" autoComplete="off" value={query} placeholder="Buscar por nombre" onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') event.preventDefault() }} />
            </div>
            {showingRecents && <p className="muted diary-caption">Recientes</p>}
            {results.length > 0 && (
              <ul className="diary-search-results supplement-results" aria-label={showingRecents ? 'Suplementos recientes' : 'Suplementos del catálogo'}>
                {results.map(({ id, name }) => (
                  <li key={id}><button type="button" onClick={() => select(id)}><span>{name}</span><Plus size={15} aria-hidden="true" /></button></li>
                ))}
              </ul>
            )}
            {filter && !results.length && <p className="muted diary-caption">No encontramos suplementos disponibles para esa búsqueda.</p>}
          </div>}
          {!supplement && selected.length > 0 && (
            <ul className="supplement-selected" aria-label="Suplementos seleccionados">
              {selected.map((id) => {
                const name = log.catalog.find((item) => item.id === id)?.name ?? 'Suplemento'
                return <li key={id} className="diary-inline">
                  <strong>{name}</strong>
                  <button className="diary-icon-button" type="button" aria-label={`Quitar ${name}`} onClick={() => setSelected((previous) => previous.filter((item) => item !== id))}><X size={17} aria-hidden="true" /></button>
                </li>
              })}
            </ul>
          )}
          <DiaryTimeField value={time} onChange={setTime} />
        </fieldset>
        {error && <p className="diary-error" role="alert">{error}</p>}
        <button className="button primary diary-full-width" type="submit" disabled={saving || !selected.length}>
          {saving ? 'Guardando…' : drafting ? 'Listo' : supplement ? 'Registrar toma' : 'Guardar suplementos'}
        </button>
      </form>
    </AppDialog>
  )
}

function EditSupplementIntake({ intake, name, update, onClose, onRemoved, drafting }: {
  intake: SupplementIntake
  name: string
  update: UpdateData
  drafting: boolean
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
        if (!log || !latest || latest.date !== intake.date) throw new Error('La toma ya no existe.')
        if (!drafting) requireEditableDiaryDate(latest.date)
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
        if (!log || !latest || latest.date !== intake.date) return current
        if (!drafting) requireEditableDiaryDate(latest.date)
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
          <button className="button primary" type="submit" disabled={busy}>{busy ? 'Guardando…' : drafting ? 'Listo' : 'Guardar hora'}</button>
          <button className="button danger-outline" type="button" disabled={busy} onClick={() => setConfirmingRemoval(true)}>
            <Trash2 size={15} aria-hidden="true" /> Eliminar toma
          </button>
        </form>
      )}
    </AppDialog>
  )
}
