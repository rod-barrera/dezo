import { useMacroDisplay } from './macroDisplay'
import { Archive, ArchiveRestore, ChevronDown, ChevronRight, Copy, History, Lock, Pencil, Plus, Search } from 'lucide-react'
import { useId, useMemo, useRef, useState } from 'react'
import {
  BASE_NUTRIENTS,
  NUTRIENT_FIELDS,
  createId,
  currentFoods,
  foodFamilyId,
  formatNumber,
  formatNumberInput,
  historicalFoodIds,
  parseMacroNumber,
  parseNumber,
  todayKey,
  type AppData,
  type Food,
  type NutrientKey,
  type PortionUnit,
  type UpdateData,
} from '../model'
import { addFoodVersion, foodLinkedMeals, updateFood } from '../foodCatalog'
import { civilDateAsUTC } from '../calendar'
import { AppDialog } from './AppDialog'
import { OptionalField } from './OptionalField'
import './foods.css'

type FoodEditorProps = {
  food?: Food
  affectedMeals?: number
  correction?: boolean
  newVersion?: boolean
  unitLocked?: boolean
  readOnly?: boolean
  busy?: boolean
  onSave: (food: Food) => void | Promise<void>
  onCancel: () => void
}

type FieldErrors = Partial<Record<NutrientKey | 'name', string>>

function FoodEditor({
  food,
  affectedMeals = 0,
  correction = false,
  newVersion = false,
  unitLocked = false,
  readOnly = false,
  busy = false,
  onSave,
  onCancel,
}: FoodEditorProps) {
  const inputId = useId()
  const extras = useRef<HTMLDetailsElement>(null)
  const [name, setName] = useState(food?.name ?? '')
  const [brand, setBrand] = useState(food?.brand ?? '')
  const [unit, setUnit] = useState<PortionUnit>(food?.unit ?? 'g')
  const [values, setValues] = useState<Partial<Record<NutrientKey, string>>>(() =>
    Object.fromEntries(
      Object.entries(food?.nutrition ?? {}).map(([key, value]) => [
        key,
        formatNumberInput(value),
      ]),
    ),
  )
  const [errors, setErrors] = useState<FieldErrors>({})
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const missingRequired = BASE_NUTRIENTS.some((key) => !values[key]?.trim())
  const canSaveDraft = !newVersion && (!food || food.draft === true) && missingRequired
  const unitConflict = unitLocked && unit !== food?.unit

  async function saveEditor(draft = false) {
    if (readOnly || saving || busy || unitConflict) return

    const nextErrors: FieldErrors = {}
    const nutrition: Food['nutrition'] = {}
    if (!name.trim()) nextErrors.name = 'Escribe el nombre del alimento.'

    for (const field of NUTRIENT_FIELDS) {
      const input = values[field.key]?.trim()
      if (!input) {
        if (field.required && !draft) nextErrors[field.key] = 'Completa este valor.'
        continue
      }

      const isMacro = field.key === 'protein' || field.key === 'carbs' || field.key === 'fat'
      const value = isMacro ? parseMacroNumber(input, food?.nutrition[field.key]) : parseNumber(input)
      if (value === null || !Number.isFinite(value) || value < 0) {
        nextErrors[field.key] = isMacro
          ? 'Ingresa un número igual o mayor que cero y con hasta dos decimales.'
          : 'Ingresa un número igual o mayor que cero.'
      } else {
        nutrition[field.key] = value
      }
    }

    setErrors(nextErrors)
    const firstError = Object.keys(nextErrors)[0]
    if (firstError) {
      if (extras.current && NUTRIENT_FIELDS.some((field) => !field.required && nextErrors[field.key])) {
        extras.current.open = true
      }
      document.getElementById(`${inputId}-${firstError}`)?.focus()
      return
    }

    const trimmedBrand = brand.trim()
    const nextFood: Food = {
      id: food?.id ?? createId(),
      name: name.trim(),
      unit,
      nutrition,
      ...(trimmedBrand ? { brand: trimmedBrand } : {}),
      ...(food?.archived ? { archived: true } : {}),
      ...(draft ? { draft: true } : {}),
    }
    setSaving(true)
    setSaveError('')
    try {
      await onSave(nextFood)
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'No se pudo guardar el alimento. Inténtalo otra vez.')
    } finally {
      setSaving(false)
    }
  }

  function renderNutrient(field: (typeof NUTRIENT_FIELDS)[number]) {
    const id = `${inputId}-${field.key}`
    const error = errors[field.key] ?? (food?.draft && field.required && !values[field.key]?.trim() ? 'Falta este valor.' : undefined)
    return (
      <label className="field food-label" key={field.key} htmlFor={id}>
        <span>{field.label}</span>
        <div className="food-quantity">
          <input
            id={id}
            type="text"
            inputMode="decimal"
            value={values[field.key] ?? ''}
            onChange={(event) => {
              const value = event.target.value
              setValues((current) => ({ ...current, [field.key]: value }))
            }}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? `${id}-error` : undefined}
          />
          <span className="muted">{field.unit}</span>
        </div>
        {error && <small className="food-error" id={`${id}-error`}>{error}</small>}
      </label>
    )
  }

  return (
    <form
      className="stack food-editor"
      onSubmit={(event) => {
        event.preventDefault()
        void saveEditor()
      }}
      noValidate
    >
      {readOnly ? (
        <p className="food-impact">Esta ficha está en modo de consulta. Usa «Corregir ficha» para ajustar sus valores.</p>
      ) : newVersion ? (
        <p className="food-impact">La nueva ficha estará disponible al guardar. Las comidas ya registradas conservarán la versión que usaron.</p>
      ) : (correction || affectedMeals > 0) && (
        <p className="food-impact">
          {affectedMeals === 0 ? 'Esta ficha no tiene comidas vinculadas.' : <>
            Al corregir la ficha, se {affectedMeals === 1 ? 'recalculará' : 'recalcularán'}{' '}
            <strong>{formatNumber(affectedMeals, 0)} {affectedMeals === 1 ? 'comida vinculada' : 'comidas vinculadas'}</strong>.
          </>} La corrección quedará en el historial.
        </p>
      )}
      <fieldset disabled={readOnly || saving || busy} className="stack food-fieldset">
        <label className="field food-label" htmlFor={`${inputId}-name`}>
          <span>Nombre</span>
          <input
            id={`${inputId}-name`}
            value={name}
            onChange={(event) => setName(event.target.value)}
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? `${inputId}-name-error` : undefined}
            required
          />
          {errors.name && <small className="food-error" id={`${inputId}-name-error`}>{errors.name}</small>}
        </label>
        {readOnly ? brand && <label className="field food-label">
          Marca
          <input value={brand} readOnly />
        </label> : <OptionalField label="Marca" value={brand.trim()}>
          <label className="field food-label">
            <span className="visually-hidden">Marca</span>
            <input value={brand} onChange={(event) => setBrand(event.target.value)} />
          </label>
        </OptionalField>}
        <section className="stack" aria-labelledby={`${inputId}-nutrition`}>
          <div className="field food-label">
            <label htmlFor={`${inputId}-unit`}>Base nutricional</label>
            <select
              id={`${inputId}-unit`}
              value={unit}
              disabled={unitLocked}
              aria-describedby={unitLocked && !readOnly ? `${inputId}-unit-note` : undefined}
              onChange={(event) => setUnit(event.target.value === 'ml' ? 'ml' : 'g')}
            >
              <option value="g">Por 100 g</option>
              <option value="ml">Por 100 ml</option>
            </select>
          </div>
          {unitLocked && !readOnly && (
            <p id={`${inputId}-unit-note`} className="food-unit-note muted">
              {unitConflict
                ? 'Esta ficha cambió mientras la editabas. Vuelve a abrirla para guardar.'
                : 'Esta ficha ya tiene porciones registradas. Crea una versión nueva si necesitas otra unidad.'}
            </p>
          )}
          <h3 id={`${inputId}-nutrition`}>Valores por 100 {unit}</h3>
          <div className="food-nutrients">
            {NUTRIENT_FIELDS.filter((field) => field.required).map(renderNutrient)}
          </div>
          <details className="food-extras" ref={extras}>
            <summary>Información nutricional adicional</summary>
            <p className="muted">Si el dato no está disponible, deja el campo en blanco.</p>
            <div className="food-nutrients">
              {NUTRIENT_FIELDS.filter((field) => !field.required).map(renderNutrient)}
            </div>
          </details>
        </section>
        {!readOnly && Object.keys(errors).length > 0 && (
          <p className="food-error" role="alert">Revisa los campos marcados antes de guardar.</p>
        )}
        {!readOnly && saveError && <p className="food-error" role="alert">{saveError}</p>}
        {!readOnly && <div className="food-actions">
          <button type="button" className="button quiet" onClick={onCancel}>Cancelar</button>
          {canSaveDraft && (
            <button type="button" className="button" onClick={() => void saveEditor(true)}>
              Guardar borrador
            </button>
          )}
          <button className="button primary" type="submit" disabled={unitConflict}>{newVersion ? 'Guardar versión' : correction || affectedMeals > 0 ? 'Guardar corrección' : 'Guardar alimento'}</button>
        </div>}
      </fieldset>
    </form>
  )
}

type Selection =
  | { kind: 'new' }
  | { kind: 'edit' | 'correct' | 'history'; id: string }
  | { kind: 'duplicate'; food: Food }
  | { kind: 'version'; sourceId: string; food: Food }

type FoodsProps = { data: AppData; update: UpdateData; today: string }

function searchText(value: string) {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('es-CL')
}

function foodIsUsed(data: AppData, foodId: string) {
  return data.meals.some(({ entries }) => entries.some((entry) => entry.foodId === foodId))
    || data.templates.some(({ entries }) => entries.some((entry) => entry.foodId === foodId))
}

function FoodRow({ food, readOnly, onOpen }: { food: Food; readOnly: boolean; onOpen: () => void }) {
  const formatMacro = useMacroDisplay()
  const { calories, protein, carbs, fat } = food.nutrition
  const macros = [
    { name: 'Proteínas', label: 'Prot.', amount: protein },
    { name: 'Carbohidratos', label: 'Carbs', amount: carbs },
    { name: 'Grasas totales', label: 'Grasas', amount: fat },
  ]

  return (
    <li>
      <button type="button" className="food-row" aria-haspopup="dialog" onClick={onOpen}>
        <span className="food-row-header">
          <span className="food-row-title">
            <span className="food-row-name">
              {food.name}
              {readOnly && <> <Lock size={13} aria-hidden="true" /><span className="visually-hidden">Solo lectura</span></>}
            </span>
            <span className="food-row-brand muted">
              {food.brand && <>{food.brand} · </>}<span className="visually-hidden">por </span>100 {food.unit}
              {food.draft && <span className="food-draft"> · Borrador</span>}
            </span>
          </span>
          <span className="food-row-meta">
            {calories !== undefined && <strong>{formatNumber(calories, 2)} <span className="muted">kcal</span></strong>}
            <ChevronRight size={15} aria-hidden="true" />
          </span>
        </span>
        <span className="food-row-nutrients">
          {macros.map(({ name, label, amount }) => (
            <span key={name}>
              <abbr className="muted" title={name}>{label}</abbr>{' '}
              {amount === undefined ? <span className="muted" title="Sin datos">—</span> : <strong>{formatMacro(amount)} g</strong>}
            </span>
          ))}
        </span>
      </button>
    </li>
  )
}

const versionDate = new Intl.DateTimeFormat('es-CL', { dateStyle: 'medium', timeZone: 'UTC' })
const correctionTime = new Intl.DateTimeFormat('es-CL', { dateStyle: 'medium', timeStyle: 'short' })

function VersionHistory({ versions, onOpen }: { versions: Food[]; onOpen: (food: Food) => void }) {
  return <div className="stack food-versions">
    {[...versions].reverse().map((food, index) => <details key={food.id} className="food-extras food-version">
      <summary>
        <strong>{index === 0 ? 'Versión actual' : `Versión ${versions.length - index}`}</strong>{' · '}
        {food.effectiveDate ? <time dateTime={food.effectiveDate}>{versionDate.format(civilDateAsUTC(food.effectiveDate))}</time> : 'Fecha de alta sin registro'}
      </summary>
      <div className="stack">
        <p>{food.brand ? `${food.name} · ${food.brand}` : food.name}</p>
        <h3>Valores por 100 {food.unit}</h3>
        <dl className="food-version-values">
          {NUTRIENT_FIELDS.flatMap(({ key, label, unit }) => {
            const value = food.nutrition[key]
            return value === undefined ? [] : [<div key={key}><dt>{label}</dt><dd>{formatNumberInput(value)} {unit}</dd></div>]
          })}
        </dl>
        {!!food.corrections?.length && <details className="food-extras">
          <summary>Historial de correcciones ({food.corrections.length})</summary>
          <ul className="food-corrections">
            {[...food.corrections].reverse().map(({ at, before, after, affectedMeals }, revision) => {
              const changes = [
                { label: 'Nombre', before: before.name, after: after.name },
                { label: 'Marca', before: before.brand, after: after.brand },
                { label: 'Base nutricional', before: before.unit, after: after.unit },
                ...NUTRIENT_FIELDS.map(({ key, label, unit }) => ({ label,
                  before: before.nutrition[key] === undefined ? undefined : `${formatNumberInput(before.nutrition[key])} ${unit}`,
                  after: after.nutrition[key] === undefined ? undefined : `${formatNumberInput(after.nutrition[key])} ${unit}`,
                })),
              ].filter((change) => change.before !== change.after)
              return <li key={`${at}-${revision}`}>
                <time dateTime={at}>{correctionTime.format(new Date(at))}</time>
                <p className="muted">{affectedMeals} {affectedMeals === 1 ? 'comida vinculada' : 'comidas vinculadas'}</p>
                <dl className="food-version-values">{changes.map((change) => <div key={change.label}>
                  <dt>{change.label}</dt><dd>{change.before ?? '—'} → {change.after ?? '—'}</dd>
                </div>)}</dl>
              </li>
            })}
          </ul>
        </details>}
        <button type="button" className="button quiet" onClick={() => onOpen(food)}>Abrir ficha</button>
      </div>
    </details>)}
  </div>
}

export function Foods({ data, update, today }: FoodsProps) {
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<Selection | null>(null)
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const historical = useMemo(() => historicalFoodIds(data.meals, today), [data.meals, today])
  const lockUsedFoods = data.diaryPreferences?.lockUsedFoods !== false
  const catalog = useMemo(() => currentFoods(data.foods), [data.foods])
  const existing = selected && 'id' in selected ? data.foods.find((food) => food.id === selected.id) : undefined
  const selectedFood = existing ?? (selected && 'food' in selected ? selected.food : undefined)
  const isCurrent = !!existing && catalog.some(({ id }) => id === existing.id)
  const readOnly = selected?.kind === 'edit' && !!existing && (!isCurrent || (lockUsedFoods && historical.has(existing.id)))
  const linkedMeals = existing ? foodLinkedMeals(data, existing.id) : []
  const correction = selected?.kind === 'correct'
  const versions = existing ? data.foods.filter((food) => foodFamilyId(food) === foodFamilyId(existing)) : []

  function edit(food: Food) {
    setSelected({ kind: 'edit', id: food.id })
  }

  function closeEditor() {
    if (!busy) setSelected(null)
  }

  function duplicate(food: Food) {
    setSelected({
      kind: 'duplicate',
      food: {
        id: createId(),
        name: `${food.name} (copia)`,
        unit: food.unit,
        nutrition: { ...food.nutrition },
        ...(food.brand ? { brand: food.brand } : {}),
        ...(food.draft ? { draft: true } : {}),
      },
    })
  }

  async function save(food: Food) {
    setBusy(true)
    try {
      let conflict: unknown
      const ok = await update((current) => {
        try {
          if (selected?.kind === 'version') return addFoodVersion(current, selected.sourceId, food)
          if (existing) return updateFood(current, food, { food: existing, mealIds: linkedMeals.map(({ id }) => id), correction })
          return { ...current, foods: [...current.foods, food.draft ? food : { ...food, effectiveDate: todayKey() }] }
        } catch (error) {
          conflict = error
          throw error
        }
      })
      if (!ok) throw conflict ?? new Error('No se pudo guardar el alimento. Inténtalo otra vez.')
      setSelected(null)
      setNotice(selected?.kind === 'version' ? 'Nueva versión guardada.' : correction || linkedMeals.length ? 'Corrección guardada.'
        : food.draft ? 'Borrador guardado.' : 'Alimento guardado.')
    } finally {
      setBusy(false)
    }
  }

  async function setArchived(food: Food) {
    if (busy) return
    setBusy(true)
    const archived = !food.archived
    try {
      const ok = await update((current) => {
        if (!currentFoods(current.foods).some(({ id }) => id === food.id)) throw new Error('Abre la versión actual para archivar el alimento.')
        return { ...current, foods: current.foods.map((item) => item.id === food.id ? { ...item, archived } : item) }
      })
      if (ok) {
        setSelected(null)
        setNotice(archived ? 'Alimento archivado.' : 'Alimento restaurado al catálogo.')
      }
    } finally {
      setBusy(false)
    }
  }

  const terms = searchText(query).trim().split(/\s+/).filter(Boolean)
  const matches = catalog
    .filter((food) => {
      const nameAndBrand = searchText(`${food.name} ${food.brand ?? ''}`)
      return terms.every((term) => nameAndBrand.includes(term))
    })
    .sort((a, b) =>
      a.name.localeCompare(b.name, 'es-CL') || (a.brand ?? '').localeCompare(b.brand ?? '', 'es-CL'),
    )
  const active = matches.filter((food) => !food.archived)
  const archived = matches.filter((food) => food.archived)

  return (
    <section className="stack food-page" aria-labelledby="food-collection-title">
      <header className="food-heading">
        <h1 id="food-collection-title">Mis alimentos</h1>
        <button type="button" className="food-add" aria-haspopup="dialog" aria-label="Nuevo alimento"
          title="Nuevo alimento" onClick={() => setSelected({ kind: 'new' })}>
          <Plus size={23} aria-hidden="true" />
        </button>
      </header>
      {data.foods.length > 0 && (
        <label className="food-search">
          <Search size={18} aria-hidden="true" />
          <input
            type="search"
            placeholder="Buscar por nombre o marca"
            aria-label="Buscar por nombre o marca"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
      )}
      {notice && <p role="status" className="muted food-notice">{notice}</p>}
      {data.foods.length > 0 && <p className="food-count" aria-live="polite">
        {active.length} {active.length === 1 ? 'alimento' : 'alimentos'}
      </p>}
      {active.length > 0 && (
        <ul className="food-list" aria-label="Alimentos del catálogo">
          {active.map((food) => <FoodRow key={food.id} food={food} readOnly={lockUsedFoods && historical.has(food.id)} onOpen={() => edit(food)} />)}
        </ul>
      )}
      {matches.length === 0 && (
        <p className="panel food-empty">
          {terms.length > 0 ? 'No se encontraron alimentos.' : 'Agrega un alimento para empezar tu catálogo.'}
        </p>
      )}
      {archived.length > 0 && (
        <details className="food-archive" open={terms.length > 0 || active.length === 0}>
          <summary><Archive size={18} aria-hidden="true" />Archivados
            <span className="muted">{archived.length}</span><ChevronDown size={18} aria-hidden="true" />
          </summary>
          <ul className="food-list">
            {archived.map((food) => <FoodRow key={food.id} food={food} readOnly={lockUsedFoods && historical.has(food.id)} onOpen={() => edit(food)} />)}
          </ul>
        </details>
      )}
      {selected?.kind === 'history' && existing ? <AppDialog title={`Versiones de ${existing.name}`} onClose={closeEditor}>
        <VersionHistory versions={versions} onOpen={edit} />
      </AppDialog> : selected && (
        <AppDialog
          key={selected.kind}
          title={readOnly ? 'Ficha de alimento' : correction ? 'Corregir ficha' : selected.kind === 'version' ? 'Nueva versión'
            : selected.kind === 'duplicate' ? 'Duplicar alimento' : selected.kind === 'edit' ? 'Editar alimento' : 'Nuevo alimento'}
          onClose={closeEditor}
          closeDisabled={busy}
        >
          <div className="stack">
            <FoodEditor
              key={`${selected.kind}-${selectedFood?.id ?? 'new'}`}
              food={selectedFood}
              affectedMeals={linkedMeals.length}
              correction={correction}
              newVersion={selected.kind === 'version'}
              unitLocked={!!existing && foodIsUsed(data, existing.id)}
              readOnly={readOnly}
              busy={busy}
              onSave={save}
              onCancel={closeEditor}
            />
            {selected.kind === 'edit' && existing && (
              <div className="food-editor-actions">
                {readOnly && <button type="button" className="button quiet" disabled={busy} onClick={() => setSelected({ kind: 'correct', id: existing.id })}>
                  <Pencil size={16} aria-hidden="true" /> Corregir ficha
                </button>}
                {isCurrent && !existing.archived && !existing.draft && <button type="button" className="button quiet" disabled={busy} onClick={() => setSelected({
                  kind: 'version', sourceId: existing.id, food: { ...existing, id: createId() },
                })}>
                  <Plus size={16} aria-hidden="true" /> Nueva versión
                </button>}
                {!existing.draft && <button type="button" className="button quiet" disabled={busy} onClick={() => setSelected({ kind: 'history', id: existing.id })}>
                  <History size={16} aria-hidden="true" /> Ver versiones
                </button>}
                <button type="button" className="button quiet" disabled={busy} onClick={() => duplicate(existing)}>
                  <Copy size={16} aria-hidden="true" /> Duplicar ficha
                </button>
                {isCurrent && <button type="button" className="button quiet" disabled={busy} onClick={() => void setArchived(existing)}>
                  {existing.archived
                    ? <ArchiveRestore size={16} aria-hidden="true" />
                    : <Archive size={16} aria-hidden="true" />}
                  {existing.archived ? 'Restaurar' : 'Archivar'}
                </button>}
              </div>
            )}
          </div>
        </AppDialog>
      )}
    </section>
  )
}
