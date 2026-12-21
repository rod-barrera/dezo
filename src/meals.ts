import { compareDiaryTimes, createId, parseNumber, type AppData, type Food, type Meal, type MealEntry, type MealTemplate } from './model.ts'

export function addDiaryMeals(data: AppData, additions: Meal[]): AppData {
  const meals = data.diaryPreferences?.confirmMeals
    ? additions.map(meal => ({ ...meal, pending: true as const }))
    : additions
  return { ...data, meals: [...data.meals, ...meals] }
}

export function consumedMeal(meal: Meal) {
  return !meal.pending && meal.entries.length > 0
}

// Presentation only. Future portions never mark a meal as consumed.
export function daySummary(mealsForDay: Meal[], date: string, today: string) {
  const future = date > today
  const entries = mealsForDay.flatMap(meal => future || consumedMeal(meal) ? meal.entries : [])
  const pending = date === today ? mealsForDay.flatMap(meal => meal.pending ? meal.entries : []) : []
  return { entries, pending, future }
}

export function setMealPending(meal: Meal, pending: boolean): Meal {
  const next = { ...meal }
  if (pending) next.pending = true
  else delete next.pending
  return next
}

export function mealsForDate(meals: Meal[], date: string) {
  return meals.filter((meal) => meal.date === date).sort(compareDiaryTimes)
}

export function mealLabel(meal: Pick<Meal, 'id' | 'name'>, meals: Meal[]) {
  if (meal.name) return meal.name
  const position = meals.findIndex(({ id }) => id === meal.id)
  return position === -1 ? 'Comida' : `Comida ${position + 1}`
}

export function foodLabel(food: Food | undefined) {
  if (!food) return 'Alimento sin ficha'
  return food.brand ? `${food.name} · ${food.brand}` : food.name
}

export function quantityOf(value: string) {
  const quantity = parseNumber(value)
  return quantity !== null && quantity > 0 ? quantity : null
}

export function freshEntries(entries: MealEntry[]) {
  return entries.map((entry) => ({ ...entry, id: createId() }))
}

function sameEntry(a: MealEntry, b: MealEntry) {
  return a.id === b.id && a.foodId === b.foodId && a.unit === b.unit && a.quantity === b.quantity
}

// Compare the fields the editor will overwrite against the latest transaction.
export function reviseMeal<T extends MealTemplate>(items: T[], original: T, next: T | null): T[] {
  const current = items.find(({ id }) => id === original.id)
  if (!current || ('pending' in current) !== ('pending' in original) || current.name !== original.name || current.time !== original.time
    || ('date' in original && (!('date' in current) || current.date !== original.date))
    || current.entries.length !== original.entries.length
    || current.entries.some((entry, index) => !sameEntry(entry, original.entries[index]))) {
    throw new Error('La comida cambió. Vuelve a abrirla antes de guardar.')
  }
  return next ? items.map(item => item === current ? next : item) : items.filter(item => item !== current)
}

export function adjustPortion(meals: Meal[], meal: Meal, entry: MealEntry, quantity: number | null): Meal[] {
  const latest = meals.find(item => item.id === meal.id && item.date === meal.date)
  if (latest?.pending !== meal.pending || !latest?.entries.some(item => sameEntry(item, entry))) {
    throw new Error('La porción cambió. Vuelve a abrir la comida.')
  }
  const entries = quantity === null
    ? latest.entries.filter(item => item.id !== entry.id)
    : latest.entries.map(item => item.id === entry.id ? { ...item, quantity } : item)
  return meals.map(item => item === latest ? { ...item, entries } : item)
}
