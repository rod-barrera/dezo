import { currentFoods, foodFamilyId, NUTRIENT_FIELDS, todayKey } from './model.ts'
import type { AppData, Food, FoodValues } from './model.ts'

export function foodLinkedMeals(data: AppData, foodId: string) {
  return data.meals.filter(({ entries }) => entries.some((entry) => entry.foodId === foodId))
}

function foodValues({ name, brand, unit, nutrition }: Food): FoodValues {
  return { name, ...(brand !== undefined ? { brand } : {}), unit, nutrition }
}

function sameFoodValues(a: Food, b: Food): boolean {
  return a.name === b.name && a.brand === b.brand && a.unit === b.unit
    && NUTRIENT_FIELDS.every(({ key }) => a.nutrition[key] === b.nutrition[key])
}

export function addFoodVersion(data: AppData, sourceId: string, food: Food, now = new Date()): AppData {
  const source = currentFoods(data.foods).find(({ id }) => id === sourceId)
  if (!source || source.draft || source.archived || food.draft || data.foods.some(({ id }) => id === food.id)) {
    throw new Error('Esta ficha ya no admite una versión nueva. Vuelve a abrir el alimento.')
  }
  const version = { ...foodValues(food), id: food.id, familyId: foodFamilyId(source), effectiveDate: todayKey(now) }
  return { ...data, foods: [...data.foods, version] }
}

export function updateFood(data: AppData, food: Food, reviewed: {
  food: Food
  mealIds: string[]
  correction: boolean
}, now = new Date()): AppData {
  const existing = data.foods.find(({ id }) => id === food.id)
  if (!existing || existing.id !== reviewed.food.id || existing.familyId !== reviewed.food.familyId
    || existing.effectiveDate !== reviewed.food.effectiveDate
    || !sameFoodValues(existing, reviewed.food) || existing.draft !== reviewed.food.draft
    || existing.archived !== reviewed.food.archived || existing.corrections?.length !== reviewed.food.corrections?.length) {
    throw new Error('Esta ficha cambió mientras la editabas. Vuelve a abrirla para guardar.')
  }
  if (sameFoodValues(existing, food) && existing.draft === food.draft) return data

  const meals = foodLinkedMeals(data, food.id)
  const reviewedIds = new Set(reviewed.mealIds)
  if (meals.length !== reviewed.mealIds.length || meals.some(({ id }) => !reviewedIds.has(id))) {
    throw new Error('Cambiaron las comidas vinculadas. Vuelve a abrir la ficha para revisar el impacto.')
  }
  const today = todayKey(now)
  const wasReplaced = currentFoods(data.foods).some((item) => item.id !== existing.id && foodFamilyId(item) === foodFamilyId(existing))
  const isLocked = data.diaryPreferences?.lockUsedFoods !== false && meals.some(({ date }) => date < today)
  if (!reviewed.correction && (wasReplaced || isLocked)) {
    throw new Error('La ficha está bloqueada. Ábrela con Corregir ficha.')
  }
  const hasTemplate = data.templates.some(({ entries }) => entries.some((entry) => entry.foodId === food.id))
  if ((meals.length || hasTemplate) && (existing.unit !== food.unit || food.draft)) {
    throw new Error('La ficha ya tiene porciones registradas con su unidad actual.')
  }

  const edited: Food = { ...existing, ...foodValues(food) }
  if (food.brand === undefined) delete edited.brand
  if (!food.draft) {
    if (existing.draft) edited.effectiveDate = today
    delete edited.draft
  }
  if (!existing.draft) {
    edited.corrections = [...(existing.corrections ?? []), {
      at: now.toISOString(), before: foodValues(existing), after: foodValues(edited), affectedMeals: meals.length,
    }]
  }
  return { ...data, foods: data.foods.map((item) => item.id === food.id ? edited : item) }
}
