import { useId, useMemo, useState, type FormEvent } from 'react'
import { Search, X } from 'lucide-react'
import {
  automaticDiaryTime, calculateNutrition, createId, foodFamilyId, formatNumber, formatNumberInput,
  isValidTime, searchableName, selectableFoods, type Food, type Meal, type MealEntry,
} from '../model'
import { foodLabel, quantityOf } from '../meals'
import { MACROS, useMacroDisplay } from './macroDisplay'
import { DiaryTimeField } from './DiaryTimeField'
import { OptionalField } from './OptionalField'

export const UNIT_NAMES = { g: 'gramos', ml: 'mililitros' } as const
export const UNIT_LABELS = { g: 'Gramos', ml: 'Mililitros' } as const

export function NutritionLine({ entries, foods }: { entries: MealEntry[]; foods: ReadonlyMap<string, Food> }) {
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

export type MealFields = Pick<Meal, 'name' | 'time' | 'entries'>
export type DraftEntry = Omit<MealEntry, 'quantity'> & { quantity: string }

export function MealComposer({
  showTime, autoTimeDate, foodCatalog, mealDate, initial, appendTo, diaryMeal = false, recentFoods = [], nameOptional = false, allowEmpty = false, canSave = true, onSave, submitLabel,
}: {
  showTime: boolean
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
  const time = editedTime ?? initial?.time ?? (showTime && autoTimeDate ? automaticDiaryTime(autoTimeDate, openedAt) : '')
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
  const versionsByFamily = useMemo(() => new Map(availableFoods.map((food) => [foodFamilyId(food), food])), [availableFoods])
  const results = showingRecents ? recentFoods.flatMap((food) => versionsByFamily.get(foodFamilyId(food)) ?? [])
    : availableFoods.filter((food) => searchableName(foodLabel(food)).includes(filter))
  const previews = entries.flatMap((entry) => {
    const quantity = quantityOf(entry.quantity)
    return quantity === null ? [] : [{ ...entry, quantity }]
  })

  const previewsById = new Map(previews.map(entry => [entry.id, entry]))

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
      if (!saved) setError('No se pudo guardar la comida. Revisa si cambió en otra pestaña.')
    } catch {
      setError('No se pudo guardar la comida. Revisa si cambió en otra pestaña.')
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
    {showTime && <DiaryTimeField value={time} onChange={setEditedTime} />}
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
          const preview = previewsById.get(entry.id)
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
              {preview && <NutritionLine entries={[preview]} foods={foodsById} />}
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
        <NutritionLine entries={previews} foods={foodsById} />
      </div>}
      {!diaryMeal && optionalFields}
      {error && <p className="diary-error" role="alert">{error}</p>}
      {(!appendTo || entries.length > 0) && <button className="button primary diary-full-width" type="submit" disabled={saving || !canSave}>{saving ? 'Guardando…' : submitLabel}</button>}
    </form>
  )
}
