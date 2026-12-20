import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { createBackup, readBackup } from '../src/backup.ts'
import { calculateGoal, makeDraft, recalculateWeight, type MacroDraft } from '../src/macroGoals.ts'
import { emptyData, goalStateForDate, setGoalPlan, type AppData } from '../src/model.ts'
import { mealHours, supplementHours } from '../src/preferences.ts'

const example: MacroDraft = {
  calories: '2000', modes: { protein:'kg',fat:'kg',carbs:'remaining' },
  values: { protein:'1,6',fat:'0.8',carbs:'' },
}
const targets = calculateGoal(example,75).result!
const today = '2026-12-20'

test('MET-007 macros por peso y restante conservan fórmula y gramos por separado', () => {
  assert.deepEqual(targets, { calories:2000, protein:120, fat:60, carbs:245,
    formula:{ weight:75, protein:1.6, fat:0.8, carbs:'remaining' } })
  assert.deepEqual(calculateGoal(makeDraft(targets),60).result, targets)
  for (const key of ['protein','fat','carbs'] as const) {
    const draft = makeDraft({calories:2000,protein:120,fat:60,carbs:245})
    draft.modes[key] = 'remaining'
    assert.equal(calculateGoal(draft,null).result?.[key],targets[key])
  }
  assert.deepEqual(calculateGoal(makeDraft({ calories:2000 }),null).result,{calories:2000})
})

test('MET-007 sin peso, doble restante, exceso y campos desconocidos', () => {
  assert.match(calculateGoal(example,null).error!,/peso/)
  assert.ok(calculateGoal({...example,modes:{...example.modes,fat:'remaining'}},75).error)
  assert.ok(calculateGoal({...example,calories:'400'},75).error)
  assert.equal(calculateGoal({...example,calories:'1020'},75).result?.carbs,0)
  assert.ok(calculateGoal({...example,values:{...example.values,fat:''}},75).error)
  assert.ok(calculateGoal(makeDraft({ calories:100, fat:30 }),null).warning)
})

test('MET-008 actualizar peso conserva el pasado, las vigencias y las metas independientes', () => {
  const yesterday = '2026-12-19'
  const tomorrow = '2026-12-21'
  const original: AppData = { ...emptyData(), nutritionByDate: { [yesterday]:targets, [today]:targets } }
  const rule = { mode:'by-day' as const, presets:{training:targets,rest:{calories:1600}} }
  const first = setGoalPlan(original,yesterday,{ changes:{nutrition:rule} },yesterday)
  const data = setGoalPlan(first,tomorrow,{ changes:{ nutrition:{mode:'daily',targets} } },today)
  const updated = recalculateWeight(data,80,today)
  assert.equal(goalStateForDate(updated,yesterday).presets?.training?.protein,120)
  assert.equal(goalStateForDate(updated,today).presets?.training?.protein,128)
  assert.deepEqual(goalStateForDate(updated,today).presets?.rest,{calories:1600})
  assert.equal(goalStateForDate(updated,tomorrow).goal?.targets.carbs,228)
  assert.equal(updated.nutritionByDate?.[today].fat,64)
  assert.equal(updated.nutritionByDate?.[yesterday].fat,60)
  assert.equal(data.nutritionByDate?.[today].fat,60)
  assert.throws(() => recalculateWeight(data,200,today))
  assert.deepEqual(readBackup(JSON.stringify(createBackup(updated))).data,updated)
})

test('RES-002 v22 valida los modos de cálculo y rechaza fórmulas inconsistentes', () => {
  const raw = readFileSync(new URL('./fixtures/backups/v22.json',import.meta.url),'utf8')
  assert.deepEqual(readBackup(raw),JSON.parse(raw))
  assert.throws(() => readBackup(raw.replace('"weight": 75','"weight": 76')))
  assert.throws(() => readBackup(raw.replace('"version": 22','"version": 21')))
})

test('PER-007 horas independientes, inferencia de uso anterior y preferencia explícita', () => {
  const data = emptyData()
  assert.equal(mealHours(data),false)
  assert.equal(supplementHours(data),false)
  const prior = { ...data, templates:[{id:'t',name:'A',time:'00:00',entries:[]}],diaryPreferences:{supplementTime:true} }
  assert.ok(mealHours(prior) && supplementHours(prior))
  const hidden = { ...prior,diaryPreferences:{supplementTime:true,showMealTime:false,showSupplementTime:false} }
  assert.ok(!mealHours(hidden) && !supplementHours(hidden))
  assert.equal(hidden.templates[0].time,'00:00')
})
