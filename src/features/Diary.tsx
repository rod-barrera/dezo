import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent, PointerEvent } from 'react'
import { ArrowRightLeft, Bookmark, Copy, Flame, Lock, Pencil, Plus, Search, Trash2, Undo2, X } from 'lucide-react'
import {
  automaticDiaryTime, calculateNutrition, compareDiaryTimes, createId, formatMacro, formatNumber, formatNumberInput, goalStateForDate, isValidTime, parseNumber, requireToday, sameGoalTargets, searchableName, todayKey,
} from '../model'
import type { AppData, Food, GoalKind, Meal, MealEntry, MealTemplate, UpdateData } from '../model'
import { countLoggingStreak, shiftCivilDate } from '../calendar'
import { AppDialog as DiaryDialog } from './AppDialog'
import { DeleteDiaryItem } from './DeleteDiaryItem'
import { DiaryCalendar } from './DiaryCalendar'
import { DiaryTimeField } from './DiaryTimeField'
import { FoodEditor } from './Foods'
import { SupplementDiary } from './SupplementDiary'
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
const abbreviatedMonth = new Intl.DateTimeFormat('es-CL', { month: 'short', timeZone: 'UTC' })

export function dayLabel(date: string) {
  const label = dayFormatter.format(new Date(`${date}T00:00:00Z`))
  return label.charAt(0).toUpperCase() + label.slice(1)
}

function mealLabel(meal: Pick<Meal, 'id' | 'name'>, meals: Meal[]) {
  if (meal.name) return meal.name
  const position = meals.findIndex(({ id }) => id === meal.id)
  return position === -1 ? 'Comida' : `Comida ${position + 1}`
}

export function foodLabel(food: Food | undefined) {
  if (!food) return 'Alimento sin ficha'
  return food.brand ? `${food.name} · ${food.brand}` : food.name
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
  autoTimeDate, foodCatalog, initial, appendTo, recentFoods, nameOptional = false, allowEmpty = false, onSave, onAddFood, submitLabel,
}: {
  autoTimeDate?: string
  foodCatalog: Food[]
  initial?: MealFields
  appendTo?: boolean
  recentFoods: Food[]
  nameOptional?: boolean
  allowEmpty?: boolean
  onSave: (meal: MealFields) => Promise<boolean>
  onAddFood: (food: Food) => Promise<boolean>
  submitLabel: string
}) {
  const [name, setName] = useState(initial?.name ?? '')
  const [openedAt] = useState(() => new Date())
  const [editedTime, setEditedTime] = useState<string>()
  const time = editedTime ?? initial?.time ?? (autoTimeDate ? automaticDiaryTime(autoTimeDate, openedAt) : '')
  const [entries, setEntries] = useState<DraftEntry[]>(() => (
    (initial?.entries ?? []).map((entry) => ({ ...entry, quantity: formatNumberInput(entry.quantity) }))
  ))
  const [query, setQuery] = useState('')
  const [creatingFood, setCreatingFood] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const searchId = useId()
  const foodsById = useMemo(() => new Map(foodCatalog.map((food) => [food.id, food])), [foodCatalog])
  const availableFoods = foodCatalog.filter((food) => !food.archived && !food.draft)
  const filter = searchableName(query)
  const showingRecents = filter === ''
  const results = showingRecents ? recentFoods : availableFoods.filter((food) => searchableName(foodLabel(food)).includes(filter))
  const previews = entries.flatMap((entry) => {
    const quantity = quantityOf(entry.quantity)
    return quantity === null ? [] : [{ ...entry, quantity }]
  })

  function selectFood(food: Food) {
    const entry = { id: createId(), foodId: food.id, unit: food.unit, quantity: '' }
    setEntries((previous) => [...previous, entry])
    setQuery('')
    setError('')
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    if (!nameOptional && !appendTo && !name.trim()) { setError('Escribe el nombre de la comida.'); return }
    if (!isValidTime(time)) { setError('Escribe una hora válida.'); return }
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
      {!appendTo && <div className="diary-composer-fields">
        <label className="field">
          <span>Nombre {nameOptional && <span className="muted">(opcional)</span>}</span>
          <input autoComplete="off" value={name} onChange={(event) => setName(event.target.value)} required={!nameOptional} />
        </label>
        <DiaryTimeField value={time} onChange={setEditedTime} />
      </div>}

      {entries.length > 0 && <div className="stack diary-ingredients">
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
      </div>}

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

function DayGoals({ data, date, today, update, entries, state }: {
  data: AppData
  date: string
  today: string
  update: UpdateData
  entries: MealEntry[]
  state: ReturnType<typeof goalStateForDate>
}) {
  const [choosingGoal, setChoosingGoal] = useState(false)
  const [savingGoal, setSavingGoal] = useState(false)
  const nutrition = calculateNutrition(entries, data.foods)
  const { goal, plan, dayKind, presets: availablePresets } = state
  const editable = date === today
  const hasDayPlan = Boolean(plan?.dayType || plan?.nutrition?.mode === 'by-day' || (plan && dayKind))
  const presets = (['training', 'rest'] as const).flatMap((preset) => {
    const targets = goal?.preset === 'daily' ? goal.targets : availablePresets?.[preset]
    return targets || hasDayPlan ? [{ preset, targets }] : []
  })
  const onlyPreset = presets.length === 1 ? presets[0].preset : undefined
  const alternative = dayKind === 'training' ? 'rest' : 'training'
  const calorieTarget = goal?.targets.calories
  const currentPreset = goal?.preset === 'daily' ? undefined : goal?.preset
  const currentTargets = currentPreset && availablePresets?.[currentPreset]
  const goalChanged = editable && goal && currentTargets && !sameGoalTargets(goal.targets, currentTargets)

  async function selectGoal(preset: GoalKind) {
    if (savingGoal || !editable) return
    setSavingGoal(true)
    try {
      const saved = await update((current) => {
        requireToday(date)
        const effective = goalStateForDate(current, date)
        if (effective.plan) return { ...current, dayOverrides: { ...current.dayOverrides, [date]: preset } }
        const targets = effective.presets?.[preset]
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
    <>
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
          {dayKind ? (
            editable && presets.some(({ preset }) => preset === alternative) ? (
              <button
                className="button quiet diary-goal-toggle"
                type="button"
                aria-label={`Tipo de día, ${GOAL_LABELS[dayKind]}. Cambiar a ${GOAL_LABELS[alternative]}`}
                onClick={() => void selectGoal(alternative)}
                disabled={savingGoal}
              >
                {GOAL_LABELS[dayKind]} <ArrowRightLeft size={15} aria-hidden="true" />
              </button>
            ) : <span className="muted diary-caption">{GOAL_LABELS[dayKind]}</span>
          ) : editable && (hasDayPlan || (goal?.preset !== 'daily' && presets.length > 0)) ? (
            <button
              className="button quiet diary-goal-toggle"
              type="button"
              onClick={() => onlyPreset ? void selectGoal(onlyPreset) : setChoosingGoal(true)}
              disabled={savingGoal}
            >
              {onlyPreset ? `Asignar ${GOAL_LABELS[onlyPreset]}` : 'Asignar meta'}
            </button>
          ) : !editable && !goal && <span className="muted diary-caption">Sin meta asignada</span>}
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
      {editable && choosingGoal && <DiaryDialog title="Asignar meta del día" onClose={() => setChoosingGoal(false)} closeDisabled={savingGoal}>
        <div className="stack">
          {presets.map(({ preset, targets }) => (
            <button type="button" className="button" key={preset} disabled={savingGoal} onClick={() => void selectGoal(preset)}>
              {GOAL_LABELS[preset]}{targets && ` · ${formatNumber(targets.calories, 0)} kcal`}
            </button>
          ))}
        </div>
      </DiaryDialog>}
    </>
  )
}

function MealCard({ meal, title, foods, editable, onAddFood, onEdit, onEditQuantity, onCopy, onDelete, onSaveTemplate }: {
  meal: Meal
  title: string
  foods: Food[]
  editable: boolean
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
        <h3>
          {editable || meal.entries.length > 0 ? (
            <button type="button" className="diary-meal-title" title={`Acciones de ${title}`} aria-haspopup="dialog" aria-expanded={menuOpen} onClick={() => setMenuOpen(true)}>
              {title}
            </button>
          ) : title}
        </h3>
        {meal.time && (
          editable ? (
            <button type="button" className="diary-meal-time diary-entry-time" aria-haspopup="dialog" aria-label={`Editar hora de ${title}, ${meal.time}`} onClick={onEdit}>
              <time dateTime={meal.time}>{meal.time}</time>
            </button>
          ) : (
            <time className="diary-meal-time diary-entry-time" dateTime={meal.time}>{meal.time}</time>
          )
        )}
        {editable && (
          <button type="button" className="diary-icon-button diary-meal-add" aria-haspopup="dialog" aria-label={`Añadir alimento a ${title}`} title="Añadir alimento" onClick={onAddFood}>
            <Plus size={21} aria-hidden="true" />
          </button>
        )}
      </div>
      {meal.entries.length > 0 && <ul className="diary-meal-foods">
        {meal.entries.map((entry) => {
          const label = foodLabel(foodMap.get(entry.foodId))
          const amount = `${formatNumber(entry.quantity, 2)} ${entry.unit}`
          return (
            <li key={entry.id}>
              {editable ? (
                <button className="diary-food-amount" type="button" aria-label={`Editar ${UNIT_NAMES[entry.unit]} de ${label}, ${amount}`} onClick={() => onEditQuantity(entry)}>
                  <span>{label}</span>
                  <strong>{amount}</strong>
                </button>
              ) : <><span>{label}</span><strong>{amount}</strong></>}
            </li>
          )
        })}
      </ul>}
      {meal.entries.length > 0 && <NutritionLine entries={meal.entries} foods={foods} />}
      {menuOpen && <DiaryDialog title={`Acciones de ${title}`} className="diary-meal-actions-dialog" onClose={() => setMenuOpen(false)}>
        <div className="diary-meal-actions">
          {editable && <button type="button" onClick={() => act(onEdit)}><Pencil size={15} aria-hidden="true" />Editar</button>}
          {meal.entries.length > 0 && <>
            <button type="button" onClick={() => act(onCopy)}><Copy size={15} aria-hidden="true" />Copiar</button>
            <button type="button" onClick={() => act(onSaveTemplate)}><Bookmark size={15} aria-hidden="true" />Guardar como plantilla</button>
          </>}
          {editable && <button type="button" onClick={() => act(onDelete)}><Trash2 size={15} aria-hidden="true" />Borrar comida</button>}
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
      if (!latestMeal || !latestEntry || latestEntry.foodId !== entry.foodId || latestEntry.unit !== entry.unit) {
        throw new Error('El alimento cambió mientras lo editabas.')
      }
      requireToday(latestMeal.date)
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
    <DiaryDialog title={confirmingRemoval ? 'Quitar alimento' : `Editar ${unitName}`} onClose={onClose} closeDisabled={saving}>
      {confirmingRemoval && <div className="stack">
        <p>¿Quitar «{label}» de esta comida?</p>
        {error && <p className="diary-error" role="alert">{error}</p>}
        <div className="diary-inline diary-confirm-actions">
          <button ref={cancelRemove} className="button quiet" type="button" disabled={saving} onClick={() => {
            setConfirmingRemoval(false)
            setError('')
            requestAnimationFrame(() => removeAction.current?.focus())
          }}>Cancelar</button>
          <button className="button danger-fill" type="button" disabled={saving} onClick={() => void save(null)}>{saving ? 'Quitando…' : 'Quitar'}</button>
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
            <input inputMode="decimal" value={value} onChange={(event) => setValue(event.target.value)} disabled={saving} />
          </label>
          {quantity === null ? (
            <p className="muted diary-caption">Ingresa una cantidad mayor que cero.</p>
          ) : (
            <NutritionLine entries={[{ ...entry, quantity }]} foods={foods} />
          )}
          {!confirmingRemoval && error && <p className="diary-error" role="alert">{error}</p>}
          <button className="button primary" type="submit" disabled={quantity === null || saving}>{saving ? 'Guardando…' : `Guardar ${unitName}`}</button>
          <button ref={removeAction} className="button danger-outline" type="button" disabled={saving} onClick={() => {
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

function CopyMeals({ source, dateMeals, data, update, onDone }: {
  source: Meal[]
  dateMeals: Meal[]
  data: AppData
  update: UpdateData
  onDone: (destination: string) => void
}) {
  const [destination] = useState(todayKey)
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
    if (!pickedMeals.length) { setError('Elige al menos un alimento para copiar.'); return }
    if (destination !== todayKey()) { setError('Cambió el día. Vuelve a abrir la copia para guardarla en Hoy.'); return }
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
      if (await update((current) => {
        requireToday(destination)
        return { ...current, meals: [...current.meals, ...copies] }
      })) onDone(destination)
      else setError('No se pudo guardar la copia. Intenta otra vez.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="stack" noValidate onSubmit={submit}>
      <p className="diary-caption">Destino · <time dateTime={destination}>{dayLabel(destination)}</time></p>
      {destinationCount > 0 && <p className="diary-caption muted">El destino ya tiene {destinationCount} {destinationCount === 1 ? 'comida' : 'comidas'}. Se agregarán las nuevas comidas.</p>}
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

type DiaryOverlay =
  | { kind: 'meal'; meal?: Meal }
  | { kind: 'copy'; title: 'Copiar día' | 'Copiar comida'; meals: Meal[] }
  | { kind: 'append' | 'template' | 'delete'; meal: Meal }
  | { kind: 'quantity'; meal: Meal; entry: MealEntry }

type DaySwipe = {
  id: number
  x: number
  y: number
  axis?: 'horizontal' | 'vertical'
  offset: number
}

function DiaryStreakCount({ today, loggedDates }: { today: string; loggedDates: ReadonlySet<string> }) {
  const streak = countLoggingStreak(today, loggedDates)

  return (
    <p className="diary-streak-count" data-active={streak > 0} role="status" aria-label="Racha">
      <Flame size={15} strokeWidth={1.7} aria-hidden="true" />
      <strong>{formatNumber(streak, 0)}</strong>
      <span className="visually-hidden"> {streak === 1 ? 'día seguido' : 'días seguidos'}</span>
    </p>
  )
}

export function Diary({ data, update, date, today, loggedDates, recentFoods, setDate }: {
  data: AppData
  update: UpdateData
  date: string
  today: string
  loggedDates: ReadonlySet<string>
  recentFoods: Food[]
  setDate: (date: string) => void
}) {
  const [overlay, setOverlay] = useState<DiaryOverlay | null>(null)
  const [savingMeal, setSavingMeal] = useState(false)
  const dayContent = useRef<HTMLDivElement>(null)
  const swipeOrigin = useRef<DaySwipe | null>(null)
  const blockSwipeClick = useRef(false)
  const swipeAnimation = useRef<Animation | null>(null)
  const nextSlide = useRef<{ date: string; direction: number } | null>(null)
  const meals = data.meals.filter((meal) => meal.date === date).sort(compareDiaryTimes)
  const mealsWithFood = meals.filter((meal) => meal.entries.length > 0)
  const entries = meals.flatMap((meal) => meal.entries)
  const dayGoals = goalStateForDate(data, date)
  const editable = date === today
  const relativeDate = today === date ? 'Hoy' : date === shiftCivilDate(today, -1) ? 'Ayer' : date === shiftCivilDate(today, 1) ? 'Mañana' : null
  const year = date.slice(0, 4)
  const month = abbreviatedMonth.format(new Date(`${date}T00:00:00Z`)).replace(/\.$/, '')
  const formattedDate = `${Number(date.slice(-2))} ${month}`
  const close = () => setOverlay((current) => current === overlay ? null : current)

  useLayoutEffect(() => {
    setOverlay(null)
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
    if (!event.isPrimary) return
    blockSwipeClick.current = false
    swipeOrigin.current = null
    if (event.pointerType === 'mouse') return
    if (document.documentElement.classList.contains('dialog-page-locked')) return
    if (event.target instanceof Element && event.target.closest('input, select, textarea, [contenteditable], dialog')) return
    swipeAnimation.current?.cancel()
    swipeOrigin.current = { id: event.pointerId, x: event.clientX, y: event.clientY, offset: 0 }
  }

  function moveSwipe(event: PointerEvent<HTMLDivElement>) {
    const origin = swipeOrigin.current
    if (!origin || origin.id !== event.pointerId || origin.axis === 'vertical') return
    const x = event.clientX - origin.x
    const y = event.clientY - origin.y
    if (!origin.axis) {
      if (Math.abs(x) >= 9 && Math.abs(x) >= Math.abs(y) * 1.5) origin.axis = 'horizontal'
      else if (Math.abs(y) >= 9 && Math.abs(y) >= Math.abs(x)) origin.axis = 'vertical'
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
    const horizontal = origin.axis !== 'vertical' && Math.abs(x) >= Math.abs(y) * 1.5
    blockSwipeClick.current = origin.axis === 'horizontal' || (horizontal && Math.abs(x) >= 9)
    const destination = shiftCivilDate(date, x > 0 ? -1 : 1)
    if (document.documentElement.classList.contains('dialog-page-locked') || !horizontal || Math.abs(x) < 58 || destination === date) {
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
    return update((current) => {
      requireToday(date)
      return { ...current, foods: [...current.foods, food] }
    })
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
    return commitMeal((current) => {
      requireToday(meal.date)
      if (existing && !current.meals.some((candidate) => candidate.id === existing.id && candidate.date === meal.date)) {
        throw new Error('La comida que estás editando ya no está disponible.')
      }
      return {
        ...current,
        meals: existing ? current.meals.map((candidate) => candidate.id === meal.id ? meal : candidate) : [...current.meals, meal],
      }
    })
  }

  function appendToMeal(meal: Meal, addedEntries: MealEntry[]) {
    return commitMeal((current) => {
      const existing = current.meals.find(({ id }) => id === meal.id)
      if (!existing || existing.date !== meal.date) throw new Error('La comida que estás editando ya no está disponible.')
      requireToday(existing.date)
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
      onClickCapture={(event) => {
        if (!blockSwipeClick.current || event.detail === 0) return
        blockSwipeClick.current = false
        event.preventDefault()
        event.stopPropagation()
      }}
      onPointerCancel={(event) => {
        const origin = swipeOrigin.current
        if (origin?.id === event.pointerId) resetSwipe(origin, true)
      }}
    >
      <div className="diary-day stack" ref={dayContent}>
        <header className="diary-page-header">
          <div className="diary-date-heading">
            <h1>
              {date < today && <Lock className="diary-date-lock" size={12} aria-hidden="true" />}
              <time dateTime={date}>
                {relativeDate ?? <>
                  <span className="diary-date-short">{formattedDate}</span>
                  {year !== today.slice(0, 4) && <> <span className="diary-date-year">{year}</span></>}
                </>}
              </time>
              {!editable && <span className="visually-hidden">, día de solo lectura</span>}
            </h1>
            {date !== today && <button type="button" className="diary-icon-button" title="Volver a Hoy" aria-label="Volver a Hoy" onClick={() => setDate(today)}><Undo2 size={16} aria-hidden="true" /></button>}
          </div>
          <DiaryCalendar date={date} today={today} loggedDates={loggedDates} setDate={setDate} />
          <DiaryStreakCount today={today} loggedDates={loggedDates} />
        </header>

        <DayGoals key={date} data={data} update={update} date={date} today={today} entries={entries} state={dayGoals} />
        <SupplementDiary key={`supplements-${date}`} log={data.supplements} plan={dayGoals.plan} date={date} today={today} autoTime={data.diaryPreferences?.supplementTime} update={update} />

        <section className="stack diary-meals" aria-label="Comidas del día">
          <div className="diary-inline diary-meals-heading">
            <h2>Comidas del día</h2>
            <div className="diary-day-controls">
              {mealsWithFood.length > 0 && (
                <button className="diary-icon-button" type="button" aria-label="Copiar día" title="Copiar día" aria-haspopup="dialog" onClick={() => setOverlay({ kind: 'copy', title: 'Copiar día', meals: mealsWithFood })}>
                  <Copy size={18} aria-hidden="true" />
                </button>
              )}
              {editable && <button className="diary-icon-button" type="button" aria-label="Añadir comida" title="Añadir comida" aria-haspopup="dialog" onClick={() => setOverlay({ kind: 'meal' })}>
                <Plus size={18} aria-hidden="true" />
              </button>}
            </div>
          </div>
          {meals.length > 0 ? (
            <div className="stack diary-meal-list">
              {meals.map((meal) => <MealCard
                key={meal.id}
                meal={meal}
                title={mealLabel(meal, meals)}
                foods={data.foods}
                editable={editable}
                onAddFood={() => setOverlay({ kind: 'append', meal })}
                onEdit={() => setOverlay({ kind: 'meal', meal })}
                onEditQuantity={(entry) => setOverlay({ kind: 'quantity', meal, entry })}
                onCopy={() => setOverlay({ kind: 'copy', title: 'Copiar comida', meals: [meal] })}
                onSaveTemplate={() => setOverlay({ kind: 'template', meal })}
                onDelete={() => setOverlay({ kind: 'delete', meal })}
              />)}
            </div>
          ) : <p className="muted">Aún no hay comidas registradas para esta fecha.</p>}
        </section>
      </div>

      {editable && overlay?.kind === 'append' && <DiaryDialog title={`Añadir a ${mealLabel(overlay.meal, meals)}`} onClose={close} closeDisabled={savingMeal}>
        <MealComposer
          foodCatalog={data.foods}
          appendTo
          recentFoods={recentFoods}
          onSave={({ entries }) => appendToMeal(overlay.meal, entries)}
          onAddFood={addFoodToCatalog}
          submitLabel="Guardar alimentos"
        />
      </DiaryDialog>}
      {editable && overlay?.kind === 'quantity' && <EditEntryQuantity meal={overlay.meal} entry={overlay.entry} foods={data.foods} update={update} onClose={close} />}
      {editable && overlay?.kind === 'meal' && <DiaryDialog title={overlay.meal ? 'Editar comida' : 'Nueva comida'} onClose={close} closeDisabled={savingMeal}>
        <p className="muted diary-caption diary-composer-date">{dayLabel(date)}</p>
        <MealComposer
          foodCatalog={data.foods}
          recentFoods={recentFoods}
          initial={overlay.meal}
          autoTimeDate={!overlay.meal && data.diaryPreferences?.mealTime ? date : undefined}
          nameOptional
          allowEmpty={overlay.meal?.entries.length === 0}
          onSave={(meal) => saveMeal(meal, overlay.meal)}
          onAddFood={addFoodToCatalog}
          submitLabel="Guardar comida"
        />
      </DiaryDialog>}
      {overlay?.kind === 'copy' && <DiaryDialog title={overlay.title} onClose={close}>
        <CopyMeals data={data} dateMeals={meals} source={overlay.meals} update={update} onDone={(destination) => { setDate(destination); close() }} />
      </DiaryDialog>}
      {overlay?.kind === 'template' && <DiaryDialog title="Guardar como plantilla" onClose={close}>
        <SaveTemplate meal={overlay.meal} title={mealLabel(overlay.meal, meals)} update={update} onDone={close} />
      </DiaryDialog>}
      {editable && overlay?.kind === 'delete' && <DiaryDialog title="Borrar comida" onClose={close}>
        <DeleteDiaryItem
          message={`¿Quieres borrar «${mealLabel(overlay.meal, meals)}» del diario?`}
          label="Borrar comida"
          onCancel={close}
          onConfirm={async () => {
            const saved = await update((current) => {
              const meal = current.meals.find(({ id }) => id === overlay.meal.id)
              if (!meal) return current
              requireToday(meal.date)
              return { ...current, meals: current.meals.filter(({ id }) => id !== meal.id) }
            })
            if (saved) close()
            return saved
          }}
        />
      </DiaryDialog>}
    </div>
  )
}
