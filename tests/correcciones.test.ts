import assert from 'node:assert/strict'
import { test } from 'node:test'
import { changeDiaryDayType, commitDiaryCorrection, diaryDayType, reviewDiaryCorrection } from '../src/diaryCorrection.ts'
import { emptyData, goalStateForDate, type AppData, type Meal } from '../src/model.ts'

const date = '2026-12-11'
const now = new Date(2026, 11, 12, 10)
const dinner: Meal = { id: 'cena', date, name: '', time: null, entries: [] }
const breakfast: Meal = { id: 'desayuno', date, name: '', time: '08:00', entries: [] }

test('la revisión numera las comidas como en el Diario y el guardado conserva el orden de registro', () => {
  const original = { ...emptyData(), meals: [dinner, breakfast] }
  const draft = { ...original, meals: [
    { ...dinner, name: 'Cena' },
    { ...breakfast, time: '08:10' },
    { ...breakfast, id: 'almuerzo', time: '12:00' },
  ] }
  const changes = reviewDiaryCorrection(original, draft, date)
  assert.deepEqual(changes.map(({ label }) => label), ['Comida 1 · Hora', 'Comida 2 · Nombre', 'Comida 2'])
  const saved = commitDiaryCorrection(original, original, draft, date, now)
  assert.deepEqual(saved.meals, draft.meals)
  assert.deepEqual(original.meals, [dinner, breakfast])
})

test('el nombre literal «Sin nombre» y el nombre vacío se distinguen al revisar y guardar', () => {
  const original = { ...emptyData(), meals: [dinner] }
  const draft = { ...original, meals: [{ ...dinner, name: 'Sin nombre' }] }
  const changes = reviewDiaryCorrection(original, draft, date)
  assert.equal(changes.length, 1)
  assert.notEqual(changes[0].before, changes[0].after)
  const saved = commitDiaryCorrection(original, original, draft, date, now)
  assert.equal(saved.meals[0].name, 'Sin nombre')
  assert.equal(commitDiaryCorrection(saved, saved, original, date, now).meals[0].name, '')
})

test('el borrador detecta una ficha modificada incluso si solo se usó en una entrada nueva', () => {
  const original: AppData = {
    ...emptyData(), meals: [breakfast],
    foods: [{ id: 'pan', name: 'Pan', unit: 'g', nutrition: { calories: 260, carbs: 60, protein: 4, fat: 0.5, sugar: 0, sodium: 10 } }],
  }
  const draft: AppData = { ...original, meals: [{ ...breakfast, entries: [{ id: 'entrada', foodId: 'pan', quantity: 40, unit: 'g' }] }] }
  const current = { ...original, foods: [{ ...original.foods[0], name: 'Pan integral' }] }
  assert.throws(() => commitDiaryCorrection(current, original, draft, date, now), /cambiaron/)
  assert.deepEqual(current.meals, [breakfast])
})

test('un cambio de tipo conserva las metas manuales antiguas sin alternativa y se puede deshacer', () => {
  const targets = { calories: 1850, protein: 140, fat: 52, carbs: 205.5 }
  const original: AppData = {
    ...emptyData(),
    dailyGoals: { [date]: { preset: 'training', targets, manual: true } },
  }
  const draft = changeDiaryDayType(original, date, 'training', true, now)
  assert.deepEqual(goalStateForDate(draft, date).goal?.targets, targets)
  assert.deepEqual(reviewDiaryCorrection(original, draft, date).map(({ label }) => label), ['Tipo de día'])
  const saved = commitDiaryCorrection(original, original, draft, date, now)
  assert.equal(diaryDayType(saved, date), 'rest')
  assert.deepEqual(goalStateForDate(saved, date).goal?.targets, targets)
  const undone = changeDiaryDayType(draft, date, 'rest', true, now)
  assert.deepEqual(reviewDiaryCorrection(original, undone, date), [])
  assert.equal(commitDiaryCorrection(original, original, undone, date, now), original)
})

test('volver a un día manual con metas distintas de las predefinidas recupera sus valores originales', () => {
  const targets = { calories: 1850, protein: 120 }
  const training = { calories: 2250, protein: 155 }
  const rest = { calories: 1700, protein: 105 }
  for (const alternative of [null, rest]) {
    for (const habitual of [null, 'training', 'rest'] as const) {
      const original: AppData = {
        ...emptyData(),
        goalPresets: { training, rest: alternative },
        dailyGoals: { [date]: { preset: 'training', targets, manual: true } },
        ...(habitual && { goalPlans: { [date]: { dayType: { mode: 'general', value: habitual }, supplements: {} } } }),
      }
      const draft = changeDiaryDayType(original, date, 'training', true, now)
      assert.deepEqual(goalStateForDate(draft, date).goal?.targets, alternative ?? targets)
      const saved = commitDiaryCorrection(original, original, draft, date, now)
      assert.equal(diaryDayType(saved, date), 'rest')
      assert.deepEqual(goalStateForDate(saved, date).goal?.targets, alternative ?? targets)
      const undone = changeDiaryDayType(draft, date, 'rest', true, now)
      assert.deepEqual(reviewDiaryCorrection(original, undone, date), [])
      assert.equal(commitDiaryCorrection(original, original, undone, date, now), original)
    }
  }
})
