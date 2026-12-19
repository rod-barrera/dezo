import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import * as backup from '../src/backup.ts'
import { calculateNutrition, emptyData, goalStateForDate } from '../src/model.ts'

function sample(file: string): string {
  return readFileSync(new URL('./fixtures/backups/' + file + '.json', import.meta.url), 'utf8')
}

test('RES-001 conserva el archivo v18, la identidad de las fichas, ceros, nulos y pautas vacías', () => {
  const text = sample('v18')
  const restored = backup.readBackup(text)
  assert.deepEqual(restored, { ...JSON.parse(text), version: 20 })
  const exported = backup.createBackup(restored.data, new Date(restored.exportedAt))
  assert.deepEqual(exported, restored)
  const { foods, meals, templates } = restored.data
  assert.equal(calculateNutrition(meals[0].entries, foods).totals.calories, 125)
  assert.equal(calculateNutrition(templates[0].entries, foods).totals.protein, 16.5)
  assert.deepEqual(goalStateForDate(restored.data, '2026-12-17').goal?.targets, { calories: 1850, protein: 120, fat: 0 })
})

test('RES-002 las versiones 1 a 20 se importan y se vuelven a exportar en v20', () => {
  for (let version = 1; version <= 20; version++) {
    const restored = backup.readBackup(JSON.stringify({
      app: 'dezo', exportedAt: '2026-12-18T00:00:00.000Z', version, data: emptyData(),
    }))
    assert.equal(restored.version, 20)
    assert.deepEqual(backup.createBackup(restored.data, new Date(restored.exportedAt)), restored)
  }
  for (const name of ['v01', 'v13']) {
    const normalized = backup.readBackup(sample(name))
    assert.deepEqual(normalized, JSON.parse(sample(name + '.expected')))
    assert.deepEqual(backup.readBackup(JSON.stringify(normalized)), normalized)
  }
  const legacy = backup.readBackup(sample('v01'))
  assert.equal(legacy.data.foods[0].unit, 'g')
  assert.deepEqual(legacy.data.meals[0].entries[0], { id: 'e1', foodId: 'f1', quantity: 37.5, unit: 'g' })
  assert.deepEqual(legacy.data.templates[0].entries[0], { id: 'e1', foodId: 'f1', quantity: 50, unit: 'g' })
  const { data } = backup.readBackup(sample('v13'))
  assert.deepEqual(goalStateForDate(data, '2026-12-12').goal, { preset: 'rest', targets: { calories: 1850, protein: 120 } })
  assert.equal('diaryCorrections' in data || 'dayTypeHistory' in data || 'caloriesByDate' in data, false)
  assert.deepEqual(backup.readBackup(JSON.stringify(backup.createBackup(data))).data, data)
})

test('RES-003 rechaza referencias rotas, formatos ambiguos, fechas y cantidades inválidas', () => {
  const file = backup.readBackup(sample('v18'))
  const { meals, templates, foods } = file.data
  const line = meals[0].entries[0]
  const invalid = [
    { foods: [foods[1]] }, { meals: [meals[0], meals[0]] },
    { meals: [{ ...meals[0], entries: [line, line] }] },
    { meals: [{ ...meals[0], entries: [{ ...line, quantity: 0 }] }] },
    { meals: [{ ...meals[0], entries: [{ ...line, unit: 'ml' }] }] },
    { meals: [{ ...meals[0], date: '2026-02-29' }] },
    { templates: [{ ...templates[0], time: '24:00' }] },
    { templates: [{ ...templates[0], entries: [] }] },
    { supplements: undefined }, { supplementScheduleByDate: { '2026-12-01': ['s1', 's1'] } },
    { trackedNutrients: ['sugar', 'sugar'] }, { nutrientLimits: { sugar: { min: 10, max: 5 } } },
    { extra: 'desconocido' },
  ]
  for (const patch of invalid) {
    const text = JSON.stringify({ ...file, data: { ...file.data, ...patch } })
    assert.throws(() => backup.readBackup(text), /inválidos/, JSON.stringify(patch))
  }
  const legacy = JSON.parse(sample('v13'))
  legacy.data.nutritionOverridesByDate = { '2026-12-12': { calories: 1400 } }
  assert.throws(() => backup.readBackup(JSON.stringify(legacy)), /inválidos/)
  assert.throws(() => backup.readBackup('{'), /JSON/)
})

test('RES-004 el resumen de restauración cuenta fechas distintas en la programación y los ajustes', () => {
  assert.deepEqual(backup.backupPlanningSummary(emptyData()), { adjustedDates: 0, planDates: 0 })
  const { data } = backup.readBackup(sample('v18'))
  assert.deepEqual(backup.backupPlanningSummary(data), { adjustedDates: 1, planDates: 2 })
  assert.deepEqual(backup.backupPlanningSummary({
    ...data,
    dailyGoals: { '2026-11-01': { preset: 'training', targets: { calories: 2000 } } },
    goalRules: {
      '2026-11-01': { mode: 'daily', targets: { calories: 2000 } },
      '2026-12-01': { mode: 'daily', targets: { calories: 2000 } },
    },
    dayOverrides: { '2026-11-02': 'rest' },
    nutritionByDate: { '2026-11-03': { calories: 1700 } },
    supplementScheduleByDate: { '2026-11-04': [] },
  }), { adjustedDates: 5, planDates: 3 })
})

test('COM-007 el respaldo v19 conserva la opción y las comidas pendientes', () => {
  const file = backup.readBackup(sample('v19'))
  assert.equal(file.data.diaryPreferences?.confirmMeals, true)
  assert.equal(file.data.meals[0].pending, true)
  assert.deepEqual(backup.createBackup(file.data, new Date(file.exportedAt)), { ...JSON.parse(sample('v19')), version: 20 })
  assert.throws(() => backup.readBackup(JSON.stringify({ ...file, version: 18 })))
  assert.throws(() => backup.readBackup(sample('v19').replace('"pending": true', '"pending": "sí"')))
  assert.equal(backup.readBackup(sample('v18')).data.meals[0].pending, undefined)
})
