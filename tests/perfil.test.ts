import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createBackup, readBackup } from '../src/backup.ts'
import { updateFood } from '../src/foodCatalog.ts'
import { emptyData, goalStateForDate, type AppData, type Food } from '../src/model.ts'
import { scheduledSupplements } from '../src/supplements.ts'

const date = '2026-12-14'
const food: Food = {
  id: 'fruta', unit: 'g', name: 'Plátano',
  nutrition: { calories: 100, protein: 5, carbs: 20, fat: 0, sodium: 0, sugar: 0 },
}

test('ALI-004 una edición abierta antes de otra corrección no puede sobrescribirla', () => {
  const review = { food, mealIds: [], correction: false }
  const edited = updateFood({ ...emptyData(), foods: [food] },
    { ...food, nutrition: { ...food.nutrition, calories: 150 } }, review)

  assert.throws(() => updateFood(edited, { ...food, name: 'Plátano dulce' }, review), /cambió mientras/)
  assert.equal(edited.foods[0].nutrition.calories, 150)
  assert.equal(edited.foods[0].corrections?.length, 1)
})

test('ALI-004 cambiar de identidad, familia o vigencia invalida la revisión aunque los valores coincidan', () => {
  const data = { ...emptyData(), foods: [food] }
  const changed = { ...food, name: 'Otro nombre' }
  for (const metadata of [{ id: 'otra' }, { familyId: 'otra-familia' }, { effectiveDate: date }]) {
    const review = { food: { ...food, ...metadata }, mealIds: [], correction: true }
    assert.throws(() => updateFood(data, changed, review), /cambió mientras/)
  }
})

test('ALI-004 una plantilla bloquea la unidad aunque no haya comidas vinculadas', () => {
  const data: AppData = {
    ...emptyData(), foods: [food], diaryPreferences: { lockUsedFoods: false },
    templates: [{ id: 't', name: 'Colación', time: null,
      entries: [{ id: 'e', foodId: food.id, unit: 'g', quantity: 80 }] }],
  }
  const review = { food, mealIds: [], correction: true }
  assert.throws(() => updateFood(data, { ...food, unit: 'ml' }, review), /unidad actual/)
})

test('PER-004 los límites permanecen al desactivar el seguimiento y rechazan rangos invertidos', () => {
  const data: AppData = {
    ...emptyData(), trackedNutrients: [], nutrientLimits: { sodium: { min: 0, max: 1200 } },
  }
  assert.deepEqual(readBackup(JSON.stringify(createBackup(data))).data, data)
  assert.throws(() => createBackup({ ...data, nutrientLimits: { sodium: { min: 2, max: 1 } } }))
})

test('MET-006 una frecuencia semanal sin días sigue sin generar tomas pendientes al restaurar', () => {
  const data: AppData = {
    ...emptyData(),
    supplements: { catalog: [{ id: 's', name: 'Omega' }], intakes: [] },
    goalPlans: { [date]: { changes: { supplements: { s: { mode: 'weekly', days: {} } } } } },
  }
  const restored = readBackup(JSON.stringify(createBackup(data))).data
  const { plan } = goalStateForDate(restored, date)
  assert.deepEqual(scheduledSupplements(restored.supplements, plan, date), [])
})
