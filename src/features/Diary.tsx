import { useMacroDisplay } from './macroDisplay'
import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent, PointerEvent } from 'react'
import { ArrowRightLeft, Bookmark, ChevronDown, ChevronRight, Copy, Pencil, Pill, Plus, Search, Target, Trash2, X } from 'lucide-react'
import {
  automaticDiaryTime, calculateNutrition, compareDiaryTimes, createId, foodFamilyId, formatNumber, formatNumberInput, goalStateForDate, isDiaryDateEditable, isValidTime, parseNumber, requireEditableDiaryDate, searchableName, selectableFoods,
} from '../model'
import type { AppData, Food, Meal, MealEntry, MealTemplate, UpdateData } from '../model'
import { countLoggingStreak, shiftCivilDate } from '../calendar'
import { changeDiaryDayType, diaryDayType, diaryDayTypeSwitch, dayTypeLabels } from '../diaryCorrection'
import { AppDialog as DiaryDialog } from './AppDialog'
import { DeleteDiaryItem } from './DeleteDiaryItem'
import { DiaryCalendar } from './DiaryCalendar'
import { DiaryDestination } from './DiaryDestination'
import { DiaryGoalCorrection, DiarySupplementCorrection } from './DiaryCorrectionDialogs'
import { DiaryTimeField } from './DiaryTimeField'
import { OptionalField } from './OptionalField'
import { SupplementDiary } from './SupplementDiary'
import './diary.css'

export { DiaryDialog }

const MACROS = [
  { key: 'protein', label: 'Proteínas' },
  { key: 'carbs', label: 'Carbohidratos' },
  { key: 'fat', label: 'Grasas' },
] as const

const UNIT_NAMES = { g: 'gramos', ml: 'mililitros' } as const
const UNIT_LABELS = { g: 'Gramos', ml: 'Mililitros' } as const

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
  const formatMacro = useMacroDisplay()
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
  autoTimeDate, foodCatalog, mealDate, initial, appendTo, diaryMeal = false, recentFoods = [], nameOptional = false, allowEmpty = false, canSave = true, onSave, submitLabel,
}: {
  autoTimeDate?: string
  foodCatalog: Food[]
  mealDate?: string
  initial?: MealFields
  appendTo?: boolean
  diaryMeal?: boolean
  recentFoods?: Food[]
  nameOptional?: boolean
  allowEmpty?: boolean
  canSave?: boolean
  onSave: (meal: MealFields) => Promise<boolean>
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
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const searchId = useId()
  const foodsById = useMemo(() => new Map(foodCatalog.map((food) => [food.id, food])), [foodCatalog])
  const availableFoods = useMemo(() => selectableFoods(foodCatalog, mealDate), [foodCatalog, mealDate])
  const filter = searchableName(query)
  const showingRecents = !filter
  const versionsByFamily = new Map(availableFoods.map((food) => [foodFamilyId(food), food]))
  const results = showingRecents ? recentFoods.flatMap((food) => versionsByFamily.get(foodFamilyId(food)) ?? [])
    : availableFoods.filter((food) => searchableName(foodLabel(food)).includes(filter))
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
    if (saving || !canSave) return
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

  const optionalFields = !appendTo && <div>
    {nameOptional && <OptionalField label="Nombre" value={name.trim()}>
      <label className="field">
        <span className="visually-hidden">Nombre</span>
        <input autoComplete="off" value={name} onChange={(event) => setName(event.target.value)} />
      </label>
    </OptionalField>}
    <DiaryTimeField value={time} onChange={setEditedTime} />
  </div>

  return (
    <form className={diaryMeal ? 'stack diary-composer diary-composer-meal' : 'stack diary-composer'} noValidate onSubmit={submit}>
      {!appendTo && !nameOptional && (
        <label className="field">
          Nombre
          <input autoComplete="off" value={name} onChange={(event) => setName(event.target.value)} required />
        </label>
      )}
      {diaryMeal && optionalFields}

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
            onKeyDown={(event) => { if ((appendTo || diaryMeal) && event.key === 'Enter') event.preventDefault() }}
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
        ) : availableFoods.length === 0 ? (
          <p className="muted diary-caption">Añade una ficha en Mis alimentos para seleccionarla aquí.</p>
        ) : filter && <p className="muted diary-caption">No encontramos alimentos para esa búsqueda.</p>}
      </div>

      {previews.length > 0 && <div className="diary-subtotal">
        <h3>{appendTo ? 'Subtotal de los alimentos nuevos' : diaryMeal ? 'Subtotal de la comida' : 'Subtotal'}</h3>
        <NutritionLine entries={previews} foods={foodCatalog} />
      </div>}
      {!diaryMeal && optionalFields}
      {error && <p className="diary-error" role="alert">{error}</p>}
      {(!appendTo || entries.length > 0) && <button className="button primary diary-full-width" type="submit" disabled={saving || !canSave}>{saving ? 'Guardando…' : submitLabel}</button>}
    </form>
  )
}

function GoalMeter({ label, consumed, target }: { label: string; consumed: number; target?: number }) {
  if (target === undefined || target <= 0) return null

  const ratio = consumed / target
  const split = Math.max(0, 2 - ratio) * 100
  const excess = ratio > 1.1 ? '#f28b82' : 'var(--amber)'
  const fill = ratio <= 1 ? '#92d9af'
    : `linear-gradient(to right, #92d9af ${split}%, ${excess} ${split}%)`

  return <meter aria-label={label} min={0} max={target} value={Math.min(consumed, target)}
    aria-valuetext={`${formatNumber(consumed, 2)} de ${formatNumber(target, 2)}`}
    style={{ '--fill': fill } as React.CSSProperties} />
}

function useMacroSizing(values: string) {
  const grid = useRef<HTMLDListElement>(null)
  useLayoutEffect(() => {
    const node = grid.current
    if (!node) return

    function fit() {
      if (!node?.isConnected || !node.clientWidth) return
      // Measure at the original size so the row can also grow again.
      node.style.removeProperty('--macro-scale')
      let scale = 1
      for (const value of node.querySelectorAll<HTMLElement>('.diary-macro-value')) {
        const available = value.parentElement!.getBoundingClientRect().width
        scale = Math.min(scale, available / value.getBoundingClientRect().width)
      }
      node.style.setProperty('--macro-scale', String(scale))
    }

    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(node)
    document.fonts.addEventListener('loadingdone', fit)
    return () => {
      observer.disconnect()
      document.fonts.removeEventListener('loadingdone', fit)
    }
  }, [values])
  return grid
}

function DayGoals({ data, date, entries, state, past, editable, drafting, update }: {
  data: AppData
  date: string
  entries: MealEntry[]
  state: ReturnType<typeof goalStateForDate>
  past: boolean
  editable: boolean
  drafting: boolean
  update: UpdateData
}) {
  const formatMacro = useMacroDisplay()
  const [switching, setSwitching] = useState(false)
  const [switchError, setSwitchError] = useState(false)
  const nutrition = calculateNutrition(entries, data.foods)
  const { goal, oneDay } = state
  const dayKind = past ? diaryDayType(data, date) : goal?.preset === 'daily' ? undefined : goal?.preset
  const daySwitch = editable ? diaryDayTypeSwitch(data, date, drafting) : undefined
  const calorieTarget = goal?.targets.calories
  const macros = MACROS.map(({ key, label }) => {
    const target = goal?.targets[key]
    const consumed = nutrition.totals[key]
    const amount = formatMacro(consumed)
    const limit = target === undefined ? undefined : formatMacro(target)
    return { key, label, consumed, target, amount, limit }
  })
  const macroGrid = useMacroSizing(macros.map(({ amount, limit }) => `${amount}/${limit}`).join('|'))

  async function toggleDayType() {
    if (!daySwitch || switching) return
    setSwitching(true)
    setSwitchError(false)
    try {
      const saved = await update((current) => changeDiaryDayType(current, date, daySwitch.kind, drafting))
      if (!saved && drafting) setSwitchError(true)
    } finally {
      setSwitching(false)
    }
  }

  return (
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
        {daySwitch ? <button type="button" className="button quiet diary-goal-toggle"
          aria-label={`Tipo de día, ${dayTypeLabels[daySwitch.kind]}. Cambiar a ${dayTypeLabels[daySwitch.alternative]}`}
          onClick={() => void toggleDayType()} disabled={switching}>
          {dayTypeLabels[daySwitch.kind]} <ArrowRightLeft size={15} aria-hidden="true" />
        </button> : dayKind ? <span className="muted diary-caption">{dayTypeLabels[dayKind]}</span>
          : goal?.preset === 'daily' && <span className="muted diary-caption">{oneDay ? 'Meta del día' : 'Meta única'}</span>}
      </div>
      {switchError && <p className="diary-error" role="alert">No se pudo cambiar el tipo de día. Intenta otra vez.</p>}
      <GoalMeter label="Calorías consumidas" consumed={nutrition.totals.calories} target={calorieTarget} />
      <dl className="diary-macro-grid" ref={macroGrid}>
        {macros.map(({ key, label, consumed, target, amount, limit }) => (
          <div key={key}>
            <dt>{label}</dt>
            <dd>
              <span className="diary-macro-value">
                {amount}&nbsp;g{limit !== undefined && <span> / {limit}&nbsp;g</span>}
              </span>
              <GoalMeter label={label} consumed={consumed} target={target} />
            </dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

function MealCard({ meal, title, foods, editable, expandedByDefault, onAddFood, onEdit, onEditQuantity, onCopy, onDelete, onSaveTemplate }: {
  meal: Meal
  title: string
  foods: Food[]
  editable: boolean
  expandedByDefault: boolean
  onAddFood: () => void
  onEdit: () => void
  onEditQuantity: (entry: MealEntry) => void
  onCopy: () => void
  onDelete: () => void
  onSaveTemplate: () => void
}) {
  const foodMap = new Map(foods.map((food) => [food.id, food]))
  const [menuOpen, setMenuOpen] = useState(false)
  const [expandedOverride, setExpandedOverride] = useState<boolean>()
  const detailsId = useId()
  const canExpand = editable || meal.entries.length > 0
  const expanded = expandedOverride ?? expandedByDefault

  function act(action: () => void) {
    setMenuOpen(false)
    action()
  }

  return (
    <article className="panel diary-meal">
      <div className="diary-disclosure-header diary-meal-header">
        <h3>
          {canExpand ? (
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
        {canExpand && (
          <button type="button" className="diary-icon-button diary-meal-toggle" aria-label={`Alimentos de ${title}`} aria-expanded={expanded} aria-controls={detailsId} onClick={() => setExpandedOverride(!expanded)}>
            <ChevronDown className="diary-disclosure-chevron" size={18} aria-hidden="true" />
          </button>
        )}
      </div>
      {canExpand && <div className="diary-meal-details" id={detailsId} hidden={!expanded}>
        {meal.entries.length > 0 && <ul className="diary-meal-foods">
          {meal.entries.map((entry) => {
            const food = foodMap.get(entry.foodId)
            const label = <span>{food?.name ?? 'Alimento sin ficha'}{food?.brand && <span className="muted"> · {food.brand}</span>}</span>
            const amount = `${formatNumber(entry.quantity, 2)} ${entry.unit}`
            return (
              <li key={entry.id}>
                {editable ? (
                  <button className="diary-food-amount" type="button" aria-label={`Editar ${UNIT_NAMES[entry.unit]} de ${foodLabel(food)}, ${amount}`} onClick={() => onEditQuantity(entry)}>
                    {label}
                    <strong>{amount}</strong>
                  </button>
                ) : <>{label}<strong>{amount}</strong></>}
              </li>
            )
          })}
        </ul>}
        {editable && <button type="button" className="diary-inline-add" aria-haspopup="dialog" aria-label={`Añadir alimento a ${title}`} onClick={onAddFood}>
          <Plus size={16} aria-hidden="true" /> Añadir alimento
        </button>}
      </div>}
      {meal.entries.length > 0 && <NutritionLine entries={meal.entries} foods={foods} />}
      {menuOpen && <DiaryDialog title={title} className="diary-meal-actions-dialog" onClose={() => setMenuOpen(false)}>
        <div className="diary-meal-actions">
          {editable && <button type="button" onClick={() => act(onEdit)}><Pencil size={16} aria-hidden="true" />Editar comida</button>}
          {meal.entries.length > 0 && <>
            <button type="button" onClick={() => act(onCopy)}><Copy size={16} aria-hidden="true" />Copiar comida</button>
            <button type="button" onClick={() => act(onSaveTemplate)}><Bookmark size={16} aria-hidden="true" />Guardar como plantilla</button>
          </>}
          {editable && <button className="diary-meal-delete" type="button" onClick={() => act(onDelete)}><Trash2 size={16} aria-hidden="true" />Borrar comida</button>}
        </div>
      </DiaryDialog>}
    </article>
  )
}

function EditEntryQuantity({ meal, entry, foods, update, onClose, drafting }: {
  meal: Meal
  entry: MealEntry
  foods: Food[]
  update: UpdateData
  onClose: () => void
  drafting: boolean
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
      if (!latestMeal || latestMeal.date !== meal.date || !latestEntry || latestEntry.foodId !== entry.foodId || latestEntry.unit !== entry.unit) {
        throw new Error('El alimento cambió mientras lo editabas.')
      }
      if (!drafting) requireEditableDiaryDate(latestMeal.date)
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
          <button className="button primary" type="submit" disabled={quantity === null || saving}>{saving ? 'Guardando…' : drafting ? 'Listo' : `Guardar ${unitName}`}</button>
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

function CopyMeals({ source, dateMeals, date, today, data, update, onDone }: {
  source: Meal[]
  dateMeals: Meal[]
  date: string
  today: string
  data: AppData
  update: UpdateData
  onDone: (destination: string) => void
}) {
  const [destination, setDestination] = useState(() => isDiaryDateEditable(date, today) ? date : today)
  const [drafts, setDrafts] = useState<CopyDraft[]>(() => source.map((meal) => ({
    id: meal.id,
    name: meal.name,
    time: meal.time ?? '',
    entries: meal.entries.map((entry) => ({ ...entry, quantity: formatNumberInput(entry.quantity), included: true })),
  })))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const destinationCount = data.meals.filter((meal) => meal.date === destination).length
  const validDestination = isDiaryDateEditable(destination, today)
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
    if (!validDestination) return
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
        requireEditableDiaryDate(destination)
        return { ...current, meals: [...current.meals, ...copies] }
      })) onDone(destination)
      else setError('No se pudo guardar la copia. Intenta otra vez.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="stack" noValidate onSubmit={submit}>
      <DiaryDestination today={today} value={destination} onChange={setDestination} />
      {validDestination && destinationCount > 0 && <p className="diary-caption muted">El destino ya tiene {destinationCount} {destinationCount === 1 ? 'comida' : 'comidas'}. Se agregarán las nuevas comidas.</p>}
      {drafts.map((meal) => (
        <fieldset className="diary-copy-meal" key={meal.id}>
          <legend>{mealLabel(meal, dateMeals)}</legend>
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
          <DiaryTimeField value={meal.time} onChange={(time) => setDrafts((previous) => previous.map((candidate) => candidate.id === meal.id ? { ...candidate, time } : candidate))} />
        </fieldset>
      ))}
      {error && <p className="diary-error" role="alert">{error}</p>}
      <button className="button primary diary-full-width" type="submit" disabled={saving || !validDestination || !pickedMeals.length}>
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

type DiaryMealAction = { kind: 'copy'; mealId?: string } | { kind: 'template'; mealId: string }

type DiaryOverlay = DiaryMealAction
  | { kind: 'meal'; meal?: Meal }
  | { kind: 'append' | 'delete'; meal: Meal }
  | { kind: 'quantity'; meal: Meal; entry: MealEntry }
  | { kind: 'goal' }
  | { kind: 'supplement-schedule' }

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
      <img src={`${import.meta.env.BASE_URL}streak-flame.png`} width={20} height={20} alt="" />
      <strong>{formatNumber(streak, 0)}</strong>
      <span className="visually-hidden"> {streak === 1 ? 'día seguido' : 'días seguidos'}</span>
    </p>
  )
}

export function Diary({ data, update, date, today, loggedDates, recentFoods, setDate, drafting, changeCount, onToggleDayLock, onLeaveDraft }: {
  data: AppData
  update: UpdateData
  date: string
  today: string
  loggedDates: ReadonlySet<string>
  recentFoods: Food[]
  setDate: (date: string) => void
  drafting: boolean
  changeCount: number
  onToggleDayLock: () => void
  onLeaveDraft: (leave: () => void) => void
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
  const editable = isDiaryDateEditable(date, today) || drafting
  const past = date < today
  const relativeDate = today === date ? 'Hoy' : date === shiftCivilDate(today, -1) ? 'Ayer' : date === shiftCivilDate(today, 1) ? 'Mañana' : null
  const [, month, day] = date.split('-')
  const dayLabel = relativeDate ?? `${day}/${month}`
  const close = () => setOverlay((current) => current === overlay ? null : current)
  const copySource = overlay?.kind === 'copy' ? mealsWithFood.filter(({ id }) => !overlay.mealId || id === overlay.mealId) : []
  const templateSource = overlay?.kind === 'template' ? mealsWithFood.find(({ id }) => id === overlay.mealId) : undefined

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

  function openMealAction(action: DiaryMealAction) {
    if (drafting) onLeaveDraft(() => setOverlay(action))
    else setOverlay(action)
  }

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
    if (changeCount === 0 && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      nextSlide.current = { date: destination, direction: -Math.sign(x) }
    }
    setDate(destination)
  }

  function requireMealDate(target: string) {
    if (!drafting || target !== date) requireEditableDiaryDate(target)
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
      requireMealDate(meal.date)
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
      requireMealDate(existing.date)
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
              <time dateTime={date}>{dayLabel}</time>
              {!drafting && !isDiaryDateEditable(date, today) && <span className="visually-hidden">, día de solo lectura</span>}
            </h1>
            {past && <button className="diary-icon-button diary-day-lock" type="button" aria-label={drafting ? 'Bloquear día' : 'Desbloquear día'}
              aria-pressed={drafting} title={drafting ? 'Bloquear día' : 'Desbloquear día'} onClick={onToggleDayLock}>
              <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                <path d={drafting ? 'M7.25 11V7a4.75 4.75 0 0 1 9.25-1.5' : 'M7.25 11V7a4.75 4.75 0 0 1 9.5 0v4'}
                  fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
                <path fill="currentColor" fillRule="evenodd"
                  d="M5 10h14a2.3 2.3 0 0 1 2.3 2.3v7.4A2.3 2.3 0 0 1 19 22H5a2.3 2.3 0 0 1-2.3-2.3v-7.4A2.3 2.3 0 0 1 5 10zm7 3.4a1.55 1.55 0 0 0-.65 2.956V18a.65.65 0 0 0 1.3 0v-1.644A1.55 1.55 0 0 0 12 13.4z" />
              </svg>
            </button>}
          </div>
          <DiaryCalendar date={date} today={today} loggedDates={loggedDates} setDate={setDate} />
          <DiaryStreakCount today={today} loggedDates={loggedDates} />
        </header>
        {drafting && <div className="diary-correction-bar">
          <div className="diary-correction-status">
            {changeCount > 0 ? <button type="button" aria-haspopup="dialog" onClick={onToggleDayLock}>
              Revisar cambios ({changeCount}) <ChevronRight size={14} aria-hidden="true" />
            </button>
              : <span role="status">Día desbloqueado</span>}
          </div>
          <div className="diary-correction-actions" role="group" aria-label="Ajustes del día">
            <button type="button" aria-haspopup="dialog" onClick={() => setOverlay({ kind: 'goal' })}>
              <Target size={16} aria-hidden="true" /> Calorías y macros
            </button>
            <button type="button" aria-haspopup="dialog" onClick={() => setOverlay({ kind: 'supplement-schedule' })}>
              <Pill size={16} aria-hidden="true" /> Suplementos
            </button>
          </div>
        </div>}

        <DayGoals key={`goals-${date}`} data={data} date={date} entries={entries} state={dayGoals} update={update} past={past} editable={editable} drafting={drafting} />
        <SupplementDiary key={`supplements-${date}`} log={data.supplements} plan={dayGoals.plan} date={date} today={today}
          scheduleOverride={data.supplementScheduleByDate?.[date]} autoTime={data.diaryPreferences?.supplementTime} update={update} drafting={drafting} />

        <section className="stack diary-meals" aria-label="Comidas del día">
          <div className="diary-inline diary-meals-heading">
            <h2>Comidas del día</h2>
            <div className="diary-day-controls">
              {mealsWithFood.length > 0 && (
                <button className="diary-icon-button" type="button" aria-label="Copiar día" title="Copiar día" aria-haspopup="dialog" onClick={() => openMealAction({ kind: 'copy' })}>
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
                expandedByDefault={data.diaryPreferences?.mealsExpanded ?? false}
                onAddFood={() => setOverlay({ kind: 'append', meal })}
                onEdit={() => setOverlay({ kind: 'meal', meal })}
                onEditQuantity={(entry) => setOverlay({ kind: 'quantity', meal, entry })}
                onCopy={() => openMealAction({ kind: 'copy', mealId: meal.id })}
                onSaveTemplate={() => openMealAction({ kind: 'template', mealId: meal.id })}
                onDelete={() => setOverlay({ kind: 'delete', meal })}
              />)}
            </div>
          ) : <p className="muted">Aún no hay comidas registradas para esta fecha.</p>}
        </section>
      </div>

      {editable && overlay?.kind === 'append' && <DiaryDialog title={`Añadir a ${mealLabel(overlay.meal, meals)}`} onClose={close} closeDisabled={savingMeal}>
        <MealComposer
          foodCatalog={data.foods}
          mealDate={overlay.meal.date}
          appendTo
          recentFoods={recentFoods}
          onSave={({ entries }) => appendToMeal(overlay.meal, entries)}
          submitLabel={drafting ? 'Listo' : 'Guardar alimentos'}
        />
      </DiaryDialog>}
      {editable && overlay?.kind === 'quantity' && <EditEntryQuantity meal={overlay.meal} entry={overlay.entry} foods={data.foods} update={update} onClose={close} drafting={drafting} />}
      {editable && overlay?.kind === 'meal' && <DiaryDialog title={overlay.meal ? 'Editar comida' : 'Nueva comida'} onClose={close} closeDisabled={savingMeal}>
        <MealComposer
          foodCatalog={data.foods}
          mealDate={date}
          initial={overlay.meal}
          diaryMeal
          autoTimeDate={!overlay.meal && data.diaryPreferences?.mealTime ? date : undefined}
          nameOptional
          allowEmpty={overlay.meal?.entries.length === 0}
          onSave={(meal) => saveMeal(meal, overlay.meal)}
          submitLabel={drafting ? 'Listo' : 'Guardar comida'}
        />
      </DiaryDialog>}
      {!drafting && overlay?.kind === 'copy' && <DiaryDialog title={overlay.mealId ? 'Copiar comida' : 'Copiar día'} onClose={close}>
        {copySource.length ? <CopyMeals data={data} dateMeals={meals} date={date} today={today} source={copySource} update={update} onDone={(destination) => { setDate(destination); close() }} />
          : <p className="muted">No hay alimentos guardados para copiar.</p>}
      </DiaryDialog>}
      {!drafting && overlay?.kind === 'template' && <DiaryDialog title="Guardar como plantilla" onClose={close}>
        {templateSource ? <SaveTemplate meal={templateSource} title={mealLabel(templateSource, meals)} update={update} onDone={close} />
          : <p className="muted">La comida no tiene alimentos guardados.</p>}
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
              requireMealDate(meal.date)
              return { ...current, meals: current.meals.filter(({ id }) => id !== meal.id) }
            })
            if (saved) close()
            return saved
          }}
        />
      </DiaryDialog>}
      {drafting && overlay?.kind === 'goal' && <DiaryGoalCorrection data={data} date={date} update={update} onClose={close} />}
      {drafting && overlay?.kind === 'supplement-schedule' && <DiarySupplementCorrection data={data} date={date} update={update} onClose={close} />}
    </div>
  )
}
