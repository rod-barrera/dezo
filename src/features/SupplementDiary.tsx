import { ChevronDown, MoreHorizontal, Pencil, Plus, Search, Trash2, X } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { isValidTime, searchableName } from '../model'
import type { GoalPlan, SupplementIntake, SupplementLogData, UpdateData } from '../model'
import { addSupplementIntakes, pendingSupplements, recentSupplements } from '../supplements'
import { AppDialog } from './AppDialog'
import { DeleteDiaryItem } from './DeleteDiaryItem'
import { DiaryTimeField } from './DiaryTimeField'
import './supplement-diary.css'

const emptyLog: SupplementLogData = { catalog: [], intakes: [] }

type SupplementOverlay =
  | { kind: 'register'; initialName?: string }
  | { kind: 'edit' | 'delete'; intakeId: string }

export function SupplementDiary({ log = emptyLog, plan, date, today, update }: {
  log?: SupplementLogData
  plan?: GoalPlan
  date: string
  today: string
  update: UpdateData
}) {
  const heading = useId()
  const details = useId()
  const actions = useId()
  const register = useRef<HTMLButtonElement>(null)
  const [expanded, setExpanded] = useState(false)
  const [actionId, setActionId] = useState<string | null>(null)
  const [overlay, setOverlay] = useState<SupplementOverlay | null>(null)
  const [deleting, setDeleting] = useState(false)
  const names = new Map(log.catalog.map((item) => [item.id, item.name]))
  const intakes = log.intakes.filter((item) => item.date === date)
  const pending = pendingSupplements(log, plan, date)
  const editing = overlay && overlay.kind !== 'register' ? intakes.find((item) => item.id === overlay.intakeId) : undefined
  const intakeName = editing && names.get(editing.supplementId)
  const summary = pending.length ? `${pending.length} ${pending.length === 1 ? 'pendiente' : 'pendientes'}`
    : intakes.length ? `${intakes.length} ${intakes.length === 1 ? 'toma' : 'tomas'}` : ''

  function close() { setOverlay(null) }

  async function removeIntake(intakeId: string) {
    setDeleting(true)
    try {
      const saved = await update((current) => {
        const currentLog = current.supplements
        if (!currentLog?.intakes.some((item) => item.id === intakeId)) return current
        return { ...current, supplements: { ...currentLog, intakes: currentLog.intakes.filter((item) => item.id !== intakeId) } }
      })
      if (saved) {
        setActionId(null)
        close()
        requestAnimationFrame(() => register.current?.focus({ preventScroll: true }))
      }
      return saved
    } finally {
      setDeleting(false)
    }
  }

  return (
    <section className="supplement-diary" aria-labelledby={heading}>
      <header className="diary-inline">
        <h2 className="supplement-heading">
          <button type="button" className="supplement-toggle" aria-expanded={expanded} aria-controls={details} onClick={() => {
            setExpanded(!expanded)
            if (expanded) setActionId(null)
          }}>
            <span id={heading}>Suplementos</span>
            <small className="muted" aria-live="polite">{summary}</small>
            <ChevronDown size={15} aria-hidden="true" />
          </button>
        </h2>
        <button type="button" ref={register} className="diary-text-button supplement-register" onClick={() => setOverlay({ kind: 'register' })}>
          <Plus size={15} aria-hidden="true" />Registrar
        </button>
      </header>
      <div id={details} hidden={!expanded}>
        {!pending.length && !intakes.length && <p className="muted diary-caption supplement-empty">Aún no hay tomas registradas.</p>}
        {pending.length > 0 && <ul className="supplement-entries" aria-label="Suplementos pendientes">
          {pending.map(({ id, name }) => <li key={id}>
            <button type="button" className="diary-inline supplement-pending-row" aria-label={`Registrar ${name}`} onClick={() => setOverlay({ kind: 'register', initialName: name })}>
              <span>{name}</span><small className="muted supplement-pending-label">Pendiente</small>
            </button>
          </li>)}
        </ul>}
        {intakes.length > 0 && (
          <ul className="supplement-entries" aria-label="Tomas del día">
            {intakes.map((item) => {
              const name = names.get(item.supplementId)
              const showActions = item.id === actionId
              const editHour = () => setOverlay({ kind: 'edit', intakeId: item.id })
              return (
                <li key={item.id}>
                  <div className="diary-inline supplement-intake-row">
                    <span>{name}</span>
                    <div className="supplement-intake-controls">
                      <button type="button" className="diary-text-button supplement-time-button" onClick={editHour} aria-label={item.time ? `Editar hora de ${name}, ${item.time}` : `Añadir hora de ${name}`}>
                        <Pencil size={13} aria-hidden="true" />{item.time ? <time dateTime={item.time}>{item.time}</time> : 'Añadir hora'}
                      </button>
                      <button type="button" className="diary-icon-button" aria-label={`Acciones de ${name}${item.time ? `, ${item.time}` : ''}`} aria-expanded={showActions} aria-controls={showActions ? actions : undefined} onClick={() => setActionId(showActions ? null : item.id)}>
                        <MoreHorizontal size={17} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                  {showActions && <div id={actions} className="supplement-intake-actions">
                    <button type="button" className="diary-text-button" onClick={editHour}><Pencil size={14} aria-hidden="true" />Editar hora</button>
                    <button type="button" className="diary-text-button supplement-delete" onClick={() => setOverlay({ kind: 'delete', intakeId: item.id })}><Trash2 size={14} aria-hidden="true" />Eliminar toma</button>
                  </div>}
                </li>
              )
            })}
          </ul>
        )}
      </div>
      {(overlay?.kind === 'register' || (overlay?.kind === 'edit' && editing)) && (
        <SupplementDialog
          log={log}
          date={date}
          today={today}
          update={update}
          intake={editing}
          intakeName={intakeName}
          initialName={overlay.kind === 'register' ? overlay.initialName : undefined}
          onClose={close}
          onSaved={() => { setExpanded(true); close() }}
        />
      )}
      {overlay?.kind === 'delete' && editing && (
        <AppDialog title="Eliminar toma" onClose={close} closeDisabled={deleting}>
          <DeleteDiaryItem message={`¿Quieres eliminar la toma de «${intakeName}»${editing.time ? ` de las ${editing.time}` : ''}?`}
            label="Eliminar toma" onCancel={close} onConfirm={() => removeIntake(editing.id)} />
        </AppDialog>
      )}
    </section>
  )
}

function SupplementDialog({ log, date, today, update, intake, intakeName, initialName, onClose, onSaved }: {
  log: SupplementLogData
  date: string
  today: string
  update: UpdateData
  intake?: SupplementIntake
  intakeName?: string
  initialName?: string
  onClose: () => void
  onSaved: () => void
}) {
  const [time, setTime] = useState(intake?.time ?? '')
  const [selected, setSelected] = useState<string[]>(() => initialName ? [initialName] : [])
  const [query, setQuery] = useState('')
  const [newName, setNewName] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const searchId = useId()
  const search = useRef<HTMLInputElement>(null)
  const filter = searchableName(query)
  const available = filter ? log.catalog.filter((item) => searchableName(item.name).includes(filter)) : recentSupplements(log, today)
  const selectedKeys = new Set(selected.map(searchableName))
  const results = available.filter(({ name }) => !selectedKeys.has(searchableName(name)))

  function select(name: string, focusSearch = false) {
    setSelected((previous) => previous.some((item) => searchableName(item) === searchableName(name)) ? previous : [...previous, name])
    setQuery('')
    setNewName(null)
    if (focusSearch) search.current?.focus()
  }

  function createSupplement() {
    const name = newName?.trim() ?? ''
    if (!searchableName(name)) return
    const existing = log.catalog.find((item) => searchableName(item.name) === searchableName(name))
    select(existing?.name ?? name, true)
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving || newName !== null || (!intake && !selected.length)) return
    if (!isValidTime(time)) { setError('Escribe una hora válida.'); return }

    const savedTime = time || null
    setSaving(true)
    setError('')
    try {
      const saved = await update((current) => {
        if (!intake) return addSupplementIntakes(current, date, savedTime, selected)
        const currentLog = current.supplements
        if (!currentLog?.intakes.some((item) => item.id === intake.id)) throw new Error('La toma ya no existe.')
        const intakes = currentLog.intakes.map((item) => item.id === intake.id ? { ...item, time: savedTime } : item)
        return { ...current, supplements: { ...currentLog, intakes } }
      })
      if (saved) onSaved()
      else setError('No se pudo guardar. Intenta otra vez.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <AppDialog title={intake ? 'Editar hora' : 'Registrar suplementos'} className="supplement-dialog" onClose={onClose} closeDisabled={saving}>
      <form className="stack supplement-form" onSubmit={save} noValidate>
        <fieldset className="stack supplement-fields" disabled={saving}>
          {intake && <p>{intakeName}</p>}
          <DiaryTimeField value={time} onChange={setTime} />
          {!intake && <>
            {selected.length > 0 && (
              <ul className="supplement-selected" aria-label="Suplementos seleccionados">
                {selected.map((name) => (
                  <li key={name} className="diary-inline">
                    <strong>{name}</strong>
                    <button className="diary-icon-button" type="button" aria-label={`Quitar ${name}`} onClick={() => {
                      setSelected((previous) => previous.filter((item) => item !== name))
                      search.current?.focus()
                    }}><X size={17} aria-hidden="true" /></button>
                  </li>
                ))}
              </ul>
            )}
            <div className="diary-food-picker">
              <label className="field" htmlFor={searchId}>{selected.length ? 'Añadir otro suplemento' : 'Suplementos'}</label>
              <div className="diary-search">
                <Search size={17} aria-hidden="true" />
                <input id={searchId} ref={search} type="search" autoComplete="off" value={query} placeholder="Buscar por nombre" onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') event.preventDefault() }} />
              </div>
              {!filter && results.length > 0 && <p className="muted diary-caption">Recientes</p>}
              {results.length > 0 && (
                <ul className="diary-search-results supplement-results" aria-label={filter ? 'Resultados de suplementos' : 'Suplementos recientes'}>
                  {results.map(({ id, name }) => (
                    <li key={id}><button type="button" onClick={(event) => select(name, event.detail === 0)}><span>{name}</span><Plus size={15} aria-hidden="true" /></button></li>
                  ))}
                </ul>
              )}
              {filter && !results.length && <p className="muted diary-caption">{available.length ? 'Ya seleccionaste estos suplementos.' : 'No encontramos suplementos para esa búsqueda.'}</p>}
              {newName === null ? (
                <button className="button quiet supplement-create" type="button" onClick={() => setNewName(query.trim())}><Plus size={15} aria-hidden="true" />Crear suplemento</button>
              ) : (
                <div className="stack supplement-new">
                  <label className="field">Nombre del suplemento
                    <input type="text" autoComplete="off" autoFocus value={newName} onChange={(event) => setNewName(event.target.value)} onKeyDown={(event) => {
                      if (event.key !== 'Enter') return
                      event.preventDefault()
                      createSupplement()
                    }} />
                  </label>
                  <div className="diary-confirm-actions">
                    <button type="button" className="diary-text-button" onClick={() => { setNewName(null); search.current?.focus() }}>Cancelar</button>
                    <button type="button" className="button quiet" disabled={!searchableName(newName)} onClick={createSupplement}>Crear y añadir</button>
                  </div>
                </div>
              )}
            </div>
          </>}
        </fieldset>
        {error && <p className="diary-error" role="alert">{error}</p>}
        <button className="button primary diary-full-width" type="submit" disabled={saving || newName !== null || (!intake && !selected.length)}>
          {saving ? 'Guardando…' : intake ? 'Guardar hora' : 'Guardar suplementos'}
        </button>
      </form>
    </AppDialog>
  )
}
