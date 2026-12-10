import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent, PointerEvent } from 'react'
import { ArrowRightLeft, Bookmark, ChevronDown, Copy, Flame, MoreHorizontal, Pencil, Plus, Search, Trash2, Undo2, X } from 'lucide-react'
import {
  calculateNutrition, createId, formatMacro, formatNumber, formatNumberInput, goalStateForDate, NUTRIENT_FIELDS, parseNumber, recentDiaryFoods, sameGoalTargets, todayKey,
} from '../model'
import type { AppData, Food, GoalKind, Meal, MealEntry, MealTemplate, UpdateData } from '../model'
import { countLoggingStreak, shiftCivilDate } from '../calendar'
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

const GOAL_LABELS = { daily: 'Meta diaria', training: 'Entreno', rest: 'Descanso' }
const UNIT_NAMES = { g: 'gramos', ml: 'mililitros' } as const
const UNIT_LABELS = { g: 'Gramos', ml: 'Mililitros' } as const
const dayFormatter = new Intl.DateTimeFormat('es-CL', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })
const abbreviatedDate = new Intl.DateTimeFormat('es-CL', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const shortDate = new Intl.DateTimeFormat('es-CL', { day: 'numeric', month: 'long', timeZone: 'UTC' })
const shortDateWithYear = new Intl.DateTimeFormat('es-CL', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

export function dayLabel(date: string) {
  const label = dayFormatter.format(new Date(`${date}T00:00:00Z`))
  return label.charAt(0).toUpperCase() + label.slice(1)
}

function mealLabel(meal: Pick<Meal, 'id' | 'name'>, meals: Meal[]) {
  if (meal.name) return meal.name
  const position = meals.findIndex(({ id }) => id === meal.id)
  return position === -1 ? 'Comida' : `Comida ${position + 1}`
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
      <div><dt>Calorías</dt><dd>{formatNumber(totals.calories, 0)} <span className="diary-nutrition-unit">kcal</span></dd></div>
      {MACROS.map(({ key, label }) => (
        <div key={key}><dt>{label}</dt><dd>{formatMacro(totals[key])} g</dd></div>
      ))}
    </dl>
  )
}

type MealFields = Pick<Meal, 'name' | 'time' | 'entries'>
type DraftEntry = Omit<MealEntry, 'quantity'> & { quantity: string }

export function MealComposer({
  date, setDate, foodCatalog, initial, appendTo, recentFoods = [], nameOptional = false, allowEmpty = false, onSave, onAddFood, submitLabel,
}: {
  date?: string
  setDate?: (date: string) => void
  foodCatalog: Food[]
  initial?: MealFields
  appendTo?: boolean
  recentFoods?: Food[]
  nameOptional?: boolean
  allowEmpty?: boolean
  onSave: (meal: MealFields) => Promise<boolean>
  onAddFood: (food: Food) => Promise<boolean>
  submitLabel: string
}) {
  const [name, setName] = useState(initial?.name ?? '')
  const [time, setTime] = useState(initial?.time ?? '')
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
  const showingRecents = appendTo && filter === ''
  const results = showingRecents ? recentFoods : availableFoods.filter((food) => searchable(foodLabel(food)).includes(filter))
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
    if (!nameOptional && !appendTo && !name.trim()) { setError('Escribe el nombre de la comida.'); return }
    if (!isValidTime(time)) { setError('Escribe una hora válida.'); return }
    if (date === '') { setError('Elige la fecha de la comida.'); return }
    if (!allowEmpty && !entries.length) { setError('Añade al menos un alimento.'); return }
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
          <span>Nombre {nameOptional && <span className="muted">(opcional)</span>}</span>
          <input autoComplete="off" value={name} onChange={(event) => setName(event.target.value)} required={!nameOptional} />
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
          <input
            id={searchId}
            autoComplete="off"
            type="search"
            value={query}
            placeholder="Buscar por nombre o marca"
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => { if (appendTo && event.key === 'Enter') event.preventDefault() }}
          />
        </div>
        {showingRecents && results.length > 0 && <p className="muted diary-caption">Recientes</p>}
        {results.length > 0 ? (
          <ul className="diary-search-results" aria-label={showingRecents ? 'Alimentos recientes' : 'Resultados del catálogo'}>
            {results.map((food) => (
              <li key={food.id}>
                <button type="button" onClick={() => selectFood(food)}>
                  <span><strong>{food.name}</strong>{food.brand && <small>{food.brand}</small>}</span>
                  <small>{formatNumber(food.nutrition.calories ?? 0, 2)} kcal / 100 {food.unit}</small>
                </button>
              </li>
            ))}
          </ul>
        ) : !showingRecents && <p className="muted diary-caption">{availableFoods.length ? 'No encontramos alimentos para esa búsqueda.' : 'Aún no hay alimentos disponibles en el catálogo.'}</p>}
        <button className={appendTo ? 'diary-text-button diary-create-food' : 'button quiet'} type="button" onClick={() => setCreatingFood(true)}><Plus size={16} aria-hidden="true" />Crear alimento</button>
      </div>

      {previews.length > 0 && <div className="diary-subtotal">
        <h3>{appendTo ? 'Subtotal de los alimentos nuevos' : 'Subtotal'}</h3>
        <NutritionLine entries={previews} foods={foodCatalog} />
      </div>}
      {error && <p className="diary-error" role="alert">{error}</p>}
      {(!appendTo || entries.length > 0) && <button className="button primary diary-full-width" type="submit" disabled={saving}>{saving ? 'Guardando…' : submitLabel}</button>}
    </form>
  )
}

function DayGoals({ data, date, today, update, entries }: {
  data: AppData
  date: string
  today: string
  update: UpdateData
  entries: MealEntry[]
}) {
  const [choosingGoal, setChoosingGoal] = useState(false)
  const [savingGoal, setSavingGoal] = useState(false)
  const nutrition = calculateNutrition(entries, data.foods)
  const indicators = NUTRIENT_FIELDS.filter(({ key }) => data.trackedNutrients.includes(key)).map((field) => {
    const { key } = field
    const missing = nutrition.missing[key] ?? 0
    const total = nutrition.totals[key]
    const { min, max } = data.nutrientLimits?.[key] ?? {}
    const warning = max !== undefined && total > max ? 'Sobre el máximo'
      : min !== undefined && missing === 0 && total < min ? 'Bajo el mínimo' : ''
    const amount = MACROS.some((macro) => macro.key === key) ? formatMacro(total) : formatNumber(total, 2)
    return { ...field, missing, amount, warning }
  })
  const warnings = indicators.filter(({ warning }) => warning).length
  const { goal, presets: availablePresets } = goalStateForDate(data, date)
  const historical = date < today
  const presets = (['training', 'rest'] as const).flatMap((preset) => {
    const targets = availablePresets?.[preset]
    return targets ? [{ preset, targets }] : []
  })
  const onlyPreset = presets.length === 1 ? presets[0].preset : undefined
  const alternative = goal?.preset === 'training' ? 'rest' : 'training'
  const calorieTarget = goal?.targets.calories
  const currentPreset = goal?.preset === 'daily' ? undefined : goal?.preset
  const currentTargets = currentPreset && availablePresets?.[currentPreset]
  const goalChanged = goal && currentTargets && !sameGoalTargets(goal.targets, currentTargets)

  async function selectGoal(preset: GoalKind) {
    if (savingGoal) return
    setSavingGoal(true)
    try {
      const saved = await update((current) => {
        const targets = goalStateForDate(current, date).presets?.[preset]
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
          <div className="diary-energy-heading">
            <p className="muted diary-caption">Calorías del día</p>
            <p className="diary-energy-total">
              <strong>{formatNumber(nutrition.totals.calories, 0)}</strong>
              <span role={calorieTarget === undefined ? undefined : 'status'} aria-label={calorieTarget === undefined ? undefined : `Meta de ${formatNumber(calorieTarget, 0)} kcal`}>
                {calorieTarget === undefined ? ' kcal' : ` / ${formatNumber(calorieTarget, 0)} kcal`}
              </span>
            </p>
          </div>
          {goal ? (
            availablePresets?.[alternative] ? (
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
          ) : presets.length > 0 ? (
            <button
              className="button quiet diary-goal-toggle"
              type="button"
              aria-label={historical ? 'Sin meta asignada. Asignar meta de este día' : undefined}
              onClick={() => onlyPreset && !historical ? void selectGoal(onlyPreset) : setChoosingGoal(true)}
              disabled={savingGoal}
            >
              {historical ? 'Sin meta asignada' : onlyPreset ? `Asignar ${GOAL_LABELS[onlyPreset]}` : 'Asignar meta'}
            </button>
          ) : historical && <span className="muted diary-caption">Sin meta asignada</span>}
        </div>
        {calorieTarget !== undefined && (
          <>
            <meter aria-label="Calorías consumidas" min={0} max={Math.max(1, calorieTarget)} value={Math.min(nutrition.totals.calories, Math.max(0, calorieTarget))} />
            {goalChanged && currentPreset && <button type="button" className="diary-text-button" disabled={savingGoal} onClick={() => void selectGoal(currentPreset)}>Actualizar meta de este día</button>}
          </>
        )}
        <dl className="diary-macro-grid">
          {MACROS.map(({ key, label }) => {
            const target = goal?.targets[key]
            return <div key={key}><dt>{label}</dt><dd>{formatMacro(nutrition.totals[key])}&nbsp;g{target !== undefined && <span> / {formatMacro(target)}&nbsp;g</span>}</dd></div>
          })}
        </dl>
      </section>
      {entries.length > 0 && indicators.length > 0 && (
        <details className="diary-indicators" key={date}>
          <summary><span>Indicadores</span>{warnings > 0 && <small className="diary-indicator-warning">{warnings} por revisar</small>}<ChevronDown size={16} aria-hidden="true" /></summary>
          <dl>
            {indicators.map(({ key, label, unit, missing, amount, warning }) => (
              <div key={key}>
                <dt>{label}</dt>
                <dd>
                  {missing === entries.length ? 'Sin datos' : `${amount} ${unit}`}
                  {missing > 0 && missing < entries.length && <small> · parcial</small>}
                  {warning && <small className="diary-indicator-warning"> · {warning}</small>}
                </dd>
              </div>
            ))}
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

function MealCard({ meal, title, foods, onAddFood, onEdit, onEditQuantity, onCopy, onDelete, onSaveTemplate }: {
  meal: Meal
  title: string
  foods: Food[]
  onAddFood: () => void
  onEdit: () => void
  onEditQuantity: (entry: MealEntry) => void
  onCopy: () => void
  onDelete: () => void
  onSaveTemplate: () => void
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
        <h3>{title}{meal.time && <time className="muted diary-caption" dateTime={meal.time}> · {meal.time}</time>}</h3>
        <div className="diary-meal-controls">
          <button type="button" className="diary-icon-button" aria-haspopup="dialog" aria-label={`Añadir alimento a ${title}`} title="Añadir alimento" onClick={onAddFood}>
            <Plus size={21} aria-hidden="true" />
          </button>
          <button type="button" className="diary-icon-button" aria-haspopup="dialog" aria-expanded={menuOpen} aria-label={`Acciones de ${title}`} onClick={() => setMenuOpen(true)}>
            <MoreHorizontal size={21} aria-hidden="true" />
          </button>
        </div>
      </div>
      {meal.entries.length > 0 && <ul className="diary-meal-foods">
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
            </li>
          )
        })}
      </ul>}
      {meal.entries.length > 0 && <NutritionLine entries={meal.entries} foods={foods} />}
      {menuOpen && <DiaryDialog title={`Acciones de ${title}`} className="diary-meal-actions-dialog" onClose={() => setMenuOpen(false)}>
        <div className="diary-meal-actions">
          <button type="button" onClick={() => act(onEdit)}><Pencil size={15} aria-hidden="true" />Editar</button>
          {meal.entries.length > 0 && <>
            <button type="button" onClick={() => act(onCopy)}><Copy size={15} aria-hidden="true" />Copiar</button>
            <button type="button" onClick={() => act(onSaveTemplate)}><Bookmark size={15} aria-hidden="true" />Guardar como plantilla</button>
          </>}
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
  const cancelRemove = useRef<HTMLButtonElement>(null)
  const removeAction = useRef<HTMLButtonElement>(null)
  const [value, setValue] = useState(() => formatNumberInput(entry.quantity))
  const [confirmingRemoval, setConfirmingRemoval] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const quantity = quantityOf(value)
  const unitName = UNIT_NAMES[entry.unit]
  const label = foodLabel(foods.find(({ id }) => id === entry.foodId))

  useLayoutEffect(() => {
    if (confirmingRemoval) cancelRemove.current?.focus()
  }, [confirmingRemoval])

  async function save(nextQuantity: number | null) {
    if (saving) return
    setSaving(true)
    setError('')
    const saved = await update((current) => {
      const latestMeal = current.meals.find(({ id }) => id === meal.id)
      const latestEntry = latestMeal?.entries.find(({ id }) => id === entry.id)
      if (!latestEntry || latestEntry.foodId !== entry.foodId || latestEntry.unit !== entry.unit) {
        throw new Error('El alimento cambió mientras lo editabas.')
      }
      return {
        ...current,
        meals: current.meals.map((item) => item.id === meal.id ? {
          ...item,
          entries: nextQuantity === null
            ? item.entries.filter(({ id }) => id !== entry.id)
            : item.entries.map((ingredient) => ingredient.id === entry.id ? { ...ingredient, quantity: nextQuantity } : ingredient),
        } : item),
      }
    })
    if (saved) onClose()
    else setError(nextQuantity === null ? 'No se pudo quitar el alimento. Intenta otra vez.' : 'No se pudo guardar la cantidad. Intenta otra vez.')
    setSaving(false)
  }

  return (
    <DiaryDialog title={confirmingRemoval ? 'Quitar alimento' : `Editar ${unitName}`} onClose={onClose} initialFocus={input} closeDisabled={saving}>
      {confirmingRemoval && <div className="stack">
        <p>¿Quitar «{label}» de esta comida?</p>
        {error && <p className="diary-error" role="alert">{error}</p>}
        <div className="diary-inline diary-confirm-actions">
          <button ref={cancelRemove} className="button quiet" type="button" disabled={saving} onClick={() => {
            setConfirmingRemoval(false)
            setError('')
            requestAnimationFrame(() => removeAction.current?.focus())
          }}>Cancelar</button>
          <button className="button primary" type="button" disabled={saving} onClick={() => void save(null)}>{saving ? 'Quitando…' : 'Quitar'}</button>
        </div>
      </div>}
      <div hidden={confirmingRemoval}>
        <form className="stack" onSubmit={(event) => {
          event.preventDefault()
          if (quantity !== null) void save(quantity)
        }}>
          <h3 className="diary-amount-food">{label}</h3>
          <label className="field">
            Cantidad en {unitName}
            <input ref={input} inputMode="decimal" value={value} onChange={(event) => setValue(event.target.value)} disabled={saving} />
          </label>
          {quantity === null ? (
            <p className="muted diary-caption">Ingresa una cantidad mayor que cero.</p>
          ) : (
            <NutritionLine entries={[{ ...entry, quantity }]} foods={foods} />
          )}
          {!confirmingRemoval && error && <p className="diary-error" role="alert">{error}</p>}
          <button className="button primary" type="submit" disabled={quantity === null || saving}>{saving ? 'Guardando…' : `Guardar ${unitName}`}</button>
          <button ref={removeAction} className="diary-text-button diary-remove-food" type="button" disabled={saving} onClick={() => {
            setError('')
            setConfirmingRemoval(true)
          }}><Trash2 size={15} aria-hidden="true" />Quitar de la comida</button>
        </form>
      </div>
    </DiaryDialog>
  )
}

type CopyDraft = {
  id: string
  name: string
  time: string
  entries: (DraftEntry & { included: boolean })[]
}

function CopyMeals({ source, dateMeals, date, data, update, onDone }: {
  source: Meal[]
  dateMeals: Meal[]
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
          <legend>{mealLabel(meal, dateMeals)}</legend>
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
                  <input aria-label={`${UNIT_LABELS[entry.unit]} de ${label} en ${mealLabel(meal, dateMeals)}`} inputMode="decimal" value={entry.quantity} disabled={!entry.included} onChange={(event) => changeEntry(meal.id, entry.id, { quantity: event.target.value })} /><span>{entry.unit}</span>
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

function SaveTemplate({ meal, title, update, onDone }: { meal: Meal; title: string; update: UpdateData; onDone: () => void }) {
  const [name, setName] = useState(title)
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
  | { kind: 'quantity'; meal: Meal; entry: MealEntry }

type DaySwipe = {
  id: number
  x: number
  y: number
  axis?: 'horizontal' | 'vertical'
  offset: number
}

function DiaryStreak({ today, loggedDates }: { today: string; loggedDates: ReadonlySet<string> }) {
  const streak = countLoggingStreak(today, loggedDates)
  const recent = Array.from({ length: 7 }, (_, index) => shiftCivilDate(today, index - 6))
  const todayLogged = loggedDates.has(today)
  const previousTodayLogged = useRef(todayLogged)
  const currentDot = useRef<HTMLSpanElement>(null)

  useLayoutEffect(() => {
    if (todayLogged && !previousTodayLogged.current && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      currentDot.current?.animate([{ scale: '1' }, { scale: '1.2' }, { scale: '1' }], { duration: 300 })
    }
    previousTodayLogged.current = todayLogged
  }, [todayLogged])

  return (
    <div className="diary-streak">
      <p role="status" aria-label="Racha">
        <Flame size={15} strokeWidth={1.7} aria-hidden="true" />
        <strong>{formatNumber(streak, 0)}</strong>
        <span className="diary-streak-label"> {streak === 1 ? 'día seguido' : 'días seguidos'}</span>
      </p>
      <div className="diary-streak-dots" role="img" aria-label={`Últimos siete días. ${recent.map((day) => `${day === today ? 'Hoy, ' : ''}${dayLabel(day)} ${loggedDates.has(day) ? 'con registro' : 'sin registro'}`).join(', ')}`}>
        {recent.map((day) => {
          const isToday = day === today
          return <span key={day} ref={isToday ? currentDot : undefined} data-today={isToday ? '' : undefined} data-logged={loggedDates.has(day)} aria-hidden="true" />
        })}
      </div>
    </div>
  )
}

export function Diary({ data, update, date, setDate }: {
  data: AppData
  update: UpdateData
  date: string
  setDate: (date: string) => void
}) {
  const [overlay, setOverlay] = useState<DiaryOverlay | null>(null)
  const [savingMeal, setSavingMeal] = useState(false)
  const dayContent = useRef<HTMLDivElement>(null)
  const swipeOrigin = useRef<DaySwipe | null>(null)
  const swipeAnimation = useRef<Animation | null>(null)
  const nextSlide = useRef<{ date: string; direction: number } | null>(null)
  const meals = data.meals.filter((meal) => meal.date === date)
  const mealsWithFood = meals.filter((meal) => meal.entries.length > 0)
  const entries = meals.flatMap((meal) => meal.entries)
  const loggedDates = useMemo(() => new Set(data.meals.filter((meal) => meal.entries.length > 0).map((meal) => meal.date)), [data.meals])
  const today = todayKey()
  const relativeDate = today === date ? 'Hoy' : date === shiftCivilDate(today, -1) ? 'Ayer' : date === shiftCivilDate(today, 1) ? 'Mañana' : null
  const dateFormatter = relativeDate ? abbreviatedDate : date.slice(0, 4) === today.slice(0, 4) ? shortDate : shortDateWithYear
  const formattedDate = dateFormatter.format(new Date(`${date}T00:00:00Z`))
  const close = () => setOverlay((current) => current === overlay ? null : current)

  useLayoutEffect(() => {
    const slide = nextSlide.current
    if (!slide) return
    nextSlide.current = null
    if (slide.date !== date) return
    swipeAnimation.current = dayContent.current?.animate(
      [{ transform: `translateX(${slide.direction * 52}px)`, opacity: .68 }, { transform: 'translateX(0)', opacity: 1 }],
      { duration: 200, easing: 'ease-out' },
    ) ?? null
  }, [date])

  function startSwipe(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.pointerType === 'mouse') return
    swipeOrigin.current = null
    if (document.documentElement.classList.contains('dialog-page-locked')) return
    if (event.clientX < 18 || event.clientX > window.innerWidth - 18) return
    if (event.target instanceof Element && event.target.closest('button, a, input, select, textarea, label, summary, dialog')) return
    swipeAnimation.current?.cancel()
    swipeOrigin.current = { id: event.pointerId, x: event.clientX, y: event.clientY, offset: 0 }
  }

  function moveSwipe(event: PointerEvent<HTMLDivElement>) {
    const origin = swipeOrigin.current
    if (!origin || origin.id !== event.pointerId || origin.axis === 'vertical') return
    const x = event.clientX - origin.x
    const y = event.clientY - origin.y
    if (!origin.axis && Math.max(Math.abs(x), Math.abs(y)) >= 9) {
      origin.axis = Math.abs(x) >= Math.abs(y) * 1.5 ? 'horizontal' : 'vertical'
    }
    if (origin.axis !== 'horizontal' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    origin.offset = Math.sign(x) * Math.min(48, Math.abs(x) * .29)
    if (dayContent.current) dayContent.current.style.transform = `translateX(${origin.offset}px)`
  }

  function resetSwipe(origin: DaySwipe, settle = false) {
    swipeOrigin.current = null
    const content = dayContent.current
    if (!content) return
    content.style.removeProperty('transform')
    if (settle && origin.offset !== 0) {
      swipeAnimation.current = content.animate(
        [{ transform: `translateX(${origin.offset}px)` }, { transform: 'translateX(0)' }],
        { duration: 150, easing: 'ease-out' },
      )
    }
  }

  function finishSwipe(event: PointerEvent<HTMLDivElement>) {
    const origin = swipeOrigin.current
    if (!origin || origin.id !== event.pointerId) return
    const x = event.clientX - origin.x
    const y = event.clientY - origin.y
    const destination = shiftCivilDate(date, x > 0 ? -1 : 1)
    if (document.documentElement.classList.contains('dialog-page-locked') || origin.axis === 'vertical' ||
      Math.abs(x) < 58 || Math.abs(x) < Math.abs(y) * 1.5 || destination === date) {
      resetSwipe(origin, true)
      return
    }
    resetSwipe(origin)
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      nextSlide.current = { date: destination, direction: -Math.sign(x) }
    }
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
      onPointerMove={moveSwipe}
      onPointerUp={finishSwipe}
      onPointerCancel={(event) => {
        const origin = swipeOrigin.current
        if (origin?.id === event.pointerId) resetSwipe(origin, true)
      }}
    >
      <div className="diary-day stack" ref={dayContent}>
        <header className="diary-page-header">
          <div className="diary-date-heading">
            <h1>{relativeDate ?? <time dateTime={date}>{formattedDate}</time>}</h1>
            {relativeDate && date !== today && <time className="muted" dateTime={date}>{formattedDate}</time>}
          </div>
          <DiaryStreak today={today} loggedDates={loggedDates} />
          <div className="diary-date-actions">
            {date !== today && <button type="button" className="diary-icon-button" title="Volver a Hoy" aria-label="Volver a Hoy" onClick={() => setDate(today)}><Undo2 size={17} aria-hidden="true" /></button>}
            <DiaryCalendar date={date} today={today} loggedDates={loggedDates} setDate={setDate} />
          </div>
        </header>

        <DayGoals key={date} data={data} update={update} date={date} today={today} entries={entries} />

        <section className="stack diary-meals" aria-label="Comidas del día">
          <div className="diary-inline diary-meals-heading">
            <h2>Comidas del día</h2>
            {mealsWithFood.length > 0 && <button className="diary-text-button diary-copy-day" type="button" onClick={() => setOverlay({ kind: 'copy', meals: mealsWithFood })}><Copy size={15} aria-hidden="true" />Copiar día</button>}
          </div>
          {meals.map((meal) => <MealCard
            key={meal.id}
            meal={meal}
            title={mealLabel(meal, meals)}
            foods={data.foods}
            onAddFood={() => setOverlay({ kind: 'append', meal })}
            onEdit={() => setOverlay({ kind: 'meal', meal })}
            onEditQuantity={(entry) => setOverlay({ kind: 'quantity', meal, entry })}
            onCopy={() => setOverlay({ kind: 'copy', meals: [meal] })}
            onSaveTemplate={() => setOverlay({ kind: 'template', meal })}
            onDelete={() => setOverlay({ kind: 'delete', meal })}
          />)}
          {meals.length === 0 && <p className="muted">Aún no hay comidas registradas para esta fecha.</p>}
          <button className="button primary diary-full-width" type="button" onClick={() => setOverlay({ kind: 'meal' })}><Plus size={18} aria-hidden="true" />Añadir comida</button>
        </section>
      </div>

      {overlay?.kind === 'append' && <DiaryDialog title={`Añadir a ${mealLabel(overlay.meal, meals)}`} onClose={close} closeDisabled={savingMeal}>
        <MealComposer
          foodCatalog={data.foods}
          appendTo
          recentFoods={recentDiaryFoods(data.meals, data.foods, today)}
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
          nameOptional
          allowEmpty={overlay.meal?.entries.length === 0}
          onSave={(meal) => saveMeal(meal, overlay.meal)}
          onAddFood={addFoodToCatalog}
          submitLabel="Guardar comida"
        />
      </DiaryDialog>}
      {overlay?.kind === 'copy' && <DiaryDialog title={overlay.meals.length > 1 ? 'Copiar día' : 'Copiar comida'} onClose={close}>
        <CopyMeals data={data} date={date} dateMeals={meals} source={overlay.meals} update={update} onDone={(destination) => { setDate(destination); close() }} />
      </DiaryDialog>}
      {overlay?.kind === 'template' && <DiaryDialog title="Guardar como plantilla" onClose={close}>
        <SaveTemplate meal={overlay.meal} title={mealLabel(overlay.meal, meals)} update={update} onDone={close} />
      </DiaryDialog>}
      {overlay?.kind === 'delete' && <DiaryDialog title="Borrar comida" onClose={close}>
        <DeleteDiaryItem
          message={`¿Quieres borrar «${mealLabel(overlay.meal, meals)}» del diario?`}
          label="Borrar comida"
          onCancel={close}
          onConfirm={async () => {
            const saved = await update((current) => ({ ...current, meals: current.meals.filter((meal) => meal.id !== overlay.meal.id) }))
            if (saved) close()
            return saved
          }}
        />
      </DiaryDialog>}
    </div>
  )
}
