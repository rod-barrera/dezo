import assert from 'node:assert/strict'
import { test } from 'node:test'
import { daySummary, addDiaryMeals, consumedMeal, setMealPending, adjustPortion, freshEntries, mealsForDate, quantityOf, reviseMeal } from '../src/meals.ts'
import { reviewDiaryCorrection } from "../src/diaryCorrection.ts"
import { emptyData, type Meal } from '../src/model.ts'
import { goalProgress } from '../src/goalProgress.ts'

const cena: Meal = {
  id: 'a', name: 'Cena', date: '2026-12-18', time: '20:00',
  entries: [
    { id: '1', foodId: 'yogur', quantity: 100, unit: 'g' },
    { id: '2', foodId: 'leche', quantity: 125.5, unit: 'ml' },
  ],
}

test('DIA-003 la tarjeta cambia de previsión a consumo sin alterar los registros', () => {
  const pending = setMealPending({ ...cena, id: 'b', entries: [cena.entries[0]] }, true)
  const meals = [cena, pending]
  assert.deepEqual(daySummary(meals, cena.date, '2026-12-17'),
    { entries: [...cena.entries, ...pending.entries], pending: [], future: true })
  assert.deepEqual(daySummary(meals, cena.date, cena.date),
    { entries: cena.entries, pending: pending.entries, future: false })
  assert.deepEqual(daySummary(meals, cena.date, '2026-12-19'),
    { entries: cena.entries, pending: [], future: false })
  assert.equal(consumedMeal(pending), false)
})

test('COM-001 el orden visible no altera el registro ni las porciones', () => {
  const mañana = { ...cena, id: 'b', date: '2026-12-19' }
  const antes = { ...cena, id: 'c', time: '07:00' }
  const meals = [cena, mañana, antes]
  assert.deepEqual(mealsForDate(meals, cena.date), [antes, cena])
  assert.deepEqual(meals, [cena, mañana, antes])
  const result = adjustPortion(meals, cena, cena.entries[0], quantityOf('50,5'))
  assert.equal(result[0].entries[0].quantity, 50.5)
  assert.deepEqual(result[0].entries.map(e => e.id), ['1', '2'])
  assert.equal(result[1], mañana)
  assert.equal(cena.entries[0].quantity, 100)
})

test('COM-004 un editor desactualizado no puede reemplazar ni quitar una cantidad ya corregida', () => {
  const saved = adjustPortion([cena], cena, cena.entries[1], 100)
  for (const next of [null, 999]) {
    assert.throws(() => adjustPortion(saved, cena, cena.entries[1], next))
  }
  const merged = adjustPortion(saved, cena, cena.entries[0], null)
  assert.deepEqual(merged[0].entries, [{ ...cena.entries[1], quantity: 100 }])
  assert.throws(() => adjustPortion([], cena, cena.entries[0], 25))
  assert.throws(() => adjustPortion([{ ...cena, date: '2026-12-17' }], cena, cena.entries[0], null))
  for (const value of ['0', '-1', '', 'abc']) assert.equal(quantityOf(value), null)
})

test('COM-002 y COM-006 la edición y el borrado completos detectan cambios externos', () => {
  const changed = { ...cena, name: 'Desayuno' }
  const original = structuredClone(cena)
  assert.deepEqual(reviseMeal([cena], original, changed), [changed])
  assert.deepEqual(reviseMeal([cena], original, null), [])
  assert.throws(() => reviseMeal([], original, changed))
  for (const latest of [changed, { ...cena, entries: [...cena.entries].reverse() }, { ...cena, time: null }]) {
    assert.throws(() => reviseMeal([latest], original, null))
    assert.throws(() => reviseMeal([latest], original, cena))
  }
})

test('COM-005 una copia conserva las fichas y genera identificadores independientes', () => {
  const copied = freshEntries(cena.entries)
  assert.equal(new Set(copied.map(e => e.id)).size, 2)
  copied.forEach((entry, i) => {
    assert.notEqual(entry.id, cena.entries[i].id)
    assert.deepEqual({ ...entry, id: cena.entries[i].id }, cena.entries[i])
  })
})

test('DIA-003 las barras omiten metas no positivas y respetan exactamente los límites del exceso', () => {
  assert.equal(goalProgress(45), null)
  assert.equal(goalProgress(45, 0), null)
  assert.equal(goalProgress(80, 100)?.greenPercent, 80)
  assert.equal(goalProgress(0, 100)?.value, 0)
  assert.equal(goalProgress(99.99, 100)?.value, 99.99)
  assert.equal(goalProgress(100, 100)?.excess, null)
  assert.equal(goalProgress(100.01, 100)?.excess, 'amber')
  assert.equal(goalProgress(110, 100)?.excess, 'amber')
  assert.equal(goalProgress(110.01, 100)?.excess, 'red')
  assert.equal(goalProgress(210, 100)?.greenPercent, 0)
  assert.equal(goalProgress(210, 100)?.value, 100)
})

test('COM-007 confirmar una comida cambia el consumo sin duplicar sus porciones', () => {
  const direct = addDiaryMeals(emptyData(), [cena])
  assert.equal(consumedMeal(direct.meals[0]), true)
  const plan = addDiaryMeals({ ...emptyData(), diaryPreferences: { confirmMeals: true } }, [cena])
  const pending = plan.meals[0]
  assert.equal(consumedMeal(pending), false)
  const confirmed = setMealPending(pending, false)
  assert.deepEqual(confirmed, cena)
  assert.equal(consumedMeal(confirmed), true)
  assert.deepEqual(setMealPending(confirmed, true), pending)
  assert.throws(() => reviseMeal([confirmed], pending, null))
  assert.throws(() => adjustPortion([confirmed], pending, pending.entries[0], 10))
  assert.deepEqual(reviewDiaryCorrection(plan, { ...plan, meals: [confirmed] }, cena.date),
    [{ label: 'Cena · Consumo', before: 'Pendiente', after: 'Consumida' }])
})
