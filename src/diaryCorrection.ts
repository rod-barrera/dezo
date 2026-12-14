import {
  dayTypeAdjustment, formatNumberInput, goalStateForDate, habitualDayType, isCivilDate, programmedNutritionTargets, requireEditableDiaryDate, setDayTypeAdjustment, todayKey,
  withCalorieTarget, withDayTypeAdjustment, withNutritionTarget,
  type AppData, type DiaryChange, type DiaryCorrection, type GoalKind, type GoalTargets, type Meal, type MealEntry, type SupplementIntake,
} from './model.ts'

export const dayTypeLabels = { training: 'Entreno', rest: 'Descanso' }
const targetFields = [
  { key: 'calories', label: 'Calorías', unit: 'kcal' },
  { key: 'protein', label: 'Proteínas', unit: 'g' },
  { key: 'carbs', label: 'Carbohidratos', unit: 'g' },
  { key: 'fat', label: 'Grasas', unit: 'g' },
] as const

export function diaryDayType(data: AppData, date: string): GoalKind | undefined {
  return dayTypeAdjustment(data, date) ?? goalStateForDate(data, date).dayKind
}

export function diaryDayTypeSwitch(data: AppData, date: string, drafting: boolean) {
  const { goal, presets, dayKind } = goalStateForDate(data, date)
  const adjustment = drafting ? dayTypeAdjustment(data, date) : undefined
  const kind = drafting ? adjustment ?? dayKind : goal?.preset === 'daily' ? undefined : goal?.preset
  if (!kind) return undefined
  const alternative = kind === 'training' ? 'rest' : 'training'
  return presets?.[alternative] || adjustment ? { kind, alternative } as const : undefined
}

export function changeDiaryDayType(data: AppData, date: string, expected: GoalKind, drafting: boolean, now = new Date()): AppData {
  const today = todayKey(now)
  if (drafting) {
    if (!isCivilDate(date) || date >= today) throw new Error('Elige un día anterior a hoy.')
  } else requireEditableDiaryDate(date, today)

  const change = diaryDayTypeSwitch(data, date, drafting)
  if (!change || change.kind !== expected) throw new Error('El tipo de día cambió. Vuelve a intentarlo.')
  const target = change.alternative === habitualDayType(data, date) ? null : change.alternative
  return drafting ? withDayTypeAdjustment(data, date, target) : setDayTypeAdjustment(data, date, target, now)
}

function byDate<T extends { date: string }>(items: T[], date: string) {
  return items.filter((item) => item.date === date)
}

function replaceDate<T extends { id: string; date: string }>(items: T[], replacements: T[], date: string) {
  const byId = new Map(replacements.map((item) => [item.id, item]))
  const result = items.flatMap((item) => {
    if (item.date !== date) return [item]
    const replacement = byId.get(item.id)
    byId.delete(item.id)
    return replacement ? [replacement] : []
  })
  return [...result, ...byId.values()]
}

function forEachPair<T extends { id: string }>(before: T[], after: T[], visit: (before?: T, after?: T) => void) {
  const next = new Map(after.map((item) => [item.id, item]))
  for (const item of before) {
    visit(item, next.get(item.id))
    next.delete(item.id)
  }
  for (const item of next.values()) visit(undefined, item)
}

export function reviewDiaryCorrection(original: AppData, draft: AppData, date: string): DiaryChange[] {
  const changes: DiaryChange[] = []
  function add(label: string, before: string | null, after: string | null) {
    if (before !== after) changes.push({ label, before, after })
  }
  function type(data: AppData) {
    const kind = diaryDayType(data, date)
    return kind ? `${dayTypeLabels[kind]}${dayTypeAdjustment(data, date) ? ' · Ajuste' : ''}` : 'Sin asignar'
  }
  function goal(data: AppData): GoalTargets | undefined {
    return goalStateForDate(data, date).goal?.targets
  }
  add('Tipo de día', type(original), type(draft))
  const oldGoal = goal(original)
  const newGoal = goal(draft)
  function origin(data: AppData) {
    return data.nutritionByDate?.[date] ? 'Meta del día' : programmedNutritionTargets(data, date) ? 'Meta programada' : 'Sin meta'
  }
  add('Origen de la meta', origin(original), origin(draft))
  if (original.caloriesByDate?.[date] !== draft.caloriesByDate?.[date] && oldGoal?.calories === newGoal?.calories) {
    add('Origen de las kcal', original.caloriesByDate?.[date] ? 'Ajuste de kcal' : origin(original),
      draft.caloriesByDate?.[date] ? 'Ajuste de kcal' : origin(draft))
  }
  for (const { key, label, unit } of targetFields) {
    const before = oldGoal?.[key]
    const after = newGoal?.[key]
    add(`Meta de ${label.toLocaleLowerCase('es-CL')}`, before === undefined ? null : `${formatNumberInput(before)} ${unit}`,
      after === undefined ? null : `${formatNumberInput(after)} ${unit}`)
  }

  const foods = new Map(draft.foods.map((food) => [food.id, food]))
  function foodName(entry: MealEntry) {
    const food = foods.get(entry.foodId)
    return food ? [food.name, food.brand].filter(Boolean).join(' · ') : 'Alimento'
  }
  function quantity(entry?: MealEntry) {
    return entry ? `${formatNumberInput(entry.quantity)} ${entry.unit}` : null
  }
  function mealDescription(meal: Meal) {
    return [meal.name || 'Sin nombre', meal.time || 'Sin hora', ...meal.entries.map((entry) => `${foodName(entry)} · ${quantity(entry)}`)].join('\n')
  }
  const beforeMeals = byDate(original.meals, date)
  const afterMeals = byDate(draft.meals, date)
  forEachPair(beforeMeals, afterMeals, (before, after) => {
    const meal = before ?? after!
    const meals = before ? beforeMeals : afterMeals
    const label = meal.name || `Comida ${meals.indexOf(meal) + 1}`
    if (!before || !after) {
      add(label, before ? mealDescription(before) : null, after ? mealDescription(after) : null)
      return
    }
    add(`${label} · Nombre`, before.name || 'Sin nombre', after.name || 'Sin nombre')
    add(`${label} · Hora`, before.time || 'Sin hora', after.time || 'Sin hora')
    forEachPair(before.entries, after.entries, (previous, next) => {
      const name = foodName(previous ?? next!)
      if (previous && next && previous.foodId !== next.foodId) {
        add(`${label} · ${name}`, quantity(previous), null)
        add(`${label} · ${foodName(next)}`, null, quantity(next))
      } else add(`${label} · ${name}`, quantity(previous), quantity(next))
    })
  })

  const supplementNames = new Map(draft.supplements?.catalog.map(({ id, name }) => [id, name]))
  function intakeValue(intake?: SupplementIntake) {
    return intake ? intake.time ?? 'Sin hora' : null
  }
  forEachPair(byDate(original.supplements?.intakes ?? [], date), byDate(draft.supplements?.intakes ?? [], date), (before, after) => {
    const name = supplementNames.get((before ?? after!).supplementId) ?? 'Suplemento'
    add(`Toma de ${name}`, intakeValue(before), intakeValue(after))
  })
  return changes
}

function savedValues(data: AppData, date: string) {
  const goal = goalStateForDate(data, date)
  return [byDate(data.meals, date), byDate(data.supplements?.intakes ?? [], date), data.dailyGoals[date], data.dayOverrides?.[date],
    data.nutritionByDate?.[date], data.caloriesByDate?.[date], goal.plan, goal.rule, goal.goal, goal.presets]
}

export function commitDiaryCorrection(current: AppData, original: AppData, draft: AppData, date: string, now = new Date()): AppData {
  if (!isCivilDate(date) || date >= todayKey(now)) throw new Error('Elige un día anterior a hoy.')
  const changes = reviewDiaryCorrection(original, draft, date)
  if (!changes.length) return current
  const meals = byDate(draft.meals, date)
  const intakes = byDate(draft.supplements?.intakes ?? [], date)
  const foodIds = new Set([...byDate(original.meals, date), ...meals].flatMap(({ entries }) => entries.map(({ foodId }) => foodId)))
  const supplementIds = new Set([...byDate(original.supplements?.intakes ?? [], date), ...intakes].map(({ supplementId }) => supplementId))
  const references = (data: AppData) => [data.foods.filter(({ id }) => foodIds.has(id)), data.supplements?.catalog.filter(({ id }) => supplementIds.has(id)) ?? []]
  if (JSON.stringify(savedValues(current, date)) !== JSON.stringify(savedValues(original, date))
    || JSON.stringify(references(current)) !== JSON.stringify(references(original))) {
    throw new Error('El día o sus fichas cambiaron desde que lo desbloqueaste. Tu borrador sigue disponible en la revisión.')
  }

  let next = current
  if (dayTypeAdjustment(original, date) !== dayTypeAdjustment(draft, date)) {
    next = withDayTypeAdjustment(next, date, dayTypeAdjustment(draft, date) ?? null)
  }
  if (JSON.stringify(original.nutritionByDate?.[date]) !== JSON.stringify(draft.nutritionByDate?.[date])) {
    next = withNutritionTarget(next, date, draft.nutritionByDate?.[date] ?? null)
  }
  if (original.caloriesByDate?.[date] !== draft.caloriesByDate?.[date]) {
    next = withCalorieTarget(next, date, draft.caloriesByDate?.[date] ?? null)
  }
  return {
    ...next,
    meals: replaceDate(current.meals, meals, date),
    ...(current.supplements && { supplements: { ...current.supplements, intakes: replaceDate(current.supplements.intakes, intakes, date) } }),
    diaryCorrections: { ...current.diaryCorrections, [date]: [...(current.diaryCorrections?.[date] ?? []), { at: now.toISOString(), changes }] },
  }
}

export function diaryCorrectionHistory(data: AppData, date: string): DiaryCorrection[] {
  const oldDayTypes = (data.dayTypeHistory?.[date] ?? []).map(({ at, before, after, removed }) => ({
    at,
    changes: [{ label: removed ? 'Tipo de día · Ajuste quitado' : 'Tipo de día', before: before && dayTypeLabels[before], after: after && dayTypeLabels[after] }],
  }))
  return [...oldDayTypes, ...(data.diaryCorrections?.[date] ?? [])].reverse().sort((a, b) => b.at.localeCompare(a.at))
}
