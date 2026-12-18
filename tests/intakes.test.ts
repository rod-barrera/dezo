import assert from 'node:assert/strict'
import { test } from 'node:test'
import { emptyData, type AppData } from '../src/model.ts'
import { changeIntake, supplementScheduleProgress } from '../src/supplements.ts'

const date = '2026-12-18'
const original = { id: 'i', supplementId: 's', date, time: '08:00' }
const log = { catalog: [{ id: 's', name: 'Zinc' }], intakes: [original] }
const data: AppData = { ...emptyData(), supplements: log }

test('SUP-003 comparar la hora al editar o eliminar una toma impide sobrescribir otra pestaña', () => {
  const updated = changeIntake(data, original, { time: '08:30' })
  assert.throws(() => changeIntake(updated, original, { time: '11:00' }), /cambió/)
  assert.throws(() => changeIntake(updated, original, null), /cambió/)
  assert.throws(() => changeIntake(updated, { ...original, date: '2026-12-17' }, null))
  assert.equal(updated.supplements!.intakes[0].time, '08:30')
  assert.equal(original.time, '08:00')
})

test('SUP-004 quitar la hora mantiene la toma, eliminar la última deja el suplemento pendiente', () => {
  const updated = changeIntake(data, original, { time: null })
  const withoutTime = updated.supplements!.intakes[0]
  assert.equal(withoutTime.time, null)
  const pending = (state: AppData) => supplementScheduleProgress(state.supplements!, undefined, date, ['s']).pending
  assert.deepEqual(pending(updated), [])
  const deleted = changeIntake(updated, withoutTime, null)
  assert.deepEqual(pending(deleted), log.catalog)
  assert.throws(() => changeIntake(deleted, withoutTime, null))
})
