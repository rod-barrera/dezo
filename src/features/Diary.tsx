import { useEffect, useId, useMemo, useRef, useState } from 'react'
import type { FormEvent, PointerEvent } from 'react'
import { ArrowRightLeft, Bookmark, Copy, MoreHorizontal, Pencil, Plus, Search, Trash2, X } from 'lucide-react'
import {
  calculateNutrition, createId, formatMacro, formatNumber, formatNumberInput, NUTRIENT_FIELDS, parseNumber, todayKey,
} from '../model'
import type { AppData, Food, GoalKind, Meal, MealEntry, MealTemplate, UpdateData } from '../model'
import { shiftCivilDate } from '../calendar'
import { AppDialog as DiaryDialog } from './AppDialog'
import { DiaryCalendar } from './DiaryCalendar'
import { FoodEditor } from './Foods'
import './diary.css'

export { DiaryDialog }

const MACROS = [
  { key: 'protein', label: 'Proteínas' },
  { key: 'carbs', label: 'Carbohidratos' },
  { key: 'fat', label: 'Grasas' },
] as const

const GOAL_LABELS = { training: 'Entreno', rest: 'Descanso' }
const UNIT_NAMES = { g: 'gramos', ml: 'mililitros' } as const
const UNIT_LABELS = { g: 'Gramos', ml: 'Mililitros' } as const
const dayFormatter = new Intl.DateTimeFormat('es-CL', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })

export function dayLabel(date: string) {
  const label = dayFormatter.format(new Date(`${date}T00:00:00Z`))
  return label.charAt(0).toUpperCase() + label.slice(1)
}

function localTime() {
  const now = new Date()
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
}

export function foodLabel(food: Food | undefined) {
  if (!food) return 'Alimento sin ficha'
  return food.brand ? `${food.name} · ${food.brand}` : food.name
}

function searchable(text: string) {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('es-CL')
}

function isValidTime(value: string) {
  return value === '' || /^([01]\d|2[0-3]):[0-5]\d$/.test(value)
}

function quantityOf(value: string) {
  const quantity = parseNumber(value)
  return quantity !== null && quantity > 0 ? quantity : null
}

export function freshEntries(entries: MealEntry[]) {
  return entries.map((entry) => ({ ...entry, id: createId() }))
}

export function NutritionLine({ entries, foods }: { entries: MealEntry[]; foods: Food[] }) {
  const { totals } = calculateNutrition(entries, foods)
  return (
    <dl className="diary-nutrition-line">
      <div><dt>Calorías</dt><dd>{formatNumber(totals.calories, 0)} kcal</dd></div>
      {MACROS.map(({ key, label }) => (
        <div key={key}><dt>{label}</dt><dd>{formatMacro(totals[key])} g</dd></div>
      ))}
    </dl>
  )
}

type MealFields = Pick<Meal, 'name' | 'time' | 'entries'>
type DraftEntry = Omit<MealEntry, 'quantity'> & { quantity: string }

export function MealComposer({
  date, setDate, foodCatalog, initial, appendTo, onSave, onAddFood, submitLabel,
}: {
  date?: string
  setDate?: (date: string) => void
  foodCatalog: Food[]
  initial?: MealFields
  appendTo?: Pick<Meal, 'name' | 'time'>
  onSave: (meal: MealFields) => Promise<boolean>
  onAddFood: (food: Food) => Promise<boolean>
  submitLabel: string
}) {
  const [name, setName] = useState((appendTo ?? initial)?.name ?? '')
  const [time, setTime] = useState((appendTo ?? initial)?.time ?? '')
  const [entries, setEntries] = useState<DraftEntry[]>(() => (
    (initial?.entries ?? []).map((entry) => ({ ...entry, quantity: formatNumberInput(entry.quantity) }))
  ))
  const [query, setQuery] = useState('')
  const [creatingFood, setCreatingFood] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [addedEntry, setAddedEntry] = useState<string>()
  const newQuantityInput = useRef<HTMLInputElement>(null)
  const searchId = useId()
  const foodsById = useMemo(() => new Map(foodCatalog.map((food) => [food.id, food])), [foodCatalog])
  const availableFoods = foodCatalog.filter((food) => !food.archived && !food.draft)
  const filter = searchable(query.trim())
  const results = availableFoods.filter((food) => searchable(foodLabel(food)).includes(filter))
  const previews = entries.flatMap((entry) => {
    const quantity = quantityOf(entry.quantity)
    return quantity === null ? [] : [{ ...entry, quantity }]
  })

  useEffect(() => {
    newQuantityInput.current?.focus()
  }, [addedEntry])

  function selectFood(food: Food) {
    const entry = { id: createId(), foodId: food.id, unit: food.unit, quantity: '' }
    setEntries((previous) => [...previous, entry])
    setAddedEntry(entry.id)
    setQuery('')
    setError('')
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    if (!name.trim()) { setError('Escribe el nombre de la comida.'); return }
    if (!isValidTime(time)) { setError('Escribe una hora válida.'); return }
    if (date === '') { setError('Elige la fecha de la comida.'); return }
    if (!entries.length) { setError('Añade al menos un alimento.'); return }
    if (previews.length !== entries.length) { setError('Ingresa una cantidad mayor que cero para cada alimento.'); return }
    if (previews.some((entry) => foodsById.get(entry.foodId)?.unit !== entry.unit)) {
      setError('Una ficha cambió. Quita el alimento y vuelve a añadirlo.')
      return
    }

    setSaving(true)
    setError('')
    try {
      const saved = await onSave({ name: name.trim(), time: time || null, entries: previews })
      if (!saved) setError('No se pudo guardar la comida. Intenta otra vez.')
    } catch {
      setError('No se pudo guardar la comida. Intenta otra vez.')
    } finally {
      setSaving(false)
    }
  }

  if (creatingFood) {
    return (
      <div className="stack">
        <h3>Crear alimento</h3>
        <FoodEditor
          allowDraft={false}
          onCancel={() => setCreatingFood(false)}
          onSave={async (food) => {
            if (await onAddFood(food)) {
              selectFood(food)
              setCreatingFood(false)
            }
          }}
        />
      </div>
    )
  }

  return (
    <form className="stack diary-composer" noValidate onSubmit={submit}>
      {setDate && (
        <label className="field">
          Fecha de destino
          <input type="date" value={date ?? ''} onChange={(event) => setDate(event.target.value)} />
        </label>
      )}
      {!appendTo && <div className="diary-composer-fields">
        <label className="field">
          Nombre
          <input autoComplete="off" placeholder="Por ejemplo, Once" value={name} onChange={(event) => setName(event.target.value)} required />
        </label>
        <div>
          <label className="field">
            Hora <span className="muted">(opcional)</span>
            <input type="time" value={time} onChange={(event) => setTime(event.target.value)} />
          </label>
          <div className="diary-time-actions">
            <button type="button" className="diary-text-button" onClick={() => setTime(localTime())}>Usar hora actual</button>
            {time && <button type="button" className="diary-text-button" onClick={() => setTime('')}>Quitar hora</button>}
          </div>
        </div>
      </div>}

      {entries.map((entry, index) => {
        const food = foodsById.get(entry.foodId)
        const preview = previews.find((candidate) => candidate.id === entry.id)
        return (
          <article className="diary-ingredient" key={entry.id}>
            <div className="diary-inline">
              <div>
                <strong>{food?.name ?? 'Alimento sin ficha'}</strong>
                {food?.brand && <p className="muted diary-caption">{food.brand}</p>}
              </div>
              <button
                type="button"
                className="diary-icon-button"
                aria-label={`Quitar ${foodLabel(food)}`}
                onClick={() => setEntries((previous) => previous.filter((candidate) => candidate.id !== entry.id))}
              ><X size={17} aria-hidden="true" /></button>
            </div>
            <label className="field">
              Cantidad en {UNIT_NAMES[entry.unit]}
              <input
                ref={entry.id === addedEntry ? newQuantityInput : undefined}
                aria-label={`${UNIT_LABELS[entry.unit]} de ${foodLabel(food)} (${index + 1})`}
                inputMode="decimal"
                value={entry.quantity}
                placeholder="0"
                onChange={(event) => setEntries((previous) => previous.map((candidate) => (
                  candidate.id === entry.id ? { ...candidate, quantity: event.target.value } : candidate
                )))}
              />
            </label>
            {preview && <NutritionLine entries={[preview]} foods={foodCatalog} />}
          </article>
        )
      })}

      <div className="diary-food-picker">
        <label className="field" htmlFor={searchId}>{entries.length ? 'Añadir otro alimento' : 'Alimentos'}</label>
        <div className="diary-search">
          <Search size={17} aria-hidden="true" />
          <input id={searchId} autoComplete="off" type="search" value={query} placeholder="Buscar por nombre o marca" onChange={(event) => setQuery(event.target.value)} />
        </div>
        {results.length > 0 ? (
          <ul className="diary-search-results" aria-label="Resultados del catálogo">
            {results.map((food) => (
              <li key={food.id}>
                <button type="button" onClick={() => selectFood(food)}>
                  <span><strong>{food.name}</strong>{food.brand && <small>{food.brand}</small>}</span>
                  <small>{formatNumber(food.nutrition.calories ?? 0, 2)} kcal / 100 {food.unit}</small>
                </button>
              </li>
            ))}
          </ul>
        ) : <p className="muted diary-caption">{availableFoods.length ? 'No encontramos alimentos para esa búsqueda.' : 'Aún no hay alimentos disponibles en el catálogo.'}</p>}
        <button className="button quiet" type="button" onClick={() => setCreatingFood(true)}><Plus size={16} aria-hidden="true" />Crear alimento</button>
      </div>

      {previews.length > 0 && <div className="diary-subtotal">
        <h3>{appendTo ? 'Subtotal de los alimentos nuevos' : 'Subtotal'}</h3>
        <NutritionLine entries={previews} foods={foodCatalog} />
      </div>}
      {error && <p className="diary-error" role="alert">{error}</p>}
      <button className="button primary diary-full-width" type="submit" disabled={saving}>{saving ? 'Guardando…' : submitLabel}</button>
    </form>
  )
}

function DayGoals({ data, date, update, entries }: {
  data: AppData
  date: string
  update: UpdateData
  entries: MealEntry[]
}) {
  const [choosingGoal, setChoosingGoal] = useState(false)
  const [savingGoal, setSavingGoal] = useState(false)
  const nutrition = calculateNutrition(entries, data.foods)
  const goal = data.dailyGoals[date]
  const presets = (['training', 'rest'] as const).flatMap((preset) => {
    const targets = data.goalPresets[preset]
    return targets ? [{ preset, targets }] : []
  })
  const onlyPreset = presets.length === 1 ? presets[0].preset : undefined
  const alternative = goal?.preset === 'training' ? 'rest' : 'training'
  const calorieTarget = goal?.targets.calories
  const currentTargets = goal && data.goalPresets[goal.preset]
  const goalChanged = goal && currentTargets && (
    currentTargets.calories !== goal.targets.calories ||
    MACROS.some(({ key }) => currentTargets[key] !== goal.targets[key])
  )

  async function selectGoal(preset: GoalKind) {
    if (savingGoal) return
    setSavingGoal(true)
    try {
      const saved = await update((current) => {
        const targets = current.goalPresets[preset]
        if (!targets) throw new Error('La meta seleccionada ya no está disponible.')
        return {
          ...current,
          dailyGoals: { ...current.dailyGoals, [date]: { preset, targets: { ...targets }, manual: true } },
        }
      })
      if (saved) setChoosingGoal(false)
    } finally {
      setSavingGoal(false)
    }
  }

  return (
    <div className="diary-daily-totals">
      <section className="diary-energy" aria-label="Totales de alimentación">
        <div className="diary-inline">
          <p className="muted">Calorías del día</p>
          {goal ? (
            data.goalPresets[alternative] ? (
              <button
                className="button quiet diary-goal-toggle"
                type="button"
                aria-label={`Meta actual, ${GOAL_LABELS[goal.preset]}. Cambiar a ${GOAL_LABELS[alternative]}`}
                onClick={() => void selectGoal(alternative)}
                disabled={savingGoal}
              >
                {GOAL_LABELS[goal.preset]} <ArrowRightLeft size={15} aria-hidden="true" />
              </button>
            ) : <span className="muted diary-caption">{GOAL_LABELS[goal.preset]}</span>
          ) : presets.length > 0 && (
            <button
              className="button quiet diary-goal-toggle"
              type="button"
              onClick={() => onlyPreset ? void selectGoal(onlyPreset) : setChoosingGoal(true)}
              disabled={savingGoal}
            >
              {onlyPreset ? `Asignar ${GOAL_LABELS[onlyPreset]}` : 'Asignar meta'}
            </button>
          )}
        </div>
        <p className="diary-energy-total"><strong>{formatNumber(nutrition.totals.calories, 0)}</strong> <span>kcal</span></p>
        {calorieTarget !== undefined && (
          <>
            <meter aria-label="Calorías consumidas" min={0} max={Math.max(1, calorieTarget)} value={Math.min(nutrition.totals.calories, Math.max(0, calorieTarget))} />
            <p className="muted diary-caption" role="status">Meta de {formatNumber(calorieTarget, 0)} kcal</p>
            {goalChanged && <button type="button" className="diary-text-button" disabled={savingGoal} onClick={() => void selectGoal(goal.preset)}>Actualizar meta de este día</button>}
          </>
        )}
      </section>
      <dl className="diary-macro-grid">
        {MACROS.map(({ key, label }) => {
          const target = goal?.targets[key]
          return <div key={key}><dt>{label}</dt><dd>{formatMacro(nutrition.totals[key])} g{target !== undefined && <span> / {formatMacro(target)} g</span>}</dd></div>
        })}
      </dl>
      {entries.length > 0 && data.trackedNutrients.length > 0 && (
        <details className="diary-indicators panel">
          <summary>Indicadores</summary>
          <dl>
            {NUTRIENT_FIELDS.filter(({ key }) => data.trackedNutrients.includes(key)).map(({ key, label, unit }) => {
              const missing = nutrition.missing[key] ?? 0
              const amount = MACROS.some((macro) => macro.key === key) ? formatMacro(nutrition.totals[key]) : formatNumber(nutrition.totals[key], 2)
              return (
                <div key={key}>
                  <dt>{label}</dt>
                  <dd>{missing === entries.length ? 'Sin datos' : `${amount} ${unit}`}{missing > 0 && missing < entries.length && <small> · parcial</small>}</dd>
                </div>
              )
            })}
          </dl>
        </details>
      )}
      {choosingGoal && <DiaryDialog title="Asignar meta del día" onClose={() => setChoosingGoal(false)} closeDisabled={savingGoal}>
        <div className="stack">
          {presets.map(({ preset, targets }) => (
            <button type="button" className="button" key={preset} disabled={savingGoal} onClick={() => void selectGoal(preset)}>
              {GOAL_LABELS[preset]} · {formatNumber(targets.calories, 0)} kcal
            </button>
          ))}
        </div>
      </DiaryDialog>}
    </div>
  )
}

function MealCard({ meal, foods, canMove, onAddFood, onEdit, onEditQuantity, onCopy, onDelete, onSaveTemplate, onMove }: {
  meal: Meal
  foods: Food[]
  canMove: boolean
  onAddFood: () => void
  onEdit: () => void
  onEditQuantity: (entry: MealEntry) => void
  onCopy: () => void
  onDelete: () => void
  onSaveTemplate: () => void
  onMove: (entry: MealEntry) => void
}) {
  const foodMap = new Map(foods.map((food) => [food.id, food]))
  const [menuOpen, setMenuOpen] = useState(false)

  function act(action: () => void) {
    setMenuOpen(false)
    action()
  }

  return (
    <article className="panel diary-meal">
      <div className="diary-inline diary-meal-header">
        <div><h3>{meal.name}</h3>{meal.time && <time className="muted diary-caption">{meal.time}</time>}</div>
        <button type="button" className="diary-icon-button" aria-haspopup="dialog" aria-expanded={menuOpen} aria-label={`Acciones de ${meal.name}`} onClick={() => setMenuOpen(true)}>
          <MoreHorizontal size={21} aria-hidden="true" />
        </button>
      </div>
      <ul className="diary-meal-foods">
        {meal.entries.map((entry) => {
          const label = foodLabel(foodMap.get(entry.foodId))
          const amount = `${formatNumber(entry.quantity, 2)} ${entry.unit}`
          return (
            <li key={entry.id}>
              <button className="diary-food-amount" type="button" aria-label={`Editar ${UNIT_NAMES[entry.unit]} de ${label}, ${amount}`} onClick={() => onEditQuantity(entry)}>
                <span>{label}</span>
                <strong>{amount}</strong>
                <Pencil size={14} aria-hidden="true" />
              </button>
              {canMove && <button className="diary-icon-button" type="button" aria-label={`Mover ${label} a otra comida`} onClick={() => onMove(entry)}><ArrowRightLeft size={15} aria-hidden="true" /></button>}
            </li>
          )
        })}
      </ul>
      <button type="button" className="button quiet diary-add-food" aria-label={`Añadir alimento a ${meal.name}`} onClick={onAddFood}>
        <Plus size={16} aria-hidden="true" /> Añadir alimento
      </button>
      <NutritionLine entries={meal.entries} foods={foods} />
      {menuOpen && <DiaryDialog title={`Acciones de ${meal.name}`} className="diary-meal-actions-dialog" onClose={() => setMenuOpen(false)}>
        <div className="diary-meal-actions">
          <button type="button" onClick={() => act(onEdit)}><Pencil size={15} aria-hidden="true" />Editar</button>
          <button type="button" onClick={() => act(onCopy)}><Copy size={15} aria-hidden="true" />Copiar</button>
          <button type="button" onClick={() => act(onSaveTemplate)}><Bookmark size={15} aria-hidden="true" />Guardar como plantilla</button>
          <button type="button" onClick={() => act(onDelete)}><Trash2 size={15} aria-hidden="true" />Borrar comida</button>
        </div>
      </DiaryDialog>}
    </article>
  )
}

function EditEntryQuantity({ meal, entry, foods, update, onClose }: {
  meal: Meal
  entry: MealEntry
  foods: Food[]
  update: UpdateData
  onClose: () => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const [value, setValue] = useState(() => formatNumberInput(entry.quantity))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const quantity = quantityOf(value)
  const unitName = UNIT_NAMES[entry.unit]

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving || quantity === null) return
    setSaving(true)
    setError('')
    const saved = await update((current) => {
      const latestEntry = current.meals.find(({ id }) => id === meal.id)?.entries.find(({ id }) => id === entry.id)
      if (!latestEntry || latestEntry.foodId !== entry.foodId || latestEntry.unit !== entry.unit) {
        throw new Error('El alimento cambió mientras lo editabas.')
      }
      return {
        ...current,
        meals: current.meals.map((item) => item.id === meal.id ? {
          ...item,
          entries: item.entries.map((ingredient) => ingredient.id === entry.id ? { ...ingredient, quantity } : ingredient),
        } : item),
      }
    })
    if (saved) onClose()
    else setError('No se pudo guardar la cantidad. Intenta otra vez.')
    setSaving(false)
  }

  return (
    <DiaryDialog title={`Editar ${unitName}`} onClose={onClose} initialFocus={input} closeDisabled={saving}>
      <form className="stack" onSubmit={save}>
        <h3 className="diary-amount-food">{foodLabel(foods.find(({ id }) => id === entry.foodId))}</h3>
        <label className="field">
          Cantidad en {unitName}
          <input ref={input} inputMode="decimal" value={value} onChange={(event) => setValue(event.target.value)} disabled={saving} />
        </label>
        {quantity === null ? (
          <p className="muted diary-caption">Ingresa una cantidad mayor que cero.</p>
        ) : (
          <NutritionLine entries={[{ ...entry, quantity }]} foods={foods} />
        )}
        {error && <p className="diary-error" role="alert">{error}</p>}
        <button className="button primary" type="submit" disabled={quantity === null || saving}>{saving ? 'Guardando…' : `Guardar ${unitName}`}</button>
      </form>
    </DiaryDialog>
  )
}

type CopyDraft = {
  id: string
  name: string
  time: string
  entries: (DraftEntry & { included: boolean })[]
}

function CopyMeals({ source, date, data, update, onDone }: {
  source: Meal[]
  date: string
  data: AppData
  update: UpdateData
  onDone: (destination: string) => void
}) {
  const [destination, setDestination] = useState(shiftCivilDate(date, 1))
  const [drafts, setDrafts] = useState<CopyDraft[]>(() => source.map((meal) => ({
    id: meal.id,
    name: meal.name,
    time: meal.time ?? '',
    entries: meal.entries.map((entry) => ({ ...entry, quantity: formatNumberInput(entry.quantity), included: true })),
  })))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const destinationCount = data.meals.filter((meal) => meal.date === destination).length
  const pickedMeals = drafts.filter((meal) => meal.entries.some((entry) => entry.included))

  function changeEntry(mealId: string, entryId: string, change: Partial<CopyDraft['entries'][number]>) {
    setDrafts((previous) => previous.map((meal) => (
      meal.id === mealId ? { ...meal, entries: meal.entries.map((entry) => entry.id === entryId ? { ...entry, ...change } : entry) } : meal
    )))
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    if (!destination || !pickedMeals.length) { setError('Elige la fecha y al menos un alimento para copiar.'); return }
    if (pickedMeals.some((meal) => !isValidTime(meal.time) || meal.entries.some((entry) => entry.included && quantityOf(entry.quantity) === null))) {
      setError('Revisa las horas y las cantidades de los alimentos seleccionados.')
      return
    }
    const copies = pickedMeals.map((meal): Meal => ({
      id: createId(),
      date: destination,
      name: meal.name,
      time: meal.time || null,
      entries: meal.entries.flatMap((entry) => {
        const quantity = quantityOf(entry.quantity)
        return entry.included && quantity !== null ? [{ id: createId(), foodId: entry.foodId, quantity, unit: entry.unit }] : []
      }),
    }))

    setSaving(true)
    setError('')
    try {
      if (await update((current) => ({ ...current, meals: [...current.meals, ...copies] }))) onDone(destination)
      else setError('No se pudo guardar la copia. Intenta otra vez.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="stack" noValidate onSubmit={submit}>
      <label className="field">Fecha de destino<input type="date" value={destination} onChange={(event) => setDestination(event.target.value)} required /></label>
      {destinationCount > 0 && <p className="diary-caption muted">Esa fecha ya tiene {destinationCount} {destinationCount === 1 ? 'comida' : 'comidas'}. Se agregarán las nuevas comidas.</p>}
      {drafts.map((meal) => (
        <fieldset className="diary-copy-meal" key={meal.id}>
          <legend>{meal.name}</legend>
          <label className="field">
            Hora <span className="muted">(opcional)</span>
            <input type="time" value={meal.time} onChange={(event) => setDrafts((previous) => previous.map((candidate) => candidate.id === meal.id ? { ...candidate, time: event.target.value } : candidate))} />
          </label>
          {meal.entries.map((entry) => {
            const label = foodLabel(data.foods.find((food) => food.id === entry.foodId))
            return (
              <div className="diary-copy-row" key={entry.id}>
                <label><input type="checkbox" checked={entry.included} onChange={(event) => changeEntry(meal.id, entry.id, { included: event.target.checked })} /><span>{label}</span></label>
                <label className="diary-copy-quantity">
                  <input aria-label={`${UNIT_LABELS[entry.unit]} de ${label} en ${meal.name}`} inputMode="decimal" value={entry.quantity} disabled={!entry.included} onChange={(event) => changeEntry(meal.id, entry.id, { quantity: event.target.value })} /><span>{entry.unit}</span>
                </label>
              </div>
            )
          })}
        </fieldset>
      ))}
      {error && <p className="diary-error" role="alert">{error}</p>}
      <button className="button primary diary-full-width" type="submit" disabled={saving || !pickedMeals.length}>
        {saving ? 'Copiando…' : `Copiar ${pickedMeals.length} ${pickedMeals.length === 1 ? 'comida' : 'comidas'}`}
      </button>
    </form>
  )
}

function SaveTemplate({ meal, update, onDone }: { meal: Meal; update: UpdateData; onDone: () => void }) {
  const [name, setName] = useState(meal.name)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving || !name.trim()) return
    const template: MealTemplate = { id: createId(), name: name.trim(), time: meal.time, entries: freshEntries(meal.entries) }
    setSaving(true)
    if (await update((current) => ({ ...current, templates: [...current.templates, template] }))) onDone()
    else setError('No se pudo guardar la plantilla. Intenta otra vez.')
    setSaving(false)
  }

  return (
    <form className="stack" onSubmit={save}>
      <label className="field">Nombre de la plantilla<input required value={name} onChange={(event) => setName(event.target.value)} /></label>
      {error && <p className="diary-error" role="alert">{error}</p>}
      <button type="submit" className="button primary" disabled={saving || !name.trim()}>Guardar plantilla</button>
    </form>
  )
}

function MoveEntry({ meal, entry, destinationMeals, data, update, onDone }: {
  meal: Meal
  entry: MealEntry
  destinationMeals: Meal[]
  data: AppData
  update: UpdateData
  onDone: () => void
}) {
  const [destination, setDestination] = useState(destinationMeals[0]?.id ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function move(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving || !destination) return
    setSaving(true)
    const moved = await update((current) => {
      const sourceMeal = current.meals.find((candidate) => candidate.id === meal.id)
      const sourceEntry = sourceMeal?.entries.find((candidate) => candidate.id === entry.id)
      if (!sourceMeal || !sourceEntry || !current.meals.some((candidate) => candidate.id === destination)) return current
      return {
        ...current,
        meals: current.meals.flatMap((candidate) => {
          if (candidate.id === destination) {
            const movedEntry = { ...sourceEntry, id: createId() }
            return [{ ...candidate, entries: [...candidate.entries, movedEntry] }]
          }
          if (candidate.id !== meal.id) return [candidate]
          const entries = candidate.entries.filter((item) => item.id !== sourceEntry.id)
          return entries.length ? [{ ...candidate, entries }] : []
        }),
      }
    })
    if (moved) onDone()
    else setError('No se pudo mover el alimento. Intenta otra vez.')
    setSaving(false)
  }

  return (
    <form className="stack" onSubmit={move}>
      <p>{foodLabel(data.foods.find((food) => food.id === entry.foodId))} · {formatNumber(entry.quantity, 2)} {entry.unit}</p>
      <label className="field">
        Comida de destino
        <select value={destination} onChange={(event) => setDestination(event.target.value)}>
          {destinationMeals.map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.name}{candidate.time ? ` · ${candidate.time}` : ''}</option>)}
        </select>
      </label>
      {meal.entries.length === 1 && <p className="muted diary-caption">{meal.name} saldrá del diario al mover su último alimento.</p>}
      {error && <p className="diary-error" role="alert">{error}</p>}
      <button type="submit" className="button primary" disabled={saving || !destination}>Mover alimento</button>
    </form>
  )
}

export function DeleteDiaryItem({ message, label, onConfirm, onCancel }: {
  message: string
  label: string
  onConfirm: () => Promise<boolean>
  onCancel: () => void
}) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  return (
    <div className="stack">
      <p>{message}</p>
      {error && <p className="diary-error" role="alert">{error}</p>}
      <div className="diary-inline diary-confirm-actions">
        <button className="button quiet" type="button" disabled={saving} onClick={onCancel}>Cancelar</button>
        <button
          className="button primary" type="button" disabled={saving}
          onClick={async () => {
            setSaving(true)
            if (!await onConfirm()) setError('No se pudo borrar. Intenta otra vez.')
            setSaving(false)
          }}
        >{label}</button>
      </div>
    </div>
  )
}

type DiaryOverlay =
  | { kind: 'meal'; meal?: Meal }
  | { kind: 'copy'; meals: Meal[] }
  | { kind: 'append' | 'template' | 'delete'; meal: Meal }
  | { kind: 'move' | 'quantity'; meal: Meal; entry: MealEntry }

export function Diary({ data, update, date, setDate }: {
  data: AppData
  update: UpdateData
  date: string
  setDate: (date: string) => void
}) {
  const [overlay, setOverlay] = useState<DiaryOverlay | null>(null)
  const [savingMeal, setSavingMeal] = useState(false)
  const swipeOrigin = useRef<{ id: number; x: number; y: number } | null>(null)
  const meals = data.meals.filter((meal) => meal.date === date)
  const entries = meals.flatMap((meal) => meal.entries)
  const loggedDates = useMemo(() => new Set(data.meals.filter((meal) => meal.entries.length > 0).map((meal) => meal.date)), [data.meals])
  const today = todayKey()
  const close = () => setOverlay((current) => current === overlay ? null : current)

  function startSwipe(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.pointerType === 'mouse') return
    swipeOrigin.current = null
    if (document.documentElement.classList.contains('dialog-page-locked')) return
    if (event.clientX < 18 || event.clientX > window.innerWidth - 18) return
    if (event.target instanceof Element && event.target.closest('button, a, input, select, textarea, label, summary, dialog')) return
    swipeOrigin.current = { id: event.pointerId, x: event.clientX, y: event.clientY }
  }

  function finishSwipe(event: PointerEvent<HTMLDivElement>) {
    const origin = swipeOrigin.current
    if (!origin || origin.id !== event.pointerId) return
    swipeOrigin.current = null
    if (document.documentElement.classList.contains('dialog-page-locked')) return
    const x = event.clientX - origin.x
    const y = event.clientY - origin.y
    if (Math.abs(x) < 58 || Math.abs(x) < Math.abs(y) * 1.5) return
    const destination = shiftCivilDate(date, x > 0 ? -1 : 1)
    if (destination === date) return
    setDate(destination)
    window.scrollTo(0, 0)
  }

  function addFoodToCatalog(food: Food) {
    return update((current) => ({ ...current, foods: [...current.foods, food] }))
  }

  async function commitMeal(change: Parameters<UpdateData>[0]) {
    setSavingMeal(true)
    try {
      const saved = await update(change)
      if (saved) close()
      return saved
    } finally {
      setSavingMeal(false)
    }
  }

  function saveMeal(fields: MealFields, existing?: Meal) {
    const meal: Meal = { ...fields, id: existing?.id ?? createId(), date: existing?.date ?? date }
    return commitMeal((current) => ({
      ...current,
      meals: existing ? current.meals.map((candidate) => candidate.id === meal.id ? meal : candidate) : [...current.meals, meal],
    }))
  }

  function appendToMeal(meal: Meal, addedEntries: MealEntry[]) {
    return commitMeal((current) => {
      const existing = current.meals.find(({ id }) => id === meal.id)
      if (!existing || existing.date !== meal.date) throw new Error('La comida que estás editando ya no está disponible.')
      return {
        ...current,
        meals: current.meals.map((item) => item.id === meal.id ? { ...item, entries: [...item.entries, ...addedEntries] } : item),
      }
    })
  }

  return (
    <div
      className="stack diary-view"
      onPointerDown={startSwipe}
      onPointerUp={finishSwipe}
      onPointerCancel={(event) => {
        if (swipeOrigin.current?.id === event.pointerId) swipeOrigin.current = null
      }}
    >
      <header className="diary-page-header">
        <div>
          <h1>{today === date ? 'Hoy' : 'Diario'}</h1>
          <p className="muted">{dayLabel(date)}</p>
        </div>
        <div className="diary-date-actions">
          {date !== today && <button type="button" className="diary-text-button" onClick={() => setDate(today)}>Volver a Hoy</button>}
          <DiaryCalendar date={date} today={today} loggedDates={loggedDates} setDate={setDate} />
        </div>
      </header>

      <DayGoals data={data} update={update} date={date} entries={entries} />

      <section className="stack diary-meals" aria-label="Comidas del día">
        <div className="diary-inline">
          <h2>Comidas del día</h2>
          {meals.length > 0 && <button className="button quiet" type="button" onClick={() => setOverlay({ kind: 'copy', meals })}><Copy size={16} aria-hidden="true" />Copiar día</button>}
        </div>
        {meals.map((meal) => <MealCard
          key={meal.id}
          meal={meal}
          foods={data.foods}
          canMove={meals.length > 1}
          onAddFood={() => setOverlay({ kind: 'append', meal })}
          onEdit={() => setOverlay({ kind: 'meal', meal })}
          onEditQuantity={(entry) => setOverlay({ kind: 'quantity', meal, entry })}
          onCopy={() => setOverlay({ kind: 'copy', meals: [meal] })}
          onSaveTemplate={() => setOverlay({ kind: 'template', meal })}
          onDelete={() => setOverlay({ kind: 'delete', meal })}
          onMove={(entry) => setOverlay({ kind: 'move', meal, entry })}
        />)}
        {meals.length === 0 && <p className="muted">Aún no hay comidas registradas para esta fecha.</p>}
        <button className="button primary diary-full-width" type="button" onClick={() => setOverlay({ kind: 'meal' })}><Plus size={18} aria-hidden="true" />Añadir comida</button>
      </section>

      {overlay?.kind === 'append' && <DiaryDialog title={`Añadir a ${overlay.meal.name}`} onClose={close} closeDisabled={savingMeal}>
        <MealComposer
          foodCatalog={data.foods}
          appendTo={overlay.meal}
          onSave={({ entries }) => appendToMeal(overlay.meal, entries)}
          onAddFood={addFoodToCatalog}
          submitLabel="Guardar alimentos"
        />
      </DiaryDialog>}
      {overlay?.kind === 'quantity' && <EditEntryQuantity meal={overlay.meal} entry={overlay.entry} foods={data.foods} update={update} onClose={close} />}
      {overlay?.kind === 'meal' && <DiaryDialog title={overlay.meal ? 'Editar comida' : 'Nueva comida'} onClose={close} closeDisabled={savingMeal}>
        <p className="muted diary-caption diary-composer-date">{dayLabel(date)}</p>
        <MealComposer
          foodCatalog={data.foods}
          initial={overlay.meal}
          onSave={(meal) => saveMeal(meal, overlay.meal)}
          onAddFood={addFoodToCatalog}
          submitLabel="Guardar comida"
        />
      </DiaryDialog>}
      {overlay?.kind === 'copy' && <DiaryDialog title={overlay.meals.length > 1 ? 'Copiar día' : 'Copiar comida'} onClose={close}>
        <CopyMeals data={data} date={date} source={overlay.meals} update={update} onDone={(destination) => { setDate(destination); close() }} />
      </DiaryDialog>}
      {overlay?.kind === 'template' && <DiaryDialog title="Guardar como plantilla" onClose={close}>
        <SaveTemplate meal={overlay.meal} update={update} onDone={close} />
      </DiaryDialog>}
      {overlay?.kind === 'delete' && <DiaryDialog title="Borrar comida" onClose={close}>
        <DeleteDiaryItem
          message={`¿Quieres borrar «${overlay.meal.name}» del diario?`}
          label="Borrar comida"
          onCancel={close}
          onConfirm={async () => {
            const saved = await update((current) => ({ ...current, meals: current.meals.filter((meal) => meal.id !== overlay.meal.id) }))
            if (saved) close()
            return saved
          }}
        />
      </DiaryDialog>}
      {overlay?.kind === 'move' && <DiaryDialog title="Mover alimento" onClose={close}>
        <MoveEntry data={data} meal={overlay.meal} entry={overlay.entry} destinationMeals={meals.filter((meal) => meal.id !== overlay.meal.id)} update={update} onDone={close} />
      </DiaryDialog>}
    </div>
  )
}
