import assert from 'node:assert/strict'
import { test } from 'node:test'
import { appDataSchema, createBackup, migrateDiaryState, readBackup } from '../src/backup.ts'
import { changeDiaryDayType, commitDiaryCorrection, diaryDayType, diaryDayTypeSwitch, reviewDiaryCorrection } from '../src/diaryCorrection.ts'
import { emptyData, goalStateForDate, setNutritionForDate, withDayTypeAdjustment, withNutritionOverrides, withNutritionTarget, type AppData, type Meal } from '../src/model.ts'
import { supplementScheduleProgress, withSupplementScheduleForDate } from '../src/supplements.ts'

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
    nutritionByDate: { [date]: { calories: 1800, protein: 140 } },
    supplements: { catalog: [{ id: 'zinc', name: 'Zinc' }, { id: 'mag', name: 'Magnesio' }], intakes: [{ id: 'z1', supplementId: 'zinc', date, time: null }] },
  }
}

test('la corrección muestra los valores anteriores y nuevos y confirma el borrador completo', () => {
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

test('la pauta corregida se revisa y guarda por fecha sin modificar las tomas ni la pauta habitual', () => {
  const original = dataForCorrection()
  original.goalPlans = { '2026-12-01': { dayType: null, supplements: { zinc: { mode: 'general', value: true } } } }
  const draft = withSupplementScheduleForDate(withNutritionOverrides(original, date, { calories: 1900 }), date, ['mag'])
  assert.deepEqual(reviewDiaryCorrection(original, draft, date), [
    { label: 'Meta de calorías', before: '1800 kcal', after: '1900 kcal' },
    { label: 'Pauta de suplementos · Zinc', before: 'En la pauta', after: 'Fuera de la pauta' },
    { label: 'Pauta de suplementos · Magnesio', before: 'Fuera de la pauta', after: 'En la pauta' },
  ])
  const saved = commitDiaryCorrection(original, original, draft, date, now)
  assert.deepEqual(saved.supplementScheduleByDate, { [date]: ['mag'] })
  assert.deepEqual(saved.supplements, original.supplements)
  assert.deepEqual(saved.goalPlans, original.goalPlans)
  assert.deepEqual(supplementScheduleProgress(saved.supplements!, goalStateForDate(saved, date).plan, date, saved.supplementScheduleByDate?.[date]), {
    total: 1, pending: [{ id: 'mag', name: 'Magnesio' }],
  })
  assert.equal(supplementScheduleProgress(saved.supplements!, goalStateForDate(saved, today).plan, today).total, 1)
  const empty = withSupplementScheduleForDate(saved, date, [])
  assert.deepEqual(empty.supplementScheduleByDate, { [date]: [] })
  assert.deepEqual(readBackup(JSON.stringify(createBackup(empty, now))).data, empty)
  assert.equal(withSupplementScheduleForDate(saved, date, ['zinc']).supplementScheduleByDate, undefined)
  assert.throws(() => commitDiaryCorrection(empty, original, draft, date, now), /cambiaron/)
  for (const ids of [['otro'], ['mag', 'mag']]) {
    assert.equal(appDataSchema.safeParse({ ...saved, supplementScheduleByDate: { [date]: ids } }).success, false)
  }
})

test('los respaldos anteriores conservan las metas y las fichas, con los días pasados bloqueados', () => {
  const original = dataForCorrection()
  const oldData = { ...original, diaryPreferences: { lockPastNutrition: false, unlockedNutritionDate: date, lockUsedFoods: false } }
  const backup = { ...createBackup(original), version: 11, data: oldData }
  const migrated = readBackup(JSON.stringify(backup)).data
  assert.deepEqual(migrated.diaryPreferences, { lockUsedFoods: false })
  assert.deepEqual(migrated.nutritionByDate, original.nutritionByDate)
  assert.deepEqual(migrated.dayOverrides, original.dayOverrides)
  assert.deepEqual(appDataSchema.parse(oldData), migrated)
  assert.throws(() => setNutritionForDate(migrated, date, { calories: 2100 }, today), /Hoy y Mañana/)
})

test('los respaldos de versiones 10 a 15 recuperan las asignaciones finales y los ajustes de kcal', () => {
  const original = dataForCorrection()
  original.dailyGoals[today] = { preset: 'training', targets: { calories: 2300 }, manual: true }
  const dayTypeHistory = { [date]: [{ at: now.toISOString(), before: 'training', after: 'rest', removed: false }] }
  const diaryCorrections = { [date]: [{ at: now.toISOString(), changes: [{ label: 'Desayuno · Avena', before: '40 g', after: '50 g' }] }] }
  for (const version of [10, 11, 12, 13, 14, 15]) {
    const state = version >= 13 ? withNutritionOverrides(original, date, { calories: 1850 }) : original
    const oldData = { ...original, dayTypeHistory, ...(version >= 13 ? { caloriesByDate: { [date]: 1850 } } : {}),
      ...(version === 12 || version === 13 ? { diaryCorrections } : {}) }
    const backup = createBackup(state, now)
    const restored = readBackup(JSON.stringify({ ...backup, version, data: oldData }))

    assert.deepEqual(restored, backup)
    assert.equal(diaryDayType(restored.data, date), 'rest')
    assert.equal(diaryDayType(restored.data, today), 'training')
    assert.deepEqual(migrateDiaryState(oldData), state)
    assert.equal(migrateDiaryState(state), state)
    assert.deepEqual(createBackup(oldData, now), backup)
    assert.throws(() => readBackup(JSON.stringify({ ...backup, version, data: { ...oldData, foods: [] } })), /inválidos/)
  }
})

function scheduledDays(): AppData {
  return {
    ...emptyData(),
    goalPlans: { [date]: { changes: {
      dayType: { mode: 'weekly', days: {} },
      nutrition: { mode: 'by-day', presets: { training: { calories: 2200, protein: 160 }, rest: { calories: 1800, protein: 140 } } },
    } } },
  }
}

test('el toque de Entreno y Descanso guarda hoy y pasa por el borrador en días pasados', () => {
  const original = scheduledDays()
  assert.deepEqual(diaryDayTypeSwitch(original, today, false), { kind: 'rest', alternative: 'training' })
  const switchedToday = changeDiaryDayType(original, today, 'rest', false, now)
  assert.equal(goalStateForDate(switchedToday, today).goal?.targets.calories, 2200)
  assert.equal(switchedToday.dayOverrides?.[today], 'training')
  assert.throws(() => changeDiaryDayType(original, date, 'rest', false, now), /registros de Hoy y Mañana/)
  assert.throws(() => changeDiaryDayType(switchedToday, today, 'rest', false, now), /cambió/)

  const draft = changeDiaryDayType(original, date, 'rest', true, now)
  assert.equal(diaryDayType(original, date), 'rest')
  assert.equal(diaryDayType(draft, date), 'training')
  assert.deepEqual(reviewDiaryCorrection(original, changeDiaryDayType(draft, date, 'training', true, now), date), [])
  const committed = commitDiaryCorrection(original, original, draft, date, now)
  assert.deepEqual(reviewDiaryCorrection(original, draft, date)[0], { label: 'Tipo de día', before: 'Descanso', after: 'Entreno · Ajuste' })
  assert.equal(diaryDayType(committed, today), 'rest')
})

test('el tipo manual de un día pasado se puede corregir con meta única o sin meta', () => {
  for (const nutrition of [null, { mode: 'daily', targets: { calories: 1800 } }] as const) {
    const original: AppData = {
      ...emptyData(),
      dayOverrides: { [date]: 'rest' },
      goalPlans: { [date]: { changes: { nutrition } } },
    }
    assert.equal(diaryDayTypeSwitch(original, today, false), undefined)
    assert.equal(diaryDayTypeSwitch(original, date, false), undefined)
    const draft = changeDiaryDayType(original, date, 'rest', true, now)
    assert.deepEqual(reviewDiaryCorrection(original, draft, date), [{ label: 'Tipo de día', before: 'Descanso · Ajuste', after: 'Entreno · Ajuste' }])
    const committed = commitDiaryCorrection(original, original, draft, date, now)
    assert.equal(diaryDayType(committed, date), 'training')
    assert.deepEqual(goalStateForDate(committed, date).goal?.targets, nutrition?.targets)
  }
})

test('editar solo las kcal deja los macros vinculados a la pauta o a la meta del día', () => {
  const original = scheduledDays()
  const draft = withNutritionOverrides(original, date, { calories: 2050 })
  const changes = reviewDiaryCorrection(original, draft, date)
  assert.deepEqual(changes, [{ label: 'Meta de calorías', before: '1800 kcal', after: '2050 kcal' }])
  const withTraining = changeDiaryDayType(draft, date, 'rest', true, now)
  assert.deepEqual(goalStateForDate(draft, date).goal?.targets, { calories: 2050, protein: 140 })
  assert.deepEqual(goalStateForDate(withTraining, date).goal?.targets, { calories: 2050, protein: 160 })
  const saved = commitDiaryCorrection(original, original, withTraining, date, now)
  assert.equal(saved.nutritionOverridesByDate?.[date].calories, 2050)
  assert.equal(saved.nutritionByDate, undefined)
  assert.equal(goalStateForDate(saved, today).goal?.targets.calories, 1800)
  assert.deepEqual(readBackup(JSON.stringify(createBackup(saved))).data, saved)
  const removed = commitDiaryCorrection(saved, saved, withNutritionOverrides(saved, date, {}), date, now)
  assert.deepEqual(goalStateForDate(removed, date).goal?.targets, { calories: 2200, protein: 160 })

  const legacy = withNutritionTarget(original, date, { calories: 1700, carbs: 220 })
  assert.deepEqual(readBackup(JSON.stringify({ ...createBackup(legacy), version: 12 })).data, legacy)
  assert.deepEqual(goalStateForDate(withNutritionOverrides(legacy, date, { calories: 2050 }), date).goal?.targets, { calories: 2050, carbs: 220 })
  assert.deepEqual(goalStateForDate(withNutritionOverrides(emptyData(), date, { calories: 1950 }), date).goal?.targets, { calories: 1950 })
})

test('los macros se ajustan por separado y cada campo puede volver a la programación de su fecha', () => {
  const original = scheduledDays()
  const draft = withNutritionOverrides(original, date, { protein: 172, fat: 0 })
  assert.deepEqual(reviewDiaryCorrection(original, draft, date), [
    { label: 'Meta de proteínas', before: '140 g', after: '172 g' },
    { label: 'Meta de grasas', before: null, after: '0 g' },
  ])
  const saved = commitDiaryCorrection(original, original, draft, date, now)
  assert.deepEqual(goalStateForDate(saved, date).goal?.targets, { calories: 1800, protein: 172, fat: 0 })
  assert.deepEqual(goalStateForDate(changeDiaryDayType(saved, date, 'rest', true, now), date).goal?.targets, { calories: 2200, protein: 172, fat: 0 })
  assert.equal(saved.nutritionOverridesByDate?.[today], undefined)
  assert.deepEqual(goalStateForDate(withNutritionOverrides(saved, date, { fat: 0 }), date).goal?.targets, { calories: 1800, protein: 140, fat: 0 })

  const exact = withNutritionTarget(original, date, { calories: 1900, protein: 155, carbs: 80 })
  const followingPauta = withNutritionOverrides(exact, date, { protein: null, carbs: null })
  assert.deepEqual(goalStateForDate(followingPauta, date).goal?.targets, { calories: 1900, protein: 140 })
  assert.deepEqual(readBackup(JSON.stringify(createBackup(followingPauta))).data, followingPauta)
  assert.deepEqual(goalStateForDate(withNutritionOverrides(emptyData(), date, { protein: 150 }), date).goal?.targets, { protein: 150 })
})
