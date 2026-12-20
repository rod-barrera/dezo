import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createBackup, readBackup } from '../src/backup.ts'
import { elapsed, previousSets, sessionOn, trainingSchema, trainingStreak, weekOn, type TrainingData } from '../src/training.ts'

const file = readFileSync(new URL('./fixtures/backups/v20.json',import.meta.url),'utf8')
const data: TrainingData = JSON.parse(file).data.training
const monday = '2026-12-14'
const wednesday = '2026-12-16'
const friday = '2026-12-18'

test('ENT-001 una programación nueva conserva las sesiones iniciadas y la semana anterior', () => {
  const updated = { ...data, plans: { ...data.plans, [wednesday]: Array(7).fill(null) } }
  assert.equal(weekOn(updated,monday)[0]?.group,'Pecho')
  assert.equal(weekOn(updated,wednesday)[2],null)
  assert.equal(sessionOn(updated,wednesday).plan?.group,'Pecho')
  assert.equal(sessionOn(updated,friday).plan,null)
  assert.deepEqual(sessionOn(data,friday).exercises,[{id:'bench',sets:[]}])
})

test('ENT-002 solo se compara la misma variante en sesiones anteriores cerradas', () => {
  assert.equal(previousSets(data,'bench',wednesday)?.date,monday)
  assert.equal(previousSets(data,'bench',friday)?.sets[1].rest,90)
  assert.equal(previousSets(data,'other',friday),undefined)
  const edited = structuredClone(data)
  edited.sessions[wednesday].done = false
  assert.equal(previousSets(edited,'bench',friday)?.date,monday)
  assert.equal(elapsed(1_000,91_400),90)
  assert.equal(elapsed(1_000,0),0)
})

test('ENT-003 la racha respeta descansos, ignora el futuro y vence al cerrar el día omitido', () => {
  assert.equal(trainingStreak(data,'2026-12-13'),0)
  assert.equal(trainingStreak(data,'2026-12-15'),1)
  assert.equal(trainingStreak(data,friday),2)
  assert.equal(trainingStreak(data,'2026-12-19'),0)
  const edited = structuredClone(data)
  edited.sessions[wednesday].done = false
  assert.equal(trainingStreak(edited,wednesday),1)
  assert.equal(trainingStreak(edited,friday),0)
})

test('ENT-004 respaldo conjunto y validación de sesiones', () => {
  const restored = readBackup(file)
  assert.deepEqual(createBackup(restored.data,new Date(restored.exportedAt)),{...JSON.parse(file), version: 22})
  assert.throws(() => readBackup(file.replace('"version": 20','"version": 19')))
  assert.equal(trainingSchema.safeParse({...data,catalog:[]}).success,false)
  assert.equal(trainingSchema.safeParse({...data,catalog:[...data.catalog,...data.catalog]}).success,false)
  const bad = structuredClone(data)
  bad.sessions[monday].exercises[0].sets = []
  assert.equal(trainingSchema.safeParse(bad).success,false)
})
