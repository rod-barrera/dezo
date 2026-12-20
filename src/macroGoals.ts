import { formatNumberInput, goalStateForDate, parseMacroNumber, parseNumber, setGoalPlan, todayKey,
  type AppData, type ConfiguredTargets, type GoalRule, type MacroFormula, type MacroKey } from './model.ts'

export const macros = ['protein','carbs','fat'] as const
export type Mode = 'grams' | 'kg' | 'remaining'
export type MacroDraft = {
  calories: string
  values: Record<MacroKey,string>
  modes: Record<MacroKey,Mode>
  weight?: number
}
export function makeDraft(target?: Partial<ConfiguredTargets> | null): MacroDraft {
  const formula = target?.formula
  const text = (n?: number) => n === undefined ? '' : formatNumberInput(n)
  const mode = (key: MacroKey): Mode => formula?.[key] === 'remaining' ? 'remaining'
    : typeof formula?.[key] === 'number' ? 'kg' : 'grams'
  const value = (key: MacroKey) => {
    const ratio = formula?.[key]
    return text(typeof ratio === 'number' ? ratio : target?.[key])
  }
  return {
    calories: text(target?.calories), weight: formula?.weight,
    modes: { protein: mode('protein'), carbs: mode('carbs'), fat: mode('fat') },
    values: { protein: value('protein'), carbs: value('carbs'), fat: value('fat') },
  }
}

const energy = { protein: 4, carbs: 4, fat: 9 }
const round = (n: number) => Math.round((n + Number.EPSILON * n) * 100) / 100
type Calculation = { result?: ConfiguredTargets; warning?: string; error?: string }
export function calculateGoal(draft: MacroDraft, profileWeight: number | null, prior?: Partial<ConfiguredTargets> | null): Calculation {
  const calories = parseNumber(draft.calories)
  if (!calories) return { error: 'Ingresa una meta de calorías mayor que cero.' }
  const result: ConfiguredTargets = { calories }
  const formula: MacroFormula = {}
  let remaining: MacroKey | undefined
  let kcal = calories
  for (const key of macros) {
    const mode = draft.modes[key]
    if (mode === 'remaining') {
      if (remaining) return { error: 'Solo un macro puede usar las calorías restantes.' }
      remaining = key
      formula[key] = 'remaining'
      continue
    }
    if (!draft.values[key].trim() && mode === 'grams') continue
    const n = parseMacroNumber(draft.values[key], mode === 'grams' ? prior?.[key] : undefined)
    if (n === null) return { error: 'Ingresa un valor válido con hasta dos decimales.' }
    if (mode === 'kg') {
      const weight = draft.weight ?? profileWeight
      if (!weight) return { error: 'Añade tu peso en Perfil para usar g/kg.' }
      formula.weight = weight
      formula[key] = n
      result[key] = round(n * weight)
    } else result[key] = n
    if (result[key] > Number.MAX_SAFE_INTEGER) return { error: 'Revisa los valores de la meta.' }
    kcal -= result[key] * energy[key]
  }
  if (Object.keys(formula).length) result.formula = formula
  if (remaining && macros.some(k => k !== remaining && result[k] === undefined))
    return { error: 'Completa los otros dos macros para calcular el restante.' }
  if (kcal < -1e-8) {
    const message = 'Los macros superan las calorías disponibles.'
    return remaining ? { error: message } : { result, warning: message }
  }
  if (remaining) result[remaining] = round(Math.max(0,kcal) / energy[remaining])
  return { result }
}

export function validFormula(target: ConfiguredTargets) {
  if (!target.formula) return true
  const { result } = calculateGoal(makeDraft(target), null, target)
  return !!result?.formula && result.formula.weight === target.formula.weight && macros.every(key => result[key] === target[key])
}

// Rebuild today's rule and each independent future nutrition revision, never an earlier date.
export function recalculateWeight(data: AppData, weight: number, today = todayKey()) {
  let next = data
  function convert(t: ConfiguredTargets) {
    if (!t.formula?.weight || t.formula.weight === weight) return t
    const { result, error } = calculateGoal({ ...makeDraft(t), weight }, weight, t)
    if (!result) throw Error(error)
    return result
  }
  function convertRule(rule: GoalRule): GoalRule {
    if (rule.mode === 'daily') {
      const targets = convert(rule.targets)
      return targets === rule.targets ? rule : { mode: 'daily', targets }
    }
    const training = convert(rule.presets.training)
    const rest = convert(rule.presets.rest)
    return training === rule.presets.training && rest === rule.presets.rest ? rule : { mode:'by-day', presets:{ training, rest } }
  }
  const current = goalStateForDate(data,today).rule
  if (current) {
    const nutrition = convertRule(current)
    if (nutrition !== current) next = setGoalPlan(next,today,{changes:{nutrition}},today)
  }
  for (const [date,version] of Object.entries(data.goalPlans ?? {})) {
    const rule = ('changes' in version ? version.changes : version).nutrition
    if (date <= today || !rule) continue
    const nutrition = convertRule(rule)
    if (nutrition !== rule) next = setGoalPlan(next,date,{changes:{nutrition}},today)
  }
  for (const [date, target] of Object.entries(data.nutritionByDate ?? {})) {
    if (date < today) continue
    const revised = convert(target)
    if (target !== revised) next = { ...next, nutritionByDate:{...next.nutritionByDate,[date]:revised} }
  }
  return next
}
