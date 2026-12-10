import assert from "node:assert/strict";
import { test } from "node:test";
import { appDataSchema, createBackup, readBackup } from "../src/backup.ts";
import { calculateNutrition, emptyData, formatMacro, formatNumber, formatNumberInput, parseMacroNumber, parseNumber, recentDiaryFoods, todayKey, type Food, type Meal } from "../src/model.ts";
import type { MealEntry } from "../src/model.ts";
import { goalStateForDate, setGoalRule } from "../src/model.ts";

const yogurt: Food = {
  id: "yogur",
  name: "Yogur natural",
  brand: "Marca A",
  unit: "g",
  nutrition: { calories: 85, protein: 10, fat: 2, carbs: 6, sugar: 4, sodium: 48, fiber: 0 },
};

const milk: Food = {
  id: "leche",
  name: "Leche",
  unit: "ml",
  nutrition: { calories: 52, protein: 3.2, fat: 1.9, carbs: 5.2, sugar: 5.2, sodium: 42 },
};

test("los recientes toman hasta tres alimentos disponibles y distintos de las últimas fechas registradas", () => {
  const third = { ...yogurt, id: "avena" };
  const older = { ...yogurt, id: "pan" };
  const archived = { ...yogurt, id: "archivado", archived: true };
  const planned = { ...yogurt, id: "planificado" };
  const makeMeal = (id: string, date: string, foods: Food[]): Meal => ({
    id, date, name: "", time: null,
    entries: foods.map(({ id: foodId, unit }, index) => ({ id: String(index), foodId, unit, quantity: 100 })),
  });
  const meals = [
    makeMeal("hoy", "2026-12-10", [milk, yogurt, yogurt, archived]),
    makeMeal("ayer", "2026-12-09", [third]),
    makeMeal("mañana", "2026-12-11", [planned]),
    makeMeal("anterior", "2026-12-08", [older]),
  ];
  const foods = [yogurt, milk, third, older, archived, planned];

  assert.deepEqual(recentDiaryFoods(meals, foods, "2026-12-10"), [yogurt, milk, third]);
  assert.deepEqual(recentDiaryFoods([], foods, "2026-12-10"), []);
});

test("al cambiar los gramos se recalcula el aporte sin redondear las entradas", () => {
  const entry: MealEntry = { id: "entrada", foodId: yogurt.id, quantity: 200, unit: "g" };
  const first = calculateNutrition([entry], [yogurt]);
  const changed = calculateNutrition([{ ...entry, quantity: 150 }], [yogurt]);
  assert.equal(first.totals.calories, 170);
  assert.equal(changed.totals.calories, 127.5);
  assert.equal(changed.totals.protein, 15);
  assert.equal(changed.totals.carbs, 9);
});

test("el diario suma porciones en gramos y mililitros usando la base de cada ficha", () => {
  const solid: MealEntry = { id: "entrada-g", foodId: yogurt.id, quantity: 150, unit: "g" };
  const liquid: MealEntry = { id: "entrada-ml", foodId: milk.id, quantity: 250, unit: "ml" };
  const { totals } = calculateNutrition([solid, liquid], [yogurt, milk]);
  assert.equal(totals.calories, 257.5);
  assert.equal(totals.protein, 23);
  assert.equal(totals.carbs, 22);

  const invalid = calculateNutrition([{ ...liquid, unit: "g" }], [milk]);
  assert.equal(invalid.totals.calories, 0);
  assert.equal(invalid.missing.calories, 1);
});

test("las entradas copiadas se calculan con la ficha vigente, aun si se archivó", () => {
  const first: MealEntry = { id: "original", foodId: yogurt.id, quantity: 150, unit: "g" };
  const copy = { ...first, id: "copia" };
  const corrected = { ...yogurt, archived: true, nutrition: { ...yogurt.nutrition, calories: 90 } };
  assert.equal(calculateNutrition([first, copy], [corrected]).totals.calories, 270);
});

test("un cero declarado no cuenta como un valor faltante", () => {
  const line: MealEntry = { id: "entrada", foodId: yogurt.id, quantity: 200, unit: "g" };
  const { totals, missing } = calculateNutrition([line], [yogurt]);
  assert.equal(totals.fiber, 0);
  assert.equal(missing.fiber, 0);
  assert.equal(missing.saturatedFat, 1);
});

test("las cantidades aceptan decimales locales y el diario usa una fecha civil", () => {
  assert.equal(parseNumber("50,5"), 50.5);
  assert.equal(parseNumber("50.5"), 50.5);
  assert.equal(formatNumberInput(50.5), "50,5");
  assert.equal(parseNumber("0"), 0);
  assert.equal(parseNumber(""), null);
  assert.equal(parseNumber("-4"), null);
  assert.equal(parseNumber("Infinity"), null);
  assert.equal(parseNumber(formatNumberInput(0.0000001)), 0.0000001);
  assert.equal(todayKey(new Date(2026, 11, 6, 23, 59)), "2026-12-06");
});

test("los macros admiten hasta dos decimales en ambos formatos", () => {
  assert.equal(parseMacroNumber("50"), 50);
  assert.equal(parseMacroNumber("50,5"), 50.5);
  assert.equal(parseMacroNumber("50.5"), 50.5);
  assert.equal(parseMacroNumber("50,25"), 50.25);
  assert.equal(parseMacroNumber("50.25"), 50.25);
  assert.equal(parseMacroNumber("50,255"), null);
  assert.equal(parseMacroNumber("50.255"), null);
  assert.equal(parseMacroNumber("50,255", 50.255), 50.255);
  assert.equal(formatNumber(50, 2), "50");
  assert.equal(formatNumber(50.5, 2), "50,5");
  assert.equal(formatNumber(50.25, 2), "50,25");
});

test("los aportes de macros se suman antes de redondear el total a dos decimales", () => {
  const food: Food = {
    ...yogurt,
    nutrition: { ...yogurt.nutrition, calories: 85.03, protein: 1.03, carbs: 2.15, fat: 0.29 },
  };
  const portion: MealEntry = { id: "mitad", foodId: food.id, quantity: 50, unit: "g" };
  const single = calculateNutrition([portion], [food]).totals;
  const combined = calculateNutrition([portion, { ...portion, id: "otra-mitad" }], [food]).totals;

  assert.equal(single.protein, 0.52);
  assert.equal(single.carbs, 1.08);
  assert.equal(single.fat, 0.15);
  assert.equal(single.calories, 42.515);
  assert.equal(combined.protein, 1.03);
  assert.equal(combined.carbs, 2.15);
  assert.equal(combined.fat, 0.29);
});

test("los resúmenes muestran los macros con exactamente un decimal", () => {
  assert.equal(formatMacro(0), "0,0");
  assert.equal(formatMacro(12), "12,0");
  assert.equal(formatMacro(12.54), "12,5");
  assert.equal(formatMacro(12.55), "12,6");
  assert.equal(formatMacro(12.545), "12,6");
  assert.equal(formatNumberInput(12.55), "12,55");
});

test("las metas nuevas se aplican desde su fecha y conservan las del historial", () => {
  const data = emptyData();
  const previous = { preset: "training" as const, targets: { calories: 2100, protein: 140 }, manual: true };
  data.dailyGoals["2026-12-09"] = previous;
  data.dailyGoals["2026-12-12"] = previous;
  const single = setGoalRule(data, "2026-12-10", { mode: "daily", targets: { calories: 2200, fat: 0 } });
  const shared = { preset: "daily", targets: { calories: 2200, fat: 0 } };

  assert.deepEqual(goalStateForDate(single, "2026-12-09").goal, previous);
  assert.equal(goalStateForDate(single, "2026-12-08").goal, undefined);
  assert.deepEqual(goalStateForDate(single, "2026-12-12").goal, shared);
  assert.deepEqual(goalStateForDate(single, "2090-01-01").goal, shared);
  assert.deepEqual(single.dailyGoals, data.dailyGoals);

  const presets = { training: { calories: 2400, protein: 145 }, rest: { calories: 2150 } };
  const separate = setGoalRule(single, "2026-12-12", { mode: "by-day", presets });
  assert.deepEqual(goalStateForDate(separate, "2026-12-11").goal, shared);
  assert.deepEqual(goalStateForDate(separate, "2026-12-12").goal, { preset: "training", targets: presets.training });
  assert.equal(goalStateForDate(separate, "2026-12-13").goal, undefined);
  assert.deepEqual(goalStateForDate(separate, "2026-12-13").presets, presets);

  const sameTargets = setGoalRule(separate, "2026-12-14", { mode: "by-day", presets: { training: presets.rest, rest: presets.rest } });
  assert.deepEqual(goalStateForDate(sameTargets, "2026-12-14").goal, { preset: "daily", targets: presets.rest });
  assert.equal(goalStateForDate(sameTargets, "2026-12-14").presets, null);
  const differentMacros = setGoalRule(sameTargets, "2026-12-15", { mode: "by-day", presets: { training: { ...presets.rest, fat: 0 }, rest: presets.rest } });
  assert.equal(goalStateForDate(differentMacros, "2026-12-15").rule?.mode, "by-day");
});

test("el respaldo conserva los vínculos y rechaza referencias, fechas o versiones inválidas", () => {
  const data = emptyData();
  data.foods = [yogurt, milk];
  data.meals = [{
    id: "once",
    date: "2026-12-06",
    name: "Once",
    time: null,
    entries: [{ id: "entrada", foodId: yogurt.id, quantity: 150, unit: "g" }],
  }];
  data.templates = [{
    id: "plantilla",
    name: "Vaso de leche",
    time: null,
    entries: [{ id: "bebida", foodId: milk.id, quantity: 250, unit: "ml" }],
  }];
  const backup = createBackup(data, new Date("2026-12-06T15:21:00Z"));

  assert.equal(backup.version, 3);
  assert.deepEqual(readBackup(JSON.stringify(backup)), backup);
  assert.deepEqual(readBackup(JSON.stringify({ ...backup, version: 2 })), backup);
  assert.throws(() => readBackup(JSON.stringify({ ...backup, version: 4 })), /incompatible/);
  assert.throws(() => readBackup(JSON.stringify({ ...backup, version: 1 })), /inválidos/);
  assert.throws(() => readBackup(JSON.stringify({ ...backup, data: { ...data, foods: [] } })), /inválidos/);
  const meals = [{ ...data.meals[0], date: "2026-02-29" }];
  assert.throws(() => readBackup(JSON.stringify({ ...backup, data: { ...data, meals } })), /inválidos/);

  const template = data.templates[0];
  const line = template.entries[0];
  const withEntry = (item: unknown) => ({ ...data, templates: [{ ...template, entries: [item] }] });
  assert.equal(appDataSchema.safeParse(withEntry({ ...line, unit: "g" })).success, false);
  assert.equal(appDataSchema.safeParse(withEntry({ ...line, grams: line.quantity })).success, false);
});

test("los datos y respaldos antiguos conservan los gramos de cada comida y plantilla", () => {
  const legacyEntry = { id: "entrada", foodId: yogurt.id, grams: 125.5 };
  const legacyTemplate = { id: "base", name: "Colación", time: null, entries: [legacyEntry] };
  const legacyData = {
    ...emptyData(),
    foods: [{ id: yogurt.id, name: yogurt.name, brand: yogurt.brand, nutrition: yogurt.nutrition }],
    meals: [{ ...legacyTemplate, id: "colación", date: "2026-12-06" }],
    templates: [legacyTemplate],
  };
  const legacyBackup = { app: "dezo", version: 1, exportedAt: "2026-12-06T15:21:00.000Z", data: legacyData };
  const migrated = appDataSchema.parse(legacyData);
  assert.deepEqual(migrated.foods, [yogurt]);
  for (const item of [...migrated.meals, ...migrated.templates]) {
    assert.deepEqual(item.entries, [{ id: legacyEntry.id, foodId: yogurt.id, quantity: 125.5, unit: "g" }]);
  }
  assert.deepEqual(readBackup(JSON.stringify(legacyBackup)), { ...legacyBackup, version: 3, data: migrated });
  assert.deepEqual(appDataSchema.parse(migrated), migrated);
});

test("el respaldo conserva comidas sin nombre o sin alimentos y límites opcionales de indicadores", () => {
  const data = emptyData();
  const meal = { id: "comida-vacía", date: "2026-12-06", name: "", time: "14:30", entries: [] };
  data.meals = [meal];
  data.nutrientLimits = { fiber: { min: 15 }, sodium: { max: 1200 } };

  const backup = createBackup(data);
  assert.deepEqual(readBackup(JSON.stringify(backup)).data, data);
  assert.equal(appDataSchema.safeParse({ ...data, templates: [{ id: meal.id, name: "Plantilla", time: meal.time, entries: [] }] }).success, false);
  assert.equal(appDataSchema.safeParse({
    ...data, foods: [yogurt], templates: [{ id: meal.id, name: "", time: meal.time, entries: [{ id: "linea", foodId: yogurt.id, unit: "g", quantity: 100 }] }],
  }).success, false);
  assert.equal(appDataSchema.safeParse({ ...data, nutrientLimits: { sodium: { min: 10, max: 2 } } }).success, false);
});

test("el respaldo guarda las vigencias y distingue los macros vacíos de un cero", () => {
  const data = setGoalRule(emptyData(), "2026-12-10", { mode: "daily", targets: { calories: 2100, fat: 0 } });
  const backup = createBackup(data);
  assert.deepEqual(readBackup(JSON.stringify(backup)), backup);
  assert.equal(appDataSchema.safeParse({
    ...data, goalRules: { "2026-12-10": { mode: "by-day", presets: { training: { calories: 2150 } } } },
  }).success, false);
  assert.equal(appDataSchema.safeParse({
    ...data, goalRules: { "2026-12-10": { mode: "daily", targets: { protein: 100 } } },
  }).success, false);
});
