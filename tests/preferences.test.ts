import { test } from 'node:test'
import assert from 'node:assert/strict'
import { emptyData, setGoalPlan, type AppData } from '../src/model.ts'
import { classificationEnabled, copyDestination, diaryAccess, nutritionEnabled, planningEnabled, requireDiaryAccess, retainPlanning, supplementsEnabled, visibleGoals } from '../src/preferences.ts'
import { createBackup, readBackup } from '../src/backup.ts'
import { addSupplementToCatalog } from '../src/supplements.ts'

const today = '2026-12-31'
const tomorrow = '2027-01-01'
const later = '2027-04-12'
const past = '2026-12-30'

test('DIA-002 los permisos de fechas separan el guardado directo del borrador', () => {
  const data = emptyData()
  assert.equal(diaryAccess(data,today,today),true)
  for (const date of [past,tomorrow,later,'2027-02-30']) assert.throws(() => requireDiaryAccess(data,date,today))
  const allowed = { ...data, diaryPreferences: { correctPast:true, planFuture:true } }
  assert.equal(diaryAccess(allowed,past,today),false)
  assert.equal(diaryAccess(allowed,tomorrow,today),true)
  assert.equal(diaryAccess(allowed,later,today),true)
  assert.equal(copyDestination(data,today,today),today)
  assert.equal(copyDestination(allowed,today,today),tomorrow)
  for (const date of [past,tomorrow,later]) assert.equal(copyDestination(allowed,date,today),today)
})

test('PER-006 las opciones conservan metas, programación y catálogo al desactivarlas', () => {
  const data = emptyData()
  assert.equal(nutritionEnabled(data), false)
  assert.equal(supplementsEnabled(data), false)
  const prior = setGoalPlan(addSupplementToCatalog(data,'Zinc'),today,{ changes: {
    nutrition: { mode:'by-day', presets:{ training:{ calories:2100 }, rest:{ calories:1750 } } },
    dayType:{mode:'general',value:'training'},
  } },today)
  assert.equal(classificationEnabled(prior,today),true)
  assert.equal(supplementsEnabled(prior),true)
  const disabled = { ...prior, diaryPreferences: { useNutrition:false, useDayType:true, trackSupplements:false } }
  assert.equal(visibleGoals(disabled,today).goal,undefined)
  assert.equal(classificationEnabled(disabled,today),false)
  assert.equal(supplementsEnabled(disabled),false)
  const restored = readBackup(JSON.stringify(createBackup(disabled))).data
  assert.deepEqual(restored,disabled)
  assert.equal(visibleGoals({ ...restored, diaryPreferences:{useNutrition:true,useDayType:false} },today).goal,undefined)
  assert.equal(visibleGoals({ ...restored, diaryPreferences:{useNutrition:true,useDayType:true} },today).goal?.targets.calories,2100)
})

test('RES-002 la preferencia explícita prevalece sobre la planificación anterior', () => {
  const existing: AppData = { ...emptyData(), meals:[{id:'1',date:tomorrow,name:'Cena',time:null,entries:[]}] }
  assert.equal(retainPlanning(existing,today).diaryPreferences?.planFuture,true)
  assert.equal(planningEnabled({...existing,diaryPreferences:{planFuture:false}},today),false)
  const file = createBackup({ ...emptyData(),diaryPreferences:{correctPast:true} })
  assert.throws(() => readBackup(JSON.stringify({...file,version:20})))
  assert.throws(() => readBackup(JSON.stringify(file).replace('"correctPast":true','"correctPast":1')))
})
