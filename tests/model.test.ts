import assert from "node:assert/strict";
import { test } from "node:test";
import { appDataSchema, createBackup, readBackup } from "../src/backup.ts";
import { addFoodVersion, updateFood } from "../src/foodCatalog.ts";
import { canEditNutritionDate, currentFoods, selectableFoods, unlockNutritionDate } from "../src/model.ts";
import { addSupplementIntakes, addSupplementToCatalog, recentSupplements, supplementScheduleProgress } from "../src/supplements.ts";
import { automaticDiaryTime, calculateNutrition, compareDiaryTimes, emptyData, formatMacro, formatNumber, formatNumberInput, historicalFoodIds, parseMacroNumber, parseNumber, recentDiaryFoods, requireEditableDiaryDate, todayKey, type Food, type Meal } from "../src/model.ts";
import type { MealEntry } from "../src/model.ts";
import { dayTypeAdjustment, goalStateForDate, habitualDayType, setDayTypeAdjustment, setGoalPlan, setGoalRule, setNutritionForDate, type GoalPlan } from "../src/model.ts";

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

test('una nueva versión entra al catálogo por fecha y conserva las referencias de las comidas anteriores', () => {
  const now = new Date(2026, 11, 12, 10);
  const entry: MealEntry = { id: 'entrada', foodId: yogurt.id, quantity: 100, unit: 'g' };
  const oldMeal: Meal = { id: 'ayer', date: '2026-12-11', name: 'Desayuno', time: null, entries: [entry] };
  const data = { ...emptyData(), foods: [yogurt], meals: [oldMeal], templates: [{ id: 'plantilla', name: 'Desayuno', time: null, entries: [entry] }] };
  const updated = addFoodVersion(data, yogurt.id, { ...yogurt, id: 'nueva', unit: 'ml', nutrition: { ...yogurt.nutrition, calories: 110 } }, now);
  const latest = updated.foods[1];
  assert.deepEqual(currentFoods(updated.foods), [latest]);
  assert.deepEqual(selectableFoods(updated.foods, '2026-12-11'), [yogurt]);
  assert.deepEqual(selectableFoods(updated.foods, '2026-12-12'), [latest]);
  assert.deepEqual(selectableFoods(updated.foods, '2026-12-13'), [latest]);
  assert.deepEqual(recentDiaryFoods(updated.meals, updated.foods, '2026-12-12'), [latest]);
  assert.deepEqual(selectableFoods([yogurt, { ...latest, archived: true }], '2026-12-11'), []);
  assert.equal(calculateNutrition(oldMeal.entries, updated.foods).totals.calories, 85);
  assert.equal(updated.meals, data.meals);
  assert.equal(updated.templates, data.templates);
  assert.deepEqual(readBackup(JSON.stringify(createBackup(updated))).data, updated);
  assert.throws(() => addFoodVersion(updated, yogurt.id, { ...yogurt, id: 'otra' }, now), /versión nueva/);
  assert.equal(appDataSchema.safeParse({ ...updated, foods: [{ ...latest, familyId: 'inexistente' }] }).success, false);
});

test('una corrección revisada recalcula solo la versión elegida y conserva los valores y la fecha del cambio', () => {
  const now = new Date(2026, 11, 12, 10);
  const meal = (id: string, date: string, foodId: string, portions: number): Meal => ({ id, date, name: '', time: null,
    entries: Array.from({ length: portions }, (_, index) => ({ foodId, id: `${index}`, unit: 'g', quantity: 100 })),
  });
  const data = addFoodVersion({ ...emptyData(), foods: [yogurt], meals: [meal('anterior', '2026-12-11', yogurt.id, 2)] },
    yogurt.id, { ...yogurt, id: 'nueva', nutrition: { ...yogurt.nutrition, calories: 115 } }, now);
  data.meals = [...data.meals, meal('actual', '2026-12-12', 'nueva', 1)];
  const fixed = { ...yogurt, nutrition: { ...yogurt.nutrition, calories: 90 } };
  const reviewed = { food: yogurt, mealIds: ['anterior'], correction: false };
  assert.throws(() => updateFood(data, fixed, reviewed, now), /bloqueada/);
  assert.throws(() => updateFood(data, fixed, { ...reviewed, mealIds: [], correction: true }, now), /comidas vinculadas/);
  assert.throws(() => updateFood(data, { ...fixed, unit: 'ml' }, { ...reviewed, correction: true }, now), /unidad actual/);
  const updated = updateFood(data, fixed, { ...reviewed, correction: true }, now);
  assert.deepEqual(updated.meals, data.meals);
  assert.deepEqual(updated.meals.map(({ entries }) => calculateNutrition(entries, updated.foods).totals.calories), [180, 115]);
  const change = updated.foods[0].corrections?.[0];
  assert.equal(change?.affectedMeals, 1);
  assert.equal(change?.at, now.toISOString());
  assert.equal(change?.before.nutrition.calories, 85);
  assert.equal(change?.after.nutrition.calories, 90);
  assert.throws(() => updateFood(updated, fixed, { ...reviewed, correction: true }, now), /cambió mientras/);
  assert.deepEqual(readBackup(JSON.stringify(createBackup(updated))).data, appDataSchema.parse(updated));

  const unlocked = { ...emptyData(), foods: [yogurt], meals: [data.meals[0]], diaryPreferences: { lockUsedFoods: false } };
  assert.equal(updateFood(unlocked, fixed, reviewed, now).foods[0].corrections?.length, 1);
});

test("el historial protege las fichas usadas antes de hoy y el Diario admite cambios en hoy y mañana", () => {
  const today = "2026-12-12";
  const meal = (date: string, foodId: string): Meal => ({
    id: date, date, name: "", time: null, entries: [{ id: date, foodId, quantity: 100, unit: "g" }],
  });
  const meals = [meal("2026-12-10", "avena"), meal("2026-12-11", "fruta"), meal(today, "fruta"), meal(today, "pan"), meal("2026-12-13", "arroz")];

  assert.deepEqual(historicalFoodIds(meals, today), new Set(["avena", "fruta"]));
  assert.doesNotThrow(() => requireEditableDiaryDate(today, today));
  assert.doesNotThrow(() => requireEditableDiaryDate("2026-12-13", today));
  assert.doesNotThrow(() => requireEditableDiaryDate("2027-01-01", "2026-12-31"));
  assert.throws(() => requireEditableDiaryDate("2026-12-11", today), /registros de Hoy y Mañana/);
  assert.throws(() => requireEditableDiaryDate("2026-12-14", today), /registros de Hoy y Mañana/);
});

test("los recientes toman hasta cinco alimentos disponibles y distintos de las últimas fechas registradas", () => {
  const third = { ...yogurt, id: "avena" };
  const older = { ...yogurt, id: "pan" };
  const oldest = { ...yogurt, id: "fruta" };
  const outsideLimit = { ...yogurt, id: "arroz" };
  const archived = { ...yogurt, id: "archivado", archived: true };
  const draft = { ...yogurt, id: "borrador", draft: true };
  const planned = { ...yogurt, id: "planificado" };
  const makeMeal = (id: string, date: string, foods: Food[]): Meal => ({
    id, date, name: "", time: null,
    entries: foods.map(({ id: foodId, unit }, index) => ({ id: String(index), foodId, unit, quantity: 100 })),
  });
  const meals = [
    makeMeal("hoy", "2026-12-10", [milk, yogurt, yogurt, archived, draft]),
    makeMeal("ayer", "2026-12-09", [third]),
    makeMeal("mañana", "2026-12-11", [planned]),
    makeMeal("anterior", "2026-12-08", [older]),
    makeMeal("más antiguo", "2026-12-07", [outsideLimit, oldest]),
  ];
  const foods = [yogurt, milk, third, older, oldest, outsideLimit, archived, draft, planned];

  assert.deepEqual(recentDiaryFoods(meals, foods, "2026-12-10"), [yogurt, milk, third, older, oldest]);
  assert.deepEqual(recentDiaryFoods([], foods, "2026-12-10"), []);
});

test("las comidas y las tomas se ordenan por hora, con empates y registros sin hora en su orden original", () => {
  const entries = [
    { id: "sin-hora-1", time: null },
    { id: "noche", time: "23:59" },
    { id: "mañana-1", time: "08:30" },
    { id: "sin-hora-2", time: null },
    { id: "mañana-2", time: "08:30" },
    { id: "medianoche", time: "00:00" },
  ];

  assert.deepEqual(entries.sort(compareDiaryTimes).map(({ id }) => id), [
    "medianoche", "mañana-1", "mañana-2", "noche", "sin-hora-1", "sin-hora-2",
  ]);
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

  assert.equal(backup.version, 11);
  assert.deepEqual(readBackup(JSON.stringify(backup)), backup);
  assert.deepEqual(readBackup(JSON.stringify({ ...backup, version: 3 })), backup);
  assert.deepEqual(readBackup(JSON.stringify({ ...backup, version: 2 })), backup);
  assert.throws(() => readBackup(JSON.stringify({ ...backup, version: 12 })), /incompatible/);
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
  assert.deepEqual(readBackup(JSON.stringify(legacyBackup)), { ...legacyBackup, version: 11, data: migrated });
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
  assert.deepEqual(readBackup(JSON.stringify({ ...backup, version: 3 })), backup);
  assert.equal(appDataSchema.safeParse({
    ...data, goalRules: { "2026-12-10": { mode: "by-day", presets: { training: { calories: 2150 } } } },
  }).success, false);
  assert.equal(appDataSchema.safeParse({
    ...data, goalRules: { "2026-12-10": { mode: "daily", targets: { protein: 100 } } },
  }).success, false);
});

test("las tomas conservan su fecha y hora opcional, comparten el catálogo y se incluyen en el respaldo", () => {
  const catalogued = [" Creatina ", "Magnesio", "creatína", "Omega-3"].reduce(addSupplementToCatalog, emptyData());
  const [creatine, magnesium, omega] = catalogued.supplements!.catalog;
  assert.throws(() => addSupplementIntakes(catalogued, "2026-12-10", null, [creatine.id, "Zinc"]), /catálogo/);
  assert.deepEqual(catalogued.supplements!.intakes, []);
  let data = addSupplementIntakes(catalogued, "2026-12-10", "08:30", [creatine.id, magnesium.id, creatine.id]);
  data = addSupplementIntakes(data, "2026-12-10", null, [creatine.id]);
  data = addSupplementIntakes(data, "2026-12-11", null, [omega.id]);
  const log = data.supplements!;
  assert.deepEqual(log.catalog.map(({ name }) => name), ["Creatina", "Magnesio", "Omega-3"]);
  assert.deepEqual(log.intakes.map(({ date, time, supplementId }) => [date, time, supplementId]), [
    ["2026-12-10", "08:30", creatine.id],
    ["2026-12-10", "08:30", magnesium.id],
    ["2026-12-10", null, creatine.id],
    ["2026-12-11", null, omega.id],
  ]);
  assert.deepEqual(recentSupplements(log, "2026-12-10"), [creatine, magnesium]);
  assert.deepEqual(recentSupplements(log, "2026-12-11"), [omega, creatine, magnesium]);
  assert.deepEqual(data.meals, []);
  assert.deepEqual(readBackup(JSON.stringify(createBackup(data))).data, data);
  assert.deepEqual(readBackup(JSON.stringify({ ...createBackup(data), version: 4 })).data, data);
  assert.equal(appDataSchema.safeParse({ ...data, supplements: { ...log, catalog: [] } }).success, false);
  assert.equal(appDataSchema.safeParse({ ...data, supplements: { ...log, intakes: [{ ...log.intakes[0], time: "24:00" }] } }).success, false);
});

test('la programación semanal y general conserva el historial y respeta un cambio manual de tipo de día', () => {
  const today = '2026-12-10';
  const old = setGoalRule(emptyData(), '2026-12-01', { mode: 'daily', targets: { calories: 1900 } });
  const catalogued = ['Creatina', 'Magnesio', 'Zinc'].reduce(addSupplementToCatalog, old);
  const [{ id: creatine }, { id: magnesium }, { id: zinc }] = catalogued.supplements!.catalog;
  const byDay = { training: { calories: 2500, protein: 150 }, rest: { calories: 2200, carbs: 200 } };
  const plan: GoalPlan = {
    dayType: { mode: 'weekly', days: { thu: 'training', fri: 'training', sat: 'rest' } },
    nutrition: { mode: 'by-day', presets: byDay },
    supplements: { [creatine]: { mode: 'weekly', days: { thu: true, sat: true } }, [magnesium]: { mode: 'general', value: true } },
  };
  const scheduled = setGoalPlan(catalogued, today, plan, today);
  const future = setGoalPlan(scheduled, '2026-12-18', {
    dayType: { mode: 'general', value: 'rest' }, nutrition: { mode: 'daily', targets: { calories: 2300 } }, supplements: {},
  }, today);
  assert.throws(() => setGoalPlan(future, '2026-12-09', plan, today), /desde hoy/);
  assert.deepEqual(goalStateForDate(future, '2026-12-09').goal, { preset: 'daily', targets: { calories: 1900 } });
  assert.deepEqual(goalStateForDate(future, '2026-12-10').goal?.targets, byDay.training);
  assert.deepEqual(goalStateForDate(future, '2026-12-12').goal?.targets, byDay.rest);
  assert.deepEqual(goalStateForDate(future, '2026-12-17').goal?.targets, byDay.training);
  assert.deepEqual(goalStateForDate({ ...future, dayOverrides: { [today]: 'rest' } }, today).goal?.targets, byDay.rest);
  assert.equal(goalStateForDate(future, '2026-12-18').dayKind, undefined);
  assert.equal(goalStateForDate(future, '2026-12-18').goal?.targets.calories, 2300);

  const firstIntake = addSupplementIntakes(future, today, null, [creatine]);
  const recorded = addSupplementIntakes(firstIntake, today, '10:00', [creatine, zinc]);
  const log = recorded.supplements!;
  const progressOn = (date: string) => {
    const { total, pending } = supplementScheduleProgress(log, goalStateForDate(recorded, date).plan, date);
    return { total, pending: pending.map(({ name }) => name) };
  };
  assert.deepEqual(progressOn('2026-12-09'), { total: 0, pending: [] });
  assert.deepEqual(progressOn(today), { total: 2, pending: ['Magnesio'] });
  assert.deepEqual(progressOn('2026-12-12'), { total: 2, pending: ['Creatina', 'Magnesio'] });
  assert.deepEqual(progressOn('2026-12-18'), { total: 0, pending: [] });
  assert.deepEqual(readBackup(JSON.stringify(createBackup(recorded))).data, recorded);
  assert.deepEqual(readBackup(JSON.stringify({ ...createBackup(recorded), version: 5 })).data, recorded);
  assert.equal(appDataSchema.safeParse({ ...recorded, supplements: { catalog: [], intakes: [] } }).success, false);
});

test('cada sección puede cambiar de vigencia sin sobrescribir los planes de las otras', () => {
  const today = '2026-12-10';
  const initial = addSupplementToCatalog(emptyData(), 'Creatina');
  const { id } = initial.supplements!.catalog[0];
  const supplementSchedule = { [id]: { mode: 'general', value: true } } as const;
  let data = setGoalPlan(initial, '2026-12-15', { changes: { supplements: supplementSchedule } }, today);
  data = setGoalPlan(data, today, { changes: { dayType: { mode: 'general', value: 'training' } } }, today);
  data = setGoalPlan(data, today, { changes: { nutrition: { mode: 'daily', targets: { calories: 2250 } } } }, today);
  data = setGoalPlan(data, '2026-12-16', { changes: { nutrition: null } }, today);
  assert.equal(goalStateForDate(data, '2026-12-09').plan, undefined);
  assert.equal(goalStateForDate(data, today).goal?.targets.calories, 2250);
  assert.deepEqual(goalStateForDate(data, today).plan?.supplements, {});
  assert.deepEqual(goalStateForDate(data, '2026-12-15').plan?.supplements, supplementSchedule);
  assert.equal(goalStateForDate(data, '2026-12-15').goal?.targets.calories, 2250);
  const after = goalStateForDate(data, '2026-12-16');
  assert.equal(after.dayKind, undefined);
  assert.equal(after.goal, undefined);
  assert.deepEqual(after.plan?.supplements, supplementSchedule);
  assert.deepEqual(readBackup(JSON.stringify(createBackup(data))).data, data);
});

test('las metas por tipo de día requieren una pauta, y los días sin marcar cuentan como descanso', () => {
  const today = '2026-12-12';
  const start = '2026-12-14';
  const nutrition = { mode: 'by-day', presets: { training: { calories: 2100 }, rest: { calories: 1850 } } } as const;
  const configured = setGoalPlan(emptyData(), today, { changes: { nutrition } }, today);
  const scheduled = setGoalPlan(configured, start, { changes: { dayType: { mode: 'weekly', days: { mon: 'training' } } } }, today);
  const overridden = { ...scheduled, dayOverrides: { '2026-12-15': 'training' } } as const;
  const allRest = setGoalPlan(overridden, '2026-12-20', { changes: { dayType: { mode: 'weekly', days: {} } } }, today);
  const single = setGoalPlan(allRest, '2026-12-21', { changes: { nutrition: { mode: 'daily', targets: { calories: 2000 } } } }, today);
  const noGoal = setGoalPlan(single, '2026-12-22', { changes: { nutrition: null } }, today);
  const restored = setGoalPlan(noGoal, '2026-12-23', { changes: { nutrition } }, today);
  const unscheduled = setGoalPlan(restored, '2026-12-24', { changes: { dayType: null } }, today);

  assert.equal(goalStateForDate(unscheduled, today).goal, undefined);
  assert.deepEqual(goalStateForDate(unscheduled, start).goal, { preset: 'training', targets: nutrition.presets.training });
  assert.deepEqual(goalStateForDate(unscheduled, '2026-12-15').goal, { preset: 'training', targets: nutrition.presets.training });
  assert.deepEqual(goalStateForDate(unscheduled, '2026-12-16').goal, { preset: 'rest', targets: nutrition.presets.rest });
  assert.equal(goalStateForDate(unscheduled, '2026-12-20').dayKind, 'rest');
  assert.equal(goalStateForDate(unscheduled, '2026-12-21').dayKind, undefined);
  assert.deepEqual(goalStateForDate(unscheduled, '2026-12-21').goal, { preset: 'daily', targets: { calories: 2000 } });
  assert.equal(goalStateForDate(unscheduled, '2026-12-22').goal, undefined);
  assert.equal(goalStateForDate(unscheduled, '2026-12-23').dayKind, 'rest');
  assert.equal(goalStateForDate(unscheduled, '2026-12-24').goal, undefined);
});

test('el perfil opcional se incluye en el respaldo y conserva el peso de versiones anteriores', () => {
  const old = { ...emptyData(), currentWeightKg: 72.4 };
  const oldBackup = { ...createBackup(old), version: 6 };
  assert.deepEqual(readBackup(JSON.stringify(oldBackup)).data, old);
  assert.deepEqual(appDataSchema.parse(old), old);
  const data = { ...old, profile: { name: 'Alex', heightCm: 174.5 } };
  const backup = createBackup(data);
  assert.deepEqual(readBackup(JSON.stringify(backup)), backup);
  assert.deepEqual(readBackup(JSON.stringify({ ...backup, version: 7 })), backup);
  assert.equal(appDataSchema.safeParse({ ...data, profile: { heightCm: 0 } }).success, false);
});

test('las preferencias del Diario se guardan y la hora se sugiere solo para la fecha local de hoy', () => {
  const legacyPreferences = { ...emptyData(), diaryPreferences: { mealTime: true, supplementTime: false } };
  assert.deepEqual(readBackup(JSON.stringify({ ...createBackup(legacyPreferences), version: 8 })).data, legacyPreferences);
  const data = { ...legacyPreferences, diaryPreferences: { ...legacyPreferences.diaryPreferences, mealsExpanded: true } };
  assert.deepEqual(appDataSchema.parse(data), data);
  assert.deepEqual(readBackup(JSON.stringify(createBackup(data))).data, data);
  assert.equal(appDataSchema.safeParse({ ...data, diaryPreferences: { mealTime: 'sí' } }).success, false);
  assert.equal(appDataSchema.safeParse({ ...data, diaryPreferences: { mealsExpanded: 'sí' } }).success, false);

  const now = new Date(2026, 11, 12, 7, 5);
  assert.equal(automaticDiaryTime('2026-12-11', now), '');
  assert.equal(automaticDiaryTime('2026-12-12', now), '07:05');
  assert.equal(automaticDiaryTime('2026-12-13', now), '');
});

test('las metas de un día tienen prioridad en su fecha y se guardan por separado de la programación', () => {
  const today = '2026-12-12';
  const tomorrow = '2026-12-13';
  const nextDay = '2026-12-14';
  const presets = { training: { calories: 2500 }, rest: { calories: 1900 } };
  const scheduled = setGoalPlan(emptyData(), today, { changes: {
    nutrition: { mode: 'by-day', presets },
    dayType: { mode: 'weekly', days: { sat: 'training', mon: 'training' } },
  } }, today);
  const planned = setGoalPlan(scheduled, tomorrow, { changes: { nutrition: null } }, today);
  const todayTargets = { calories: 2700, protein: 160, fat: 0 };
  const tomorrowTargets = { calories: 2100, carbs: 205.5 };
  const first = setNutritionForDate(planned, today, todayTargets, today);
  const both = setNutritionForDate(first, tomorrow, tomorrowTargets, today);

  assert.deepEqual(both.goalPlans, planned.goalPlans);
  assert.deepEqual(goalStateForDate(both, today).goal, { preset: 'training', targets: todayTargets });
  assert.deepEqual(goalStateForDate(both, tomorrow).goal, { preset: 'daily', targets: tomorrowTargets });
  assert.equal(goalStateForDate(both, tomorrow).oneDay, true);
  assert.deepEqual(goalStateForDate(both, nextDay), goalStateForDate(planned, nextDay));
  assert.deepEqual(goalStateForDate(both, today).rule, goalStateForDate(planned, today).rule);
  assert.deepEqual(goalStateForDate(both, today).presets, presets);
  assert.deepEqual(goalStateForDate(setNutritionForDate(both, today, null, today), today), goalStateForDate(planned, today));
  assert.equal(goalStateForDate(setNutritionForDate(both, tomorrow, null, today), tomorrow).goal, undefined);
  assert.throws(() => setNutritionForDate(both, today, null, tomorrow));
  assert.throws(() => setNutritionForDate(both, nextDay, tomorrowTargets, today));
  assert.deepEqual(readBackup(JSON.stringify({ ...createBackup(both), version: 9 })).data, both);
  assert.equal(appDataSchema.safeParse({ ...both, nutritionByDate: { [today]: { calories: 0 } } }).success, false);
});

test('un ajuste de Entreno o Descanso afecta solo a su fecha y registra el cambio y su retiro', () => {
  const today = '2026-12-12';
  const tomorrow = '2026-12-13';
  const now = new Date(2026, 11, 12, 9);
  const later = new Date(2026, 11, 12, 12);
  const presets = { training: { calories: 2500 }, rest: { calories: 1900 } };
  const nutrition = { mode: 'by-day', presets } as const;
  const scheduled = setGoalPlan(emptyData(), today, { changes: {
    nutrition, dayType: { mode: 'weekly', days: { mon: 'training' } },
  } }, today);
  const oneDay = setNutritionForDate(scheduled, tomorrow, { calories: 2100 }, today);
  const adjusted = setDayTypeAdjustment(oneDay, tomorrow, 'training', now);
  const removed = setDayTypeAdjustment(adjusted, tomorrow, null, later);

  assert.equal(dayTypeAdjustment(adjusted, tomorrow), 'training');
  assert.equal(habitualDayType(adjusted, tomorrow), 'rest');
  assert.deepEqual(goalStateForDate(adjusted, tomorrow).goal, { preset: 'training', targets: { calories: 2100 } });
  assert.deepEqual(goalStateForDate(adjusted, today), goalStateForDate(scheduled, today));
  assert.deepEqual(adjusted.goalPlans, scheduled.goalPlans);
  assert.deepEqual(goalStateForDate(removed, tomorrow).goal, { preset: 'rest', targets: { calories: 2100 } });
  assert.equal(dayTypeAdjustment(removed, tomorrow), undefined);
  assert.deepEqual(removed.dayTypeHistory?.[tomorrow], [
    { at: now.toISOString(), before: 'rest', after: 'training', removed: false },
    { at: later.toISOString(), before: 'training', after: 'rest', removed: true },
  ]);
  assert.throws(() => setDayTypeAdjustment(adjusted, '2026-12-11', 'training', now), /desde hoy/);
  assert.throws(() => setDayTypeAdjustment(emptyData(), tomorrow, 'rest', now), /metas por tipo/);
  assert.deepEqual(readBackup(JSON.stringify(createBackup(removed))).data, removed);
  assert.deepEqual(readBackup(JSON.stringify({ ...createBackup(removed), version: 10 })).data, removed);

  const unscheduled = setGoalPlan(emptyData(), today, { changes: { nutrition } }, today);
  const future = '2026-12-16';
  assert.equal(goalStateForDate(unscheduled, future).goal, undefined);
  assert.deepEqual(goalStateForDate(setDayTypeAdjustment(unscheduled, future, 'rest', now), future).goal,
    { preset: 'rest', targets: presets.rest });

  const legacy = { ...scheduled, dailyGoals: { [tomorrow]: { preset: 'training' as const, targets: presets.training, manual: true } } };
  assert.equal(dayTypeAdjustment(legacy, tomorrow), 'training');
  assert.equal(goalStateForDate(setDayTypeAdjustment(legacy, tomorrow, null, now), tomorrow).dayKind, 'rest');
});

test('desbloquear una meta pasada permite cambiar una sola fecha y la bloquea al guardar', () => {
  const today = '2026-12-12';
  const past = '2026-12-10';
  const yesterday = '2026-12-11';
  const data = setGoalPlan(emptyData(), past, { changes: { nutrition: { mode: 'daily', targets: { calories: 1800 } } } }, past);
  assert.equal(canEditNutritionDate(data, past, today), false);
  assert.throws(() => unlockNutritionDate(data, today, today), /anterior a hoy/);
  assert.throws(() => unlockNutritionDate(data, '2026-11-31', today), /anterior a hoy/);

  const unlocked = unlockNutritionDate(data, past, today);
  assert.equal(canEditNutritionDate(unlocked, past, today), true);
  assert.equal(canEditNutritionDate(unlocked, yesterday, today), false);
  assert.equal(canEditNutritionDate(setNutritionForDate(unlocked, today, { calories: 2000 }, today), past, today), true);
  assert.equal(canEditNutritionDate(unlockNutritionDate(unlocked, yesterday, today), past, today), false);
  const saved = setNutritionForDate(unlocked, past, { calories: 1900, protein: 140 }, today);
  assert.equal(canEditNutritionDate(saved, past, today), false);
  assert.throws(() => setNutritionForDate(saved, past, null, today), /bloqueada/);
  assert.deepEqual(goalStateForDate(saved, past).goal?.targets, { calories: 1900, protein: 140 });
  assert.deepEqual(goalStateForDate(saved, yesterday).goal?.targets, { calories: 1800 });
  assert.deepEqual(saved.goalPlans, data.goalPlans);
  assert.doesNotThrow(() => readBackup(JSON.stringify(createBackup(unlocked))));

  const open = { ...saved, diaryPreferences: { lockPastNutrition: false } };
  assert.equal(canEditNutritionDate(open, past, today), true);
  assert.equal(canEditNutritionDate(open, '2026-12-14', today), false);
  assert.equal(goalStateForDate(setNutritionForDate(open, past, null, today), past).goal?.targets.calories, 1800);
});
