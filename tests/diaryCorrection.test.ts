import assert from 'node:assert/strict'
import { test } from 'node:test'
import { appDataSchema, createBackup, readBackup } from '../src/backup.ts'
import { commitDiaryCorrection, diaryCorrectionHistory, diaryDayType, reviewDiaryCorrection } from '../src/diaryCorrection.ts'
import { emptyData, goalStateForDate, setNutritionForDate, withDayTypeAdjustment, withNutritionTarget, type AppData, type Meal } from '../src/model.ts'

const date = '2026-12-11'
const today = '2026-12-12'
const now = new Date(2026, 11, 12, 10, 30)
const meal: Meal = { id: 'meal', name: 'Desayuno', date, time: '08:00', entries: [{ id: 'entry', foodId: 'oats', quantity: 50, unit: 'g' }] }

function dataForCorrection(): AppData {
  return {
    ...emptyData(),
    foods: [{ id: 'oats', name: 'Avena', unit: 'g', nutrition: { calories: 350, protein: 10, fat: 5, carbs: 55, sugar: 0, sodium: 0 } }],
    meals: [meal, { id: 'snack', name: 'Colación', date, time: '16:00', entries: [] }],
    dayOverrides: { [date]: 'rest' },
    dayTypeHistory: { [date]: [{ at: '2026-12-10T18:00:00.000Z', before: null, after: 'rest', removed: false }] },
    nutritionByDate: { [date]: { calories: 1800, protein: 140 } },
    supplements: { catalog: [{ id: 'zinc', name: 'Zinc' }, { id: 'mag', name: 'Magnesio' }], intakes: [{ id: 'z1', supplementId: 'zinc', date, time: null }] },
  }
}

test('la corrección confirma el borrador completo y guarda los valores anteriores y nuevos en una sola revisión', () => {
  const original = dataForCorrection()
  const draft = withNutritionTarget(withDayTypeAdjustment(original, date, 'training'), date, { calories: 2100, protein: 155 })
  draft.meals = [{ ...meal, time: '09:00', entries: [{ ...meal.entries[0], quantity: 65.125 }] }, { ...meal, id: 'lunch', name: 'Almuerzo' }]
  draft.supplements = { ...original.supplements!, intakes: [{ id: 'm1', supplementId: 'mag', date, time: '21:30' }] }
  const changes = reviewDiaryCorrection(original, draft, date)
  assert.deepEqual(changes.map(({ label }) => label), ['Tipo de día', 'Meta de calorías', 'Meta de proteínas', 'Desayuno · Hora', 'Desayuno · Avena', 'Colación', 'Almuerzo', 'Toma de Zinc', 'Toma de Magnesio'])
  assert.deepEqual(changes[4], { label: 'Desayuno · Avena', before: '50 g', after: '65,125 g' })
  assert.equal(changes[5].after, null)
  assert.equal(changes[6].before, null)
  assert.equal(original.meals[0].entries[0].quantity, 50)
  assert.equal(original.supplements!.intakes[0].supplementId, 'zinc')

  const otherMeal = { ...meal, id: 'today', date: today }
  const current = { ...original, meals: [...original.meals, otherMeal], nutritionByDate: { ...original.nutritionByDate, [today]: { calories: 1700 } } }
  const saved = commitDiaryCorrection(current, original, draft, date, now)
  assert.equal(diaryDayType(saved, date), 'training')
  assert.equal(goalStateForDate(saved, date).goal?.targets.calories, 2100)
  assert.equal(goalStateForDate(saved, today).goal?.targets.calories, 1700)
  assert.deepEqual(saved.meals, [draft.meals[0], otherMeal, draft.meals[1]])
  assert.deepEqual(saved.supplements, draft.supplements)
  assert.deepEqual(saved.diaryCorrections?.[date], [{ at: now.toISOString(), changes }])
  assert.equal(diaryCorrectionHistory(saved, date).length, 2)
  assert.deepEqual(readBackup(JSON.stringify(createBackup(saved))).data, saved)
})

test('una revisión rechaza ediciones concurrentes de ese día y evita guardados repetidos', () => {
  const original = dataForCorrection()
  const draft = withNutritionTarget(original, date, { calories: 1950 })
  const changed = { ...original, meals: [{ ...meal, time: '06:30' }] }
  assert.throws(() => commitDiaryCorrection(changed, original, draft, date, now), /cambiaron/)
  assert.equal(changed.nutritionByDate?.[date].calories, 1800)
  assert.throws(() => commitDiaryCorrection(original, original, draft, today, now), /anterior a hoy/)
  const saved = commitDiaryCorrection(original, original, draft, date, now)
  assert.throws(() => commitDiaryCorrection(saved, original, draft, date, now), /cambiaron/)
  assert.equal(commitDiaryCorrection(original, original, original, date, now), original)
})

test('los respaldos anteriores conservan las metas, las fichas y el historial, con los días pasados bloqueados', () => {
  const original = dataForCorrection()
  const oldData = { ...original, diaryPreferences: { lockPastNutrition: false, unlockedNutritionDate: date, lockUsedFoods: false } }
  const backup = { ...createBackup(original), version: 11, data: oldData }
  const migrated = readBackup(JSON.stringify(backup)).data
  assert.deepEqual(migrated.diaryPreferences, { lockUsedFoods: false })
  assert.deepEqual(migrated.nutritionByDate, original.nutritionByDate)
  assert.deepEqual(migrated.dayTypeHistory, original.dayTypeHistory)
  assert.deepEqual(appDataSchema.parse(oldData), migrated)
  assert.throws(() => setNutritionForDate(migrated, date, { calories: 2100 }, today), /Hoy y Mañana/)
})
