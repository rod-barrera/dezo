import { mondayOffset, shiftCivilDate } from './calendar.ts';

export const NUTRIENT_FIELDS = [
  { key: "calories", label: "Energía", unit: "kcal", required: true },
  { key: "protein", label: "Proteínas", unit: "g", required: true },
  { key: "fat", label: "Grasas totales", unit: "g", required: true },
  { key: "carbs", label: "Carbohidratos disponibles", unit: "g", required: true },
  { key: "sugar", label: "Azúcares totales", unit: "g", required: true },
  { key: "sodium", label: "Sodio", unit: "mg", required: true },
  { key: "fiber", label: "Fibra", unit: "g", required: false },
  { key: "saturatedFat", label: "Grasas saturadas", unit: "g", required: false },
  { key: "transFat", label: "Grasas trans", unit: "g", required: false },
  { key: "monounsaturatedFat", label: "Grasas monoinsaturadas", unit: "g", required: false },
  { key: "polyunsaturatedFat", label: "Grasas poliinsaturadas", unit: "g", required: false },
  { key: "cholesterol", label: "Colesterol", unit: "mg", required: false },
  { key: "calcium", label: "Calcio", unit: "mg", required: false },
  { key: "iron", label: "Hierro", unit: "mg", required: false },
  { key: "potassium", label: "Potasio", unit: "mg", required: false },
  { key: "magnesium", label: "Magnesio", unit: "mg", required: false },
  { key: "zinc", label: "Zinc", unit: "mg", required: false },
  { key: "vitaminA", label: "Vitamina A", unit: "µg", required: false },
  { key: "vitaminC", label: "Vitamina C", unit: "mg", required: false },
  { key: "vitaminD", label: "Vitamina D", unit: "µg", required: false },
  { key: "vitaminB12", label: "Vitamina B12", unit: "µg", required: false },
] as const;

export type NutrientKey = (typeof NUTRIENT_FIELDS)[number]["key"];
export const BASE_NUTRIENTS: NutrientKey[] = NUTRIENT_FIELDS
  .filter((field) => field.required)
  .map((field) => field.key);

export type PortionUnit = "g" | "ml";

export type FoodValues = {
  name: string;
  brand?: string;
  unit: PortionUnit;
  nutrition: Partial<Record<NutrientKey, number>>;
};

export type Food = FoodValues & {
  id: string;
  draft?: boolean;
  archived?: boolean;
  familyId?: string;
  effectiveDate?: string;
  corrections?: { at: string; before: FoodValues; after: FoodValues; affectedMeals: number }[];
};

export type MealEntry = {
  id: string;
  foodId: string;
  quantity: number;
  unit: PortionUnit;
};

export type Meal = {
  pending?: true;
  id: string;
  date: string;
  name: string;
  time: string | null;
  entries: MealEntry[];
};

export type MealTemplate = Omit<Meal, "date" | "pending">;

export type Supplement = { id: string; name: string };
export type SupplementIntake = { id: string; supplementId: string; date: string; time: string | null };

export type SupplementLogData = {
  catalog: Supplement[];
  intakes: SupplementIntake[];
};

export type GoalKind = "training" | "rest";
export type DiaryChange = { label: string; before: string | null; after: string | null };
export type GoalTargets = { calories: number; protein?: number; carbs?: number; fat?: number };
// A null override uses the programmed value even if a full goal was saved for the date.
export type NutritionOverrides = Partial<Record<keyof GoalTargets, number | null>>;
export const GOAL_TARGET_FIELDS = [
  { key: 'calories', label: 'Calorías', unit: 'kcal' },
  { key: 'protein', label: 'Proteínas', unit: 'g' },
  { key: 'carbs', label: 'Carbohidratos', unit: 'g' },
  { key: 'fat', label: 'Grasas', unit: 'g' },
] as const;
export type DailyGoal = { preset: GoalKind; targets: GoalTargets; manual?: boolean };
export type MacroKey = Exclude<keyof GoalTargets, 'calories'>
export type MacroFormula = Partial<Record<MacroKey, number | 'remaining'>> & { weight?: number }
export type ConfiguredTargets = GoalTargets & { formula?: MacroFormula }
export type GoalRule =
  | { mode: "daily"; targets: ConfiguredTargets }
  | { mode: "by-day"; presets: Record<GoalKind, ConfiguredTargets> };
export const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
export type Weekday = (typeof WEEKDAYS)[number];
export type DaySchedule<T> = { mode: 'general'; value: T } | { mode: 'weekly'; days: Partial<Record<Weekday, T>> };
export type GoalPlan = {
  dayType: DaySchedule<GoalKind> | null;
  nutrition?: GoalRule | null;
  supplements: Record<string, DaySchedule<true>>;
};
export type GoalPlanVersion = GoalPlan | { changes: Partial<GoalPlan> };
export type NutrientLimit = { min?: number; max?: number };
export const NUTRITION_OBJECTIVES = ["deficit", "maintenance", "surplus"] as const;
export const TRAINING_TYPES = ["Fuerza", "Resistencia", "Mixto", "Otro", "Sin entrenamiento"] as const;

export type DiaryPreferences = {
  showMealTime?: boolean;
  showSupplementTime?: boolean;
  showSaved?: boolean;
  macroDecimals?: boolean;
  mealTime?: boolean;
  supplementTime?: boolean;
  confirmMeals?: boolean;
  correctPast?: boolean;
  planFuture?: boolean;
  useNutrition?: boolean;
  useDayType?: boolean;
  trackSupplements?: boolean;
  mealsExpanded?: boolean;
  lockUsedFoods?: boolean;
};

export type AppData = {
  training?: import('./training.ts').TrainingData;
  foods: Food[];
  meals: Meal[];
  templates: MealTemplate[];
  supplements?: SupplementLogData;
  supplementScheduleByDate?: Record<string, string[]>;
  goalPresets: Record<GoalKind, GoalTargets | null>;
  dailyGoals: Record<string, DailyGoal>;
  goalRules?: Record<string, GoalRule>;
  goalPlans?: Record<string, GoalPlanVersion>;
  nutritionByDate?: Record<string, ConfiguredTargets>;
  nutritionOverridesByDate?: Record<string, NutritionOverrides>;
  dayOverrides?: Record<string, GoalKind>;
  currentWeightKg: number | null;
  profile?: {
    name?: string;
    heightCm?: number;
    objective?: typeof NUTRITION_OBJECTIVES[number];
    trainingType?: typeof TRAINING_TYPES[number];
  };
  diaryPreferences?: DiaryPreferences;
  trackedNutrients: NutrientKey[];
  nutrientLimits?: Partial<Record<NutrientKey, NutrientLimit>>;
};

export type UpdateData = (change: (data: AppData) => AppData) => Promise<boolean>;

export function emptyData(): AppData {
  return {
    foods: [],
    meals: [],
    templates: [],
    goalPresets: { training: null, rest: null },
    dailyGoals: {},
    currentWeightKg: null,
    trackedNutrients: ["fiber", "sodium", "sugar", "saturatedFat"],
  };
}

export function createId(): string {
  return globalThis.crypto.randomUUID?.()
    ?? Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function todayKey(date = new Date()): string {
  const year = String(date.getFullYear()).padStart(4, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return year + "-" + month + "-" + day;
}

export function isNutritionAdjustmentDate(date: string, today = todayKey()): boolean {
  return date === today || date === shiftCivilDate(today, 1);
}

export function requireNutritionAdjustmentDate(date: string, today = todayKey()): void {
  if (!isNutritionAdjustmentDate(date, today)) throw new Error("Solo puedes cambiar los ajustes nutricionales de Hoy y Mañana.");
}

export function historicalFoodIds(meals: readonly Meal[], today: string): Set<string> {
  return new Set(meals.filter((meal) => meal.date < today).flatMap((meal) => meal.entries.map(({ foodId }) => foodId)));
}

export function foodFamilyId(food: Food): string {
  return food.familyId ?? food.id;
}

export function currentFoods(foods: Food[]): Food[] {
  return [...new Map(foods.map((food) => [foodFamilyId(food), food])).values()];
}

export function selectableFoods(foods: Food[], date?: string): Food[] {
  const active = currentFoods(foods).filter((food) => !food.archived && !food.draft);
  if (!date) return active;
  const onDate = new Map<string, Food>();
  for (const food of foods) {
    if (!food.draft && (!food.effectiveDate || food.effectiveDate <= date)) onDate.set(foodFamilyId(food), food);
  }
  return active.flatMap((food) => onDate.get(foodFamilyId(food)) ?? []);
}

export function localTime(date = new Date()): string {
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

export function automaticDiaryTime(date: string, now = new Date()): string {
  return date === todayKey(now) ? localTime(now) : "";
}

export function searchableName(text: string): string {
  return text.trim().normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("es-CL");
}

export function isValidTime(value: string): boolean {
  return value === "" || /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export function compareDiaryTimes(left: { time: string | null }, right: { time: string | null }): number {
  return (left.time || "24:00").localeCompare(right.time || "24:00");
}

export function isCivilDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const instant = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(instant.getTime()) && instant.toISOString().slice(0, 10) === value;
}

function effectiveOn<T>(versions: Record<string, T> | undefined, date: string): T | undefined {
  let effective: T | undefined;
  let effectiveDate = "";
  for (const [start, candidate] of Object.entries(versions ?? {})) {
    if (start > date || start <= effectiveDate) continue;
    effectiveDate = start;
    effective = candidate;
  }
  return effective;
}

export function scheduleValue<T>(schedule: DaySchedule<T> | null | undefined, date: string): T | undefined {
  return schedule?.mode === 'weekly' ? schedule.days[WEEKDAYS[mondayOffset(date)]] : schedule?.value;
}

function goalPlanOn(versions: AppData['goalPlans'], date: string): GoalPlan | undefined {
  if (!versions) return undefined;
  let plan: GoalPlan | undefined;
  const dates = Object.keys(versions).filter((start) => start <= date).sort();
  for (const start of dates) {
    const version = versions[start];
    plan = 'changes' in version ? { ...(plan ?? { dayType: null, supplements: {} }), ...version.changes } : version;
  }
  return plan;
}

function scheduledGoalState(data: AppData, date: string, ignoreAdjustment = false) {
  const plan = goalPlanOn(data.goalPlans, date);
  const legacyRule = effectiveOn(data.goalRules, date);
  const rule = plan?.nutrition === undefined ? legacyRule : plan.nutrition ?? undefined;
  const stored = data.dailyGoals[date];
  const assigned = ignoreAdjustment && stored?.manual ? undefined : stored;
  if (rule?.mode === 'daily') {
    return { plan, rule, goal: { preset: 'daily' as const, targets: rule.targets }, presets: null, dayKind: undefined };
  }
  if (plan?.nutrition === null) {
    return { plan, rule, goal: undefined, presets: null, dayKind: undefined };
  }
  const presets = rule?.presets ?? data.goalPresets;
  const override = ignoreAdjustment ? undefined : data.dayOverrides?.[date];
  if (override) {
    const targets = presets[override] ?? (assigned?.manual ? assigned.targets : undefined);
    if (targets) return { plan, rule, goal: { preset: override, targets }, presets, dayKind: override };
  }
  if (!plan) {
    const goal = rule && assigned ? { preset: assigned.preset, targets: rule.presets[assigned.preset] } : assigned;
    return { plan, rule, goal, presets, dayKind: assigned?.preset };
  }

  const scheduledKind = scheduleValue(plan.dayType, date) ?? (plan.dayType?.mode === 'weekly' ? 'rest' : undefined);
  // A manual assignment from an older backup also works without a weekly plan.
  if (rule?.mode === 'by-day' && !scheduledKind && !assigned?.manual) {
    return { plan, rule, goal: undefined, presets: rule.presets, dayKind: undefined };
  }

  const dayKind = override
    ?? (assigned?.manual ? assigned.preset : undefined)
    ?? scheduledKind
    ?? assigned?.preset;
  const targets = dayKind && (rule ? presets[dayKind] : assigned?.preset === dayKind ? assigned.targets : presets[dayKind]);
  const goal = dayKind && targets ? { preset: dayKind, targets } : undefined;
  return { plan, rule, goal, presets, dayKind };
}

export function goalStateForDate(data: AppData, date: string) {
  const scheduled = scheduledGoalState(data, date);
  const exact = data.nutritionByDate?.[date];
  const overrides = data.nutritionOverridesByDate?.[date];
  const base = exact ? { preset: scheduled.goal?.preset ?? 'daily', targets: exact } : scheduled.goal;
  if (!overrides) return { ...scheduled, goal: base, oneDay: exact !== undefined };

  const targets: Partial<GoalTargets> = { ...base?.targets };
  for (const { key } of GOAL_TARGET_FIELDS) {
    const value = overrides[key];
    if (value === undefined) continue;
    const target = value ?? scheduled.goal?.targets[key];
    if (target === undefined) delete targets[key];
    else targets[key] = target;
  }
  return {
    ...scheduled,
    goal: Object.keys(targets).length ? { ...base, preset: base?.preset ?? 'daily', targets } : undefined,
    oneDay: true,
  };
}

export function setNutritionForDate(data: AppData, date: string, targets: ConfiguredTargets | null, today = todayKey()): AppData {
  requireNutritionAdjustmentDate(date, today);
  return withNutritionTarget(data, date, targets);
}

export function withNutritionTarget(data: AppData, date: string, targets: ConfiguredTargets | null): AppData {
  const nutritionByDate = { ...data.nutritionByDate };
  if (targets) nutritionByDate[date] = targets;
  else delete nutritionByDate[date];
  return { ...data, nutritionByDate };
}

export function withNutritionOverrides(data: AppData, date: string, overrides: NutritionOverrides): AppData {
  const current = data.nutritionOverridesByDate?.[date];
  if (GOAL_TARGET_FIELDS.every(({ key }) => current?.[key] === overrides[key])) return data;
  const nutritionOverridesByDate = { ...data.nutritionOverridesByDate };
  if (Object.keys(overrides).length) nutritionOverridesByDate[date] = overrides;
  else delete nutritionOverridesByDate[date];
  return { ...data, nutritionOverridesByDate };
}

export function habitualDayType(data: AppData, date: string): GoalKind | undefined {
  return scheduledGoalState(data, date, true).dayKind;
}

export function programmedNutritionTargets(data: AppData, date: string): GoalTargets | undefined {
  return scheduledGoalState(data, date).goal?.targets;
}

export function dayTypeAdjustment(data: AppData, date: string): GoalKind | undefined {
  const assigned = data.dailyGoals[date];
  return data.dayOverrides?.[date] ?? (assigned?.manual ? assigned.preset : undefined);
}

export function setDayTypeAdjustment(data: AppData, date: string, kind: GoalKind | null, now = new Date()): AppData {
  if (!isCivilDate(date) || date < todayKey(now)) throw new Error('Elige una fecha desde hoy.');
  const current = scheduledGoalState(data, date);
  if (kind && !current.presets?.[kind]) throw new Error('Elige una fecha con metas por tipo de día.');
  return withDayTypeAdjustment(data, date, kind);
}

export function withDayTypeAdjustment(data: AppData, date: string, kind: GoalKind | null): AppData {
  if ((dayTypeAdjustment(data, date) ?? null) === kind) return data;
  const dayOverrides = { ...data.dayOverrides };
  const dailyGoals = { ...data.dailyGoals };
  // In older backups the manual day owns its targets. Keep them as the base,
  // so switching back also restores them when they differ from the presets.
  if (kind && dailyGoals[date]?.manual && !scheduledGoalState(data, date).rule) {
    if (kind === dailyGoals[date].preset) delete dayOverrides[date];
    else dayOverrides[date] = kind;
    return { ...data, dayOverrides };
  }
  if (kind) dayOverrides[date] = kind;
  else delete dayOverrides[date];
  if (dailyGoals[date]?.manual) delete dailyGoals[date];
  return { ...data, dayOverrides, dailyGoals };
}

export function setGoalPlan(data: AppData, from: string, plan: GoalPlanVersion, today = todayKey()): AppData {
  if (!isCivilDate(from) || from < today) throw new Error('Elige una vigencia desde hoy.');
  const existing = data.goalPlans?.[from];
  if ('changes' in plan && existing) {
    plan = 'changes' in existing ? { changes: { ...existing.changes, ...plan.changes } } : { ...existing, ...plan.changes };
  }
  return { ...data, goalPlans: { ...data.goalPlans, [from]: plan } };
}

export function recentDiaryFoods(meals: Meal[], foods: Food[], today: string): Food[] {
  const families = new Map(foods.map((food) => [food.id, foodFamilyId(food)]));
  const available = new Map(selectableFoods(foods).map((food) => [foodFamilyId(food), food]));
  const recent: Food[] = [];
  const priorMeals = meals.filter((meal) => meal.date <= today).reverse().sort((a, b) => b.date.localeCompare(a.date));

  for (const { entries } of priorMeals) {
    for (let index = entries.length - 1; index >= 0; index--) {
      const { foodId } = entries[index];
      const family = families.get(foodId);
      const food = family === undefined ? undefined : available.get(family);
      if (!food) continue;
      recent.push(food);
      if (recent.length === 5) return recent;
      available.delete(foodFamilyId(food));
    }
  }
  return recent;
}

export function parseNumber(value: string): number | null {
  const text = value.trim();
  if (!/^(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(text)) return null;
  const amount = Number(text.replace(",", "."));
  return Number.isFinite(amount) && amount <= Number.MAX_SAFE_INTEGER ? amount : null;
}

const displayFormatters = [0, 1, 2].map(maximumFractionDigits => new Intl.NumberFormat("es-CL", { maximumFractionDigits }));

export function formatNumber(value: number, digits = 1): string {
  const formatter = displayFormatters[digits] ?? new Intl.NumberFormat("es-CL", { maximumFractionDigits: digits });
  return formatter.format(value);
}

const inputNumberFormatter = new Intl.NumberFormat("es-CL", { useGrouping: false, maximumSignificantDigits: 17 });
const macroCalculationFormatter = new Intl.NumberFormat("en-US", { useGrouping: false, maximumFractionDigits: 2 });

function roundMacroTotal(value: number): number {
  return Number(macroCalculationFormatter.format(value));
}

export function formatMacro(value: number): string {
  return formatNumber(roundMacroTotal(value));
}

export function formatNumberInput(value: number): string {
  return inputNumberFormatter.format(value);
}

export function parseMacroNumber(value: string, previous?: number): number | null {
  const text = value.trim();
  if (previous !== undefined && text === formatNumberInput(previous)) return previous;
  return /[.,]\d{3}/.test(text) ? null : parseNumber(text);
}

// Nonnegative decimal values in the saved JSON. Keep the scaled integers local
// to the calculation. No BigInt or rounded subtotal is stored in the diary.
type Decimal = { units: bigint; scale: number };

function decimal(value: number): Decimal {
  if (Number.isInteger(value)) return { units: BigInt(value), scale: 0 };
  const [mantissa, exponent = "0"] = String(value).split("e");
  const [whole, fraction = ""] = mantissa.split(".");
  return { units: BigInt(whole + fraction), scale: fraction.length - Number(exponent) };
}

function addPortion(sum: Decimal | undefined, nutrient: Decimal, quantity: Decimal): Decimal {
  const units = nutrient.units * quantity.units;
  const scale = nutrient.scale + quantity.scale + 2; // per 100 g or 100 ml
  if (!sum) return { units, scale };
  const common = Math.max(scale, sum.scale);
  return {
    units: sum.units * 10n ** BigInt(common - sum.scale) + units * 10n ** BigInt(common - scale),
    scale: common,
  };
}

function nutritionTotal({ units, scale }: Decimal, macro: boolean): number {
  if (macro && scale > 2) {
    const divisor = 10n ** BigInt(scale - 2);
    units = (units + divisor / 2n) / divisor;
    scale = 2;
  }
  return Number(`${units}e-${scale}`);
}

export function calculateNutrition(entries: MealEntry[], foods: Food[] | ReadonlyMap<string, Food>): {
  totals: Record<NutrientKey, number>;
  missing: Record<NutrientKey, number>;
} {
  const totals = Object.fromEntries(NUTRIENT_FIELDS.map(({ key }) => [key, 0])) as Record<NutrientKey, number>;
  const missing = { ...totals };
  const foodsById = Array.isArray(foods) ? new Map(foods.map((food) => [food.id, food])) : foods;
  const sums: Partial<Record<NutrientKey, Decimal>> = {};

  for (const entry of entries) {
    const food = foodsById.get(entry.foodId);
    const nutrition = food?.unit === entry.unit ? food.nutrition : undefined;
    const quantity = decimal(entry.quantity);
    for (const { key } of NUTRIENT_FIELDS) {
      const value = nutrition?.[key];
      if (value === undefined) missing[key] += 1;
      else if (value !== 0) sums[key] = addPortion(sums[key], decimal(value), quantity);
    }
  }

  for (const { key } of NUTRIENT_FIELDS) {
    const sum = sums[key];
    if (sum) totals[key] = nutritionTotal(sum, key === "protein" || key === "carbs" || key === "fat");
  }

  return { totals, missing };
}
