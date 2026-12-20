import { validFormula } from './macroGoals.ts'
import { retainPlanning } from './preferences.ts';
import { trainingSchema } from './training.ts';
import { z } from "zod";
import { BASE_NUTRIENTS, NUTRIENT_FIELDS, WEEKDAYS, NUTRITION_OBJECTIVES, TRAINING_TYPES, isCivilDate, searchableName, type AppData, type Food } from "./model.ts";

const amount = z.number().min(0).max(Number.MAX_SAFE_INTEGER);
const id = z.string().min(1);
const requiredText = z.string().trim().min(1);
const date = z.string().refine(isCivilDate).meta({ format: "date", description: "Fecha civil local AAAA-MM-DD" });
const time = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/).nullable();
const nutrient = z.enum(NUTRIENT_FIELDS.map((field) => field.key));
const nutrition = z.partialRecord(nutrient, amount);
const unit = z.enum(["g", "ml"]);
const goalKind = z.enum(["training", "rest"]);
const targets = z.strictObject({ calories: amount.gt(0), protein: amount.optional(), carbs: amount.optional(), fat: amount.optional() });
const goalRule = z.discriminatedUnion("mode", [
  z.strictObject({ mode: z.literal("daily"), targets }),
  z.strictObject({ mode: z.literal("by-day"), presets: z.strictObject({ training: targets, rest: targets }) }),
]);
const nutrientLimit = z.strictObject({ min: amount.optional(), max: amount.optional() }).refine(
  ({ min, max }) => min === undefined || max === undefined || min <= max,
);

const foodFields = z.strictObject({
  id,
  name: requiredText,
  brand: z.string().trim().optional(),
  nutrition,
  draft: z.boolean().optional(),
  archived: z.boolean().optional(),
});
const missingNutrients = "Faltan datos obligatorios en un alimento.";
function hasRequiredNutrients(item: Pick<Food, "draft" | "nutrition">): boolean {
  return item.draft === true || BASE_NUTRIENTS.every((key) => item.nutrition[key] !== undefined);
}
const food = foodFields.extend({ unit }).refine(hasRequiredNutrients, { message: missingNutrients });
const legacyFood = foodFields.refine(hasRequiredNutrients, { message: missingNutrients })
  .transform((item) => ({ ...item, unit: "g" as const }));

const entryFields = z.strictObject({ id, foodId: id });
const entry = entryFields.extend({ quantity: amount.gt(0), unit });
const legacyEntry = entryFields.extend({ grams: amount.gt(0) })
  .transform(({ grams, ...item }) => ({ ...item, quantity: grams, unit: "g" as const }));
const templateFields = z.strictObject({ id, name: requiredText, time });
const template = templateFields.extend({ entries: z.array(entry).min(1) });
const legacyTemplate = templateFields.extend({ entries: z.array(legacyEntry).min(1) });
const mealFields = templateFields.extend({ date, name: z.string().trim() });

const settings = z.strictObject({
  goalPresets: z.strictObject({ training: targets.nullable(), rest: targets.nullable() }),
  dailyGoals: z.record(date, z.strictObject({ preset: goalKind, targets, manual: z.boolean().optional() })),
  currentWeightKg: amount.gt(0).nullable(),
  trackedNutrients: z.array(nutrient),
  nutrientLimits: z.partialRecord(nutrient, nutrientLimit).optional(),
});
const invalidReferences = "Hay registros duplicados, referencias inválidas o cantidades con una unidad distinta a la ficha.";

function hasValidReferences(data: AppData): boolean {
  const foodIds = new Map(data.foods.map((item) => [item.id, item]));
  if (foodIds.size !== data.foods.length) return false;

  for (const items of [data.meals, data.templates]) {
    if (new Set(items.map((item) => item.id)).size !== items.length) return false;
    for (const item of items) {
      const entryIds = new Set(item.entries.map((line) => line.id));
      if (entryIds.size !== item.entries.length) return false;
      if (item.entries.some((line) => {
        const food = foodIds.get(line.foodId);
        return !food || food.draft || line.unit !== food.unit;
      })) return false;
    }
  }

  return new Set(data.trackedNutrients).size === data.trackedNutrients.length;
}

const currentDataSchema = settings.extend({
  foods: z.array(food),
  meals: z.array(mealFields.extend({ entries: z.array(entry) })),
  templates: z.array(template),
}).refine(hasValidReferences, { message: invalidReferences });
const scheduledDataSchema = currentDataSchema.safeExtend({ goalRules: z.record(date, goalRule).optional() });
const supplementLog = z.strictObject({
  catalog: z.array(z.strictObject({ id, name: requiredText })),
  intakes: z.array(z.strictObject({ id, supplementId: id, date, time })),
}).refine(({ catalog, intakes }) => {
  const supplementIds = new Set(catalog.map((item) => item.id));
  const names = new Set(catalog.map((item) => searchableName(item.name)));
  const intakeIds = new Set(intakes.map((item) => item.id));
  return supplementIds.size === catalog.length && !names.has("") && names.size === catalog.length
    && intakeIds.size === intakes.length && intakes.every(({ supplementId }) => supplementIds.has(supplementId));
}, { message: "Hay suplementos duplicados o tomas con referencias inválidas." });
const supplementDataSchema = scheduledDataSchema.safeExtend({ supplements: supplementLog.optional() });
const weekday = z.enum(WEEKDAYS);
function daySchedule<T extends z.ZodType>(value: T) {
  return z.discriminatedUnion('mode', [
    z.strictObject({ mode: z.literal('general'), value }),
    z.strictObject({ mode: z.literal('weekly'), days: z.partialRecord(weekday, value) }),
  ]);
}
const goalPlan = z.strictObject({
  dayType: daySchedule(goalKind).nullable(),
  nutrition: goalRule.nullable().optional(),
  supplements: z.record(id, daySchedule(z.literal(true))),
});
const planChanges = goalPlan.partial().refine(
  (changes) => Object.values(changes).some((value) => value !== undefined),
);
const planningState = supplementDataSchema.safeExtend({
  dayOverrides: z.record(date, goalKind).optional(),
});
function hasValidPlans({ goalPlans, supplements }: Pick<AppData, 'goalPlans' | 'supplements'>) {
  const catalog = new Set(supplements?.catalog.map(({ id }) => id));
  return Object.values(goalPlans ?? {}).every((version) => {
    const schedule = ('changes' in version ? version.changes : version).supplements;
    return Object.keys(schedule ?? {}).every((id) => catalog.has(id));
  });
}
const invalidPlans = 'La programación contiene suplementos que no existen en el catálogo.';
const fullPlanDataSchema = planningState.safeExtend({ goalPlans: z.record(date, goalPlan).optional() })
  .refine(hasValidPlans, { message: invalidPlans });
const goalPlanDataSchema = planningState.safeExtend({
  goalPlans: z.record(date, z.union([goalPlan, z.strictObject({ changes: planChanges })])).optional(),
}).refine(hasValidPlans, { message: invalidPlans });
const profileDataSchema = goalPlanDataSchema.safeExtend({
  profile: z.strictObject({ name: requiredText.optional(), heightCm: amount.gt(0).optional() }).optional(),
});
const diaryPreferencesDataSchema = profileDataSchema.safeExtend({
  diaryPreferences: z.strictObject({
    mealTime: z.boolean().optional(),
    supplementTime: z.boolean().optional(),
    mealsExpanded: z.boolean().optional(),
  }).optional(),
});
const nutritionByDateDataSchema = diaryPreferencesDataSchema.safeExtend({
  nutritionByDate: z.record(date, targets).optional(),
});
const foodValues = foodFields.pick({ name: true, brand: true, nutrition: true }).extend({ unit });
const versionedFood = food.safeExtend({
  familyId: id.optional(),
  effectiveDate: date.optional(),
  corrections: z.array(z.strictObject({
    at: z.iso.datetime(), before: foodValues, after: foodValues, affectedMeals: z.int().nonnegative(),
  })).optional(),
});
const foodLockPreferences = diaryPreferencesDataSchema.shape.diaryPreferences.unwrap().extend({ lockUsedFoods: z.boolean().optional() });
const versionedDataSchema = nutritionByDateDataSchema.safeExtend({
  foods: z.array(versionedFood).refine((foods) => {
    const originals = new Set<string>();
    return foods.every((food) => {
      if (!food.familyId) {
        if (!food.draft) originals.add(food.id);
        return true;
      }
      return originals.has(food.familyId) && !!food.effectiveDate && !food.draft;
    });
  }, { message: 'Hay versiones de alimentos sin ficha original.' }),
  diaryPreferences: foodLockPreferences.extend({
    lockPastNutrition: z.boolean().optional(),
    unlockedNutritionDate: date.optional(),
  }).optional(),
});
const diaryDataSchema = versionedDataSchema.safeExtend({
  diaryPreferences: foodLockPreferences.optional(),
});
const nutritionCorrectionSchema = diaryDataSchema.safeExtend({
  nutritionOverridesByDate: z.record(date, z.strictObject({
    calories: amount.gt(0).nullish(), protein: amount.nullish(), carbs: amount.nullish(), fat: amount.nullish(),
  }).refine((overrides) => Object.values(overrides).some((value) => value !== undefined))).optional(),
});
const supplementScheduleSchema = nutritionCorrectionSchema.safeExtend({
  supplementScheduleByDate: z.record(date, z.array(id)).optional(),
}).refine(({ supplementScheduleByDate, supplements }) => {
  if (!supplementScheduleByDate) return true;
  const catalog = new Set(supplements?.catalog.map(({ id }) => id));
  return Object.values(supplementScheduleByDate).every((ids) => new Set(ids).size === ids.length && ids.every((id) => catalog.has(id)));
}, { message: 'Hay fechas con suplementos de la pauta duplicados o fuera del catálogo.' });
const v18Schema = supplementScheduleSchema.safeExtend({
  profile: profileDataSchema.shape.profile.unwrap().extend({
    objective: z.enum(NUTRITION_OBJECTIVES).optional(),
    trainingType: z.enum(TRAINING_TYPES).optional(),
  }).optional(),
  diaryPreferences: foodLockPreferences.extend({ macroDecimals: z.boolean().optional() }).optional(),
});
const v19Schema = v18Schema.safeExtend({
  meals: z.array(mealFields.extend({ entries: z.array(entry), pending: z.literal(true).optional() })),
  diaryPreferences: v18Schema.shape.diaryPreferences.unwrap().extend({ confirmMeals: z.boolean().optional() }).optional(),
});
const v20Schema = v19Schema.safeExtend({ training: trainingSchema.optional() });
const v21Schema = v20Schema.safeExtend({
  diaryPreferences: v20Schema.shape.diaryPreferences.unwrap().extend({
    correctPast: z.boolean().optional(), planFuture: z.boolean().optional(),
    useNutrition: z.boolean().optional(), useDayType: z.boolean().optional(), trackSupplements: z.boolean().optional(),
  }).optional(),
});
const calculation = z.union([amount, z.literal('remaining')]).optional()
const configuredTargets = targets.extend({
  formula: z.strictObject({ weight: amount.gt(0).optional(), protein: calculation, carbs: calculation, fat: calculation }).optional(),
}).refine(validFormula, { message: 'La fórmula y los gramos de la meta no coinciden.' })
const configuredRule = z.discriminatedUnion('mode', [
  z.strictObject({ mode: z.literal('daily'), targets: configuredTargets }),
  z.strictObject({ mode: z.literal('by-day'), presets: z.strictObject({ training: configuredTargets, rest: configuredTargets }) }),
])
const configuredPlan = goalPlan.extend({ nutrition: configuredRule.nullable().optional() })
const snapshotSchema = v21Schema.safeExtend({
  goalPlans: z.record(date, z.union([configuredPlan, z.strictObject({
    changes: configuredPlan.partial().refine(changes => Object.values(changes).some(value => value !== undefined)),
  })])).optional(),
  nutritionByDate: z.record(date, configuredTargets).optional(),
  diaryPreferences: v21Schema.shape.diaryPreferences.unwrap().extend({
    showMealTime: z.boolean().optional(), showSupplementTime: z.boolean().optional(), showSaved: z.boolean().optional(),
  }).optional(),
})
const legacyCalories = z.record(date, amount.gt(0));

export function migrateDiaryState(value: unknown): unknown {
  if (value === null || typeof value !== 'object' || !('diaryCorrections' in value || 'dayTypeHistory' in value || 'caloriesByDate' in value)) return value;
  const { diaryCorrections: _diary, dayTypeHistory: _dayType, ...snapshot } = value as Record<string, unknown>;
  const { caloriesByDate, ...data } = snapshot;
  if (caloriesByDate === undefined) return data;
  const parsed = legacyCalories.safeParse(caloriesByDate);
  if (!parsed.success || 'nutritionOverridesByDate' in data) return snapshot;
  return { ...data, nutritionOverridesByDate: Object.fromEntries(Object.entries(parsed.data).map(([date, calories]) => [date, { calories }])) };
}

const versionedDataMigration = versionedDataSchema.transform((data): AppData => {
  if (!data.diaryPreferences) return data;
  const { lockPastNutrition, unlockedNutritionDate, ...diaryPreferences } = data.diaryPreferences;
  return { ...data, diaryPreferences };
});
const legacyDataSchema = settings.extend({
  foods: z.array(legacyFood),
  meals: z.array(mealFields.extend({ entries: z.array(legacyEntry) })),
  templates: z.array(legacyTemplate),
}).refine(hasValidReferences, { message: invalidReferences });

export const appDataSchema = z.union([snapshotSchema, versionedDataMigration, legacyDataSchema]);

const backupFields = z.strictObject({
  app: z.literal("dezo"),
  exportedAt: z.iso.datetime(),
});
const backupVersion = 22;
export const currentBackupSchema = backupFields.extend({ version: z.literal(backupVersion), data: snapshotSchema });

// Keep the original validation boundary for each file version, even when two
// versions converge to the same representation after migration.
const backupSchema = z.discriminatedUnion("version", [
  backupFields.extend({ version: z.literal(1), data: legacyDataSchema }),
  backupFields.extend({ version: z.literal(2), data: currentDataSchema }),
  backupFields.extend({ version: z.literal(3), data: scheduledDataSchema }),
  backupFields.extend({ version: z.literal(4), data: supplementDataSchema }),
  backupFields.extend({ version: z.literal(5), data: fullPlanDataSchema }),
  backupFields.extend({ version: z.literal(6), data: goalPlanDataSchema }),
  backupFields.extend({ version: z.literal(7), data: profileDataSchema }),
  backupFields.extend({ version: z.literal(8), data: diaryPreferencesDataSchema }),
  backupFields.extend({ version: z.literal(9), data: nutritionByDateDataSchema }),
  backupFields.extend({ version: z.literal(10), data: z.preprocess(migrateDiaryState, nutritionByDateDataSchema) }),
  backupFields.extend({ version: z.literal(11), data: z.preprocess(migrateDiaryState, versionedDataMigration) }),
  backupFields.extend({ version: z.literal(12), data: z.preprocess(migrateDiaryState, diaryDataSchema) }),
  backupFields.extend({ version: z.literal([13, 14, 15]), data: z.preprocess(migrateDiaryState, nutritionCorrectionSchema) }),
  backupFields.extend({ version: z.literal(16), data: nutritionCorrectionSchema }),
  backupFields.extend({ version: z.literal(17), data: supplementScheduleSchema }),
  backupFields.extend({ version: z.literal(18), data: v18Schema }),
  backupFields.extend({ version: z.literal(19), data: v19Schema }),
  backupFields.extend({ version: z.literal(20), data: v20Schema }),
  backupFields.extend({ version: z.literal(21), data: v21Schema }),
  currentBackupSchema,
]);

export type Backup = z.infer<typeof currentBackupSchema>;

export function backupPlanningSummary(data: AppData): { adjustedDates: number; planDates: number } {
  const countDates = (...sources: (object | undefined)[]) =>
    new Set(sources.flatMap((source) => Object.keys(source ?? {}))).size;
  return {
    adjustedDates: countDates(data.dailyGoals, data.dayOverrides, data.nutritionByDate,
      data.nutritionOverridesByDate, data.supplementScheduleByDate),
    planDates: countDates(data.goalRules, data.goalPlans),
  };
}

export function createBackup(data: AppData, now = new Date()): Backup {
  return { app: "dezo", version: backupVersion, exportedAt: now.toISOString(), data: snapshotSchema.parse(migrateDiaryState(data)) };
}

export function readBackup(text: string): Backup {
  let decoded: unknown;
  try {
    decoded = JSON.parse(text);
  } catch {
    throw new Error("El archivo debe ser un respaldo JSON de Dezo.");
  }

  const parsed = backupSchema.safeParse(decoded);
  if (!parsed.success) {
    throw new Error("El respaldo tiene una versión incompatible o contiene registros inválidos.");
  }
  return { ...parsed.data, data: retainPlanning(parsed.data.data), version: backupVersion };
}
