import { Archive, ArchiveRestore, ChevronRight, Copy, Lock, Plus, Search } from 'lucide-react'
import { useId, useMemo, useRef, useState } from 'react'
import {
  BASE_NUTRIENTS,
  NUTRIENT_FIELDS,
  createId,
  formatMacro,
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
import { AppDialog } from './AppDialog'
import { OptionalField } from './OptionalField'
import './foods.css'

type FoodEditorProps = {
  food?: Food
  affectedEntries?: number
  unitLocked?: boolean
  readOnly?: boolean
  busy?: boolean
  onSave: (food: Food) => void | Promise<void>
  onCancel: () => void
  allowDraft?: boolean
}

type FieldErrors = Partial<Record<NutrientKey | 'name', string>>

export function FoodEditor({
  food,
  affectedEntries = 0,
  unitLocked = false,
  readOnly = false,
  busy = false,
  onSave,
  onCancel,
  allowDraft = true,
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
  const [saveError, setSaveError] = useState(false)
  const missingRequired = BASE_NUTRIENTS.some((key) => !values[key]?.trim())
  const canSaveDraft = allowDraft && (!food || food.draft === true) && missingRequired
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
    setSaveError(false)
    try {
      await onSave(nextFood)
    } catch {
      setSaveError(true)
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
        <p className="food-impact">Esta ficha se usó en un día anterior. Puedes duplicarla para crear una versión nueva.</p>
      ) : affectedEntries > 0 && (
        <p className="food-impact">
          Al corregir los valores, se {affectedEntries === 1 ? 'recalculará' : 'recalcularán'}{' '}
          {formatNumber(affectedEntries, 0)} {affectedEntries === 1 ? 'registro del diario' : 'registros del diario'}.
          Para una marca o fórmula distinta, puedes duplicar la ficha.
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
                : 'Esta ficha ya tiene porciones registradas. Duplica la ficha si necesitas otra unidad.'}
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
        {!readOnly && saveError && <p className="food-error" role="alert">No se pudo guardar el alimento. Inténtalo otra vez.</p>}
        {!readOnly && <div className="food-actions">
          <button type="button" className="button quiet" onClick={onCancel}>Cancelar</button>
          {canSaveDraft && (
            <button type="button" className="button" onClick={() => void saveEditor(true)}>
              Guardar borrador
            </button>
          )}
          <button className="button primary" type="submit" disabled={unitConflict}>Guardar alimento</button>
        </div>}
      </fieldset>
    </form>
  )
}

type Selection =
  | { kind: 'new' }
  | { kind: 'edit'; id: string }
  | { kind: 'duplicate'; food: Food }

type FoodsProps = { data: AppData; update: UpdateData; today: string }

function searchText(value: string) {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('es-CL')
}

function foodIsUsed(data: AppData, foodId: string) {
  return data.meals.some(({ entries }) => entries.some((entry) => entry.foodId === foodId))
    || data.templates.some(({ entries }) => entries.some((entry) => entry.foodId === foodId))
}

function FoodRow({ food, readOnly, onOpen }: { food: Food; readOnly: boolean; onOpen: () => void }) {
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
            <span className="food-row-name">{food.name}</span>
            {food.brand && <span className="food-row-brand muted"> · {food.brand}</span>}
          </span>
          <span className="food-row-meta">
            {readOnly && <><Lock size={12} aria-hidden="true" /><span className="visually-hidden">Solo lectura</span></>}
            {food.draft && <small className="muted">Borrador</small>}
            <span className="food-row-energy">
              {calories !== undefined && <strong>{formatNumber(calories, 2)} kcal</strong>}
              <small className="muted">{calories === undefined ? 'por ' : ' / '}100 {food.unit}</small>
            </span>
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

export function Foods({ data, update, today }: FoodsProps) {
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<Selection | null>(null)
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const lockedFoods = useMemo(() => historicalFoodIds(data.meals, today), [data.meals, today])

  const selectedFood = selected?.kind === 'edit'
    ? data.foods.find((food) => food.id === selected.id)
    : selected?.kind === 'duplicate'
      ? selected.food
      : undefined
  const readOnly = selected?.kind === 'edit' && lockedFoods.has(selected.id)
  const affectedEntries = selected?.kind === 'edit' && selectedFood
    ? data.meals.reduce(
        (count, meal) => count + meal.entries.filter((entry) => entry.foodId === selectedFood.id).length,
        0,
      )
    : 0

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
      const ok = await update((current) => {
        const existing = current.foods.find((item) => item.id === food.id)
        if (existing && historicalFoodIds(current.meals, todayKey()).has(food.id)) {
          throw new Error('La ficha ya se usó en un día anterior.')
        }
        if (existing && existing.unit !== food.unit && foodIsUsed(current, food.id)) {
          throw new Error('La ficha ya tiene porciones registradas con su unidad actual.')
        }
        return {
          ...current,
          foods: existing
            ? current.foods.map((item) => item.id === food.id ? food : item)
            : [...current.foods, food],
        }
      })
      if (!ok) throw new Error('No se pudo guardar el alimento.')
      setSelected(null)
      setNotice(food.draft ? 'Borrador guardado.' : 'Alimento guardado.')
    } finally {
      setBusy(false)
    }
  }

  async function setArchived(food: Food) {
    if (busy) return
    setBusy(true)
    const archived = !food.archived
    try {
      const ok = await update((current) => ({
        ...current,
        foods: current.foods.map((ingredient) =>
          ingredient.id === food.id ? { ...ingredient, archived } : ingredient,
        ),
      }))
      if (ok) {
        setSelected(null)
        setNotice(archived ? 'Alimento archivado.' : 'Alimento restaurado al catálogo.')
      }
    } finally {
      setBusy(false)
    }
  }

  const terms = searchText(query).trim().split(/\s+/).filter(Boolean)
  const matches = data.foods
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
        <p className="muted">Valores por 100 g o 100 ml</p>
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
      {active.length > 0 && (
        <ul className="food-list" aria-label="Alimentos del catálogo">
          {active.map((food) => <FoodRow key={food.id} food={food} readOnly={lockedFoods.has(food.id)} onOpen={() => edit(food)} />)}
        </ul>
      )}
      {matches.length === 0 && (
        <p className="panel food-empty">
          {terms.length > 0 ? 'No se encontraron alimentos.' : 'Agrega un alimento para empezar tu catálogo.'}
        </p>
      )}
      {archived.length > 0 && (
        <details className="food-extras" open={terms.length > 0 || active.length === 0}>
          <summary>Archivados ({archived.length})</summary>
          <ul className="food-list">
            {archived.map((food) => <FoodRow key={food.id} food={food} readOnly={lockedFoods.has(food.id)} onOpen={() => edit(food)} />)}
          </ul>
        </details>
      )}
      <button
        type="button"
        className="button primary food-add"
        aria-haspopup="dialog"
        onClick={() => setSelected({ kind: 'new' })}
      >
        <Plus size={18} aria-hidden="true" /> Nuevo alimento
      </button>
      {selected && (
        <AppDialog
          title={readOnly ? 'Ficha de alimento' : selected.kind === 'duplicate' ? 'Duplicar alimento' : selected.kind === 'edit' ? 'Editar alimento' : 'Nuevo alimento'}
          onClose={closeEditor}
          closeDisabled={busy}
        >
          <div className="stack">
            <FoodEditor
              key={selectedFood?.id ?? 'new'}
              food={selectedFood}
              affectedEntries={affectedEntries}
              unitLocked={selected.kind === 'edit' && selectedFood ? foodIsUsed(data, selectedFood.id) : false}
              readOnly={readOnly}
              busy={busy}
              onSave={save}
              onCancel={closeEditor}
            />
            {selected.kind === 'edit' && selectedFood && (
              <div className="food-editor-actions">
                <button type="button" className="button quiet" disabled={busy} onClick={() => duplicate(selectedFood)}>
                  <Copy size={16} aria-hidden="true" /> Duplicar ficha
                </button>
                <button type="button" className="button quiet" disabled={busy} onClick={() => void setArchived(selectedFood)}>
                  {selectedFood.archived
                    ? <ArchiveRestore size={16} aria-hidden="true" />
                    : <Archive size={16} aria-hidden="true" />}
                  {selectedFood.archived ? 'Restaurar' : 'Archivar'}
                </button>
              </div>
            )}
          </div>
        </AppDialog>
      )}
    </section>
  )
}
