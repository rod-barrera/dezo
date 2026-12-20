import { shiftCivilDate } from './calendar.ts'
import { goalStateForDate, isCivilDate, todayKey, type AppData } from './model.ts'

export function planningEnabled(data: AppData, today = todayKey()) {
  return data.diaryPreferences?.planFuture ?? (data.meals.some(m => m.date > today)
    || !!data.supplements?.intakes.some(i => i.date > today))
}

export function retainPlanning(data: AppData, today = todayKey()): AppData {
  if (data.diaryPreferences?.planFuture !== undefined || !planningEnabled(data, today)) return data
  return { ...data, diaryPreferences: { ...data.diaryPreferences, planFuture: true } }
}

export function diaryAccess(data: AppData, date: string, today = todayKey()) {
  return isCivilDate(date) && (date === today || (date > today && planningEnabled(data, today)))
}

export function requireDiaryAccess(data: AppData, date: string, today = todayKey()) {
  if (!diaryAccess(data, date, today)) throw Error('La fecha está bloqueada. Revisa las preferencias del Diario.')
}

export function copyDestination(data: AppData, source: string, today: string) {
  return source === today && planningEnabled(data, today) ? shiftCivilDate(today, 1) : today
}

export function supplementsEnabled(data: AppData) {
  return data.diaryPreferences?.trackSupplements ?? !!data.supplements?.catalog.length
}

export function nutritionEnabled(data: AppData) {
  return data.diaryPreferences?.useNutrition ?? Boolean(
    data.goalPresets.training || data.goalPresets.rest ||
    [data.goalRules, data.dailyGoals, data.nutritionByDate, data.nutritionOverridesByDate].some(map => Object.keys(map ?? {}).length) ||
    Object.values(data.goalPlans ?? {}).some(version => ('changes' in version ? version.changes : version).nutrition)
  )
}

export function classificationEnabled(data: AppData, date: string) {
  const { plan, rule, presets } = goalStateForDate(data, date)
  if (data.dailyGoals[date] && !rule && !plan && data.diaryPreferences?.useDayType !== false) return nutritionEnabled(data)
  return nutritionEnabled(data) && (rule?.mode === 'by-day' || !!(presets?.training || presets?.rest))
    && (data.diaryPreferences?.useDayType ?? !!(plan?.dayType || data.dailyGoals[date] || data.dayOverrides?.[date]))
}

export function visibleGoals(data: AppData, date: string) {
  const state = goalStateForDate(data, date)
  if (!nutritionEnabled(data)) return { ...state, goal: undefined }
  if (classificationEnabled(data, date) || state.goal?.preset === 'daily') return state
  return { ...state, goal: state.oneDay && state.goal ? { ...state.goal, preset: 'daily' as const } : undefined }
}

export function mealHours(data: AppData) {
  return data.diaryPreferences?.showMealTime ?? Boolean(data.diaryPreferences?.mealTime
    || data.meals.some(meal => meal.time) || data.templates.some(template => template.time))
}

export function supplementHours(data: AppData) {
  return data.diaryPreferences?.showSupplementTime ?? Boolean(data.diaryPreferences?.supplementTime
    || data.supplements?.intakes.some(intake => intake.time))
}
