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

export type Food = {
  id: string;
  name: string;
  brand?: string;
  unit: PortionUnit;
  nutrition: Partial<Record<NutrientKey, number>>;
  draft?: boolean;
  archived?: boolean;
};

export type MealEntry = {
  id: string;
  foodId: string;
  quantity: number;
  unit: PortionUnit;
};

export type Meal = {
  id: string;
  date: string;
  name: string;
  time: string | null;
  entries: MealEntry[];
};

export type MealTemplate = Omit<Meal, "date">;

export type GoalKind = "training" | "rest";
export type GoalTargets = { calories: number; protein?: number; carbs?: number; fat?: number };
export type DailyGoal = { preset: GoalKind; targets: GoalTargets; manual?: boolean };
export type GoalRule =
  | { mode: "daily"; targets: GoalTargets }
  | { mode: "by-day"; presets: Record<GoalKind, GoalTargets> };
export type NutrientLimit = { min?: number; max?: number };

export type AppData = {
  foods: Food[];
  meals: Meal[];
  templates: MealTemplate[];
  goalPresets: Record<GoalKind, GoalTargets | null>;
  dailyGoals: Record<string, DailyGoal>;
  goalRules?: Record<string, GoalRule>;
  currentWeightKg: number | null;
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

export function sameGoalTargets(left: GoalTargets, right: GoalTargets): boolean {
  return left.calories === right.calories && left.protein === right.protein && left.carbs === right.carbs && left.fat === right.fat;
}

export function goalStateForDate(data: AppData, date: string): {
  rule?: GoalRule;
  goal?: { preset: GoalKind | "daily"; targets: GoalTargets };
  presets: AppData["goalPresets"] | null;
} {
  let rule: GoalRule | undefined;
  let effectiveDate = "";
  for (const [start, candidate] of Object.entries(data.goalRules ?? {})) {
    if (start > date || start <= effectiveDate) continue;
    effectiveDate = start;
    rule = candidate;
  }

  if (rule?.mode === "daily") return { rule, goal: { preset: "daily", targets: rule.targets }, presets: null };

  const assigned = data.dailyGoals[date];
  const goal = assigned && rule ? { preset: assigned.preset, targets: rule.presets[assigned.preset] } : assigned;
  return { rule, goal, presets: rule?.presets ?? data.goalPresets };
}

export function setGoalRule(data: AppData, from: string, rule: GoalRule): AppData {
  const goalRules = Object.fromEntries(Object.entries(data.goalRules ?? {}).filter(([start]) => start < from));
  goalRules[from] = rule.mode === "by-day" && sameGoalTargets(rule.presets.training, rule.presets.rest)
    ? { mode: "daily", targets: rule.presets.training }
    : rule;
  return { ...data, goalRules };
}

export function recentDiaryFoods(meals: Meal[], foods: Food[], today: string): Food[] {
  const available = new Map(foods.filter((food) => !food.archived && !food.draft).map((food) => [food.id, food]));
  const recent: Food[] = [];
  const priorMeals = meals.filter((meal) => meal.date <= today).reverse().sort((a, b) => b.date.localeCompare(a.date));

  for (const { entries } of priorMeals) {
    for (let index = entries.length - 1; index >= 0; index--) {
      const { foodId } = entries[index];
      const food = available.get(foodId);
      if (!food) continue;
      recent.push(food);
      if (recent.length === 3) return recent;
      available.delete(foodId);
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

export function formatNumber(value: number, digits = 1): string {
  return new Intl.NumberFormat("es-CL", { maximumFractionDigits: digits }).format(value);
}

const inputNumberFormatter = new Intl.NumberFormat("es-CL", { useGrouping: false, maximumSignificantDigits: 17 });
const macroCalculationFormatter = new Intl.NumberFormat("en-US", { useGrouping: false, maximumFractionDigits: 2 });
const macroDisplayFormatter = new Intl.NumberFormat("es-CL", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

function roundMacroTotal(value: number): number {
  return Number(macroCalculationFormatter.format(value));
}

export function formatMacro(value: number): string {
  return macroDisplayFormatter.format(roundMacroTotal(value));
}

export function formatNumberInput(value: number): string {
  return inputNumberFormatter.format(value);
}

export function parseMacroNumber(value: string, previous?: number): number | null {
  const text = value.trim();
  if (previous !== undefined && text === formatNumberInput(previous)) return previous;
  return /[.,]\d{3}/.test(text) ? null : parseNumber(text);
}

export function calculateNutrition(entries: MealEntry[], foods: Food[]): {
  totals: Record<NutrientKey, number>;
  missing: Record<NutrientKey, number>;
} {
  const totals = Object.fromEntries(NUTRIENT_FIELDS.map(({ key }) => [key, 0])) as Record<NutrientKey, number>;
  const missing = { ...totals };
  const foodsById = new Map(foods.map((food) => [food.id, food]));

  for (const entry of entries) {
    const food = foodsById.get(entry.foodId);
    const nutrition = food?.unit === entry.unit ? food.nutrition : undefined;
    for (const { key } of NUTRIENT_FIELDS) {
      const value = nutrition?.[key];
      if (value === undefined) missing[key] += 1;
      else totals[key] += value * (entry.quantity / 100);
    }
  }

  for (const key of ["protein", "carbs", "fat"] as const) {
    totals[key] = roundMacroTotal(totals[key]);
  }

  return { totals, missing };
}
