import { z } from "zod";
import { BASE_NUTRIENTS, NUTRIENT_FIELDS, type AppData, type Food } from "./model.ts";

const amount = z.number().min(0).max(Number.MAX_SAFE_INTEGER);
const id = z.string().min(1);
const requiredText = z.string().trim().min(1);
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const instant = new Date(value + "T00:00:00Z");
  return Number.isFinite(instant.getTime()) && instant.toISOString().slice(0, 10) === value;
});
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
const legacyDataSchema = settings.extend({
  foods: z.array(legacyFood),
  meals: z.array(mealFields.extend({ entries: z.array(legacyEntry) })),
  templates: z.array(legacyTemplate),
}).refine(hasValidReferences, { message: invalidReferences });

export const appDataSchema = z.union([scheduledDataSchema, legacyDataSchema]);

const backupFields = z.strictObject({
  app: z.literal("dezo"),
  exportedAt: z.iso.datetime(),
});
const currentBackupSchema = backupFields.extend({ version: z.literal(3), data: scheduledDataSchema });
const portionBackupSchema = backupFields.extend({ version: z.literal(2), data: currentDataSchema });
const legacyBackupSchema = backupFields.extend({ version: z.literal(1), data: legacyDataSchema });
const backupSchema = z.discriminatedUnion("version", [currentBackupSchema, portionBackupSchema, legacyBackupSchema]);

export type Backup = z.infer<typeof currentBackupSchema>;

export function createBackup(data: AppData, now = new Date()): Backup {
  return { app: "dezo", version: 3, exportedAt: now.toISOString(), data };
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
  return { ...parsed.data, version: 3 };
}
