import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { countLoggingStreak, getCivilWeek } from '../src/calendar.ts'
import { type NutrientKey, calculateNutrition, emptyData, goalStateForDate, selectableFoods, type AppData, type Food, type MealEntry, type NutrientKey } from '../src/model.ts'
import { supplementScheduleProgress } from '../src/supplements.ts'

type Vector<T, E = unknown> = { id: string, input: T, expected: E }
type Summary = Record<'totals' | 'missing', Partial<Record<NutrientKey, number>>>
type Dates = { data: Partial<AppData>, dates: string[] }
const cases: {
  version: number
  nutrition: Vector<{ foods: Food[], entries: MealEntry[] }, Summary>[]
  goals: Vector<Dates>[]
  calendar: Vector<{ today: string, logged: string[] }>[]
  versions: Vector<{ foods: Food[], dates: string[] }>[]
  supplements: Vector<Dates>[]
} = JSON.parse(readFileSync(new URL('./fixtures/contratos.json', import.meta.url), 'utf8'))

test('el contrato portable tiene una versión conocida, grupos cubiertos e identificadores únicos', () => {
  assert.equal(cases.version, 1)
  assert.deepEqual(Object.keys(cases).sort(), ['calendar', 'goals', 'nutrition', 'supplements', 'version', 'versions'])
  const { version: _, ...groups } = cases
  const ids = Object.values(groups).flatMap(group => {
    assert.ok(group.length)
    return group.map(({ id }) => id)
  })
  assert.equal(new Set(ids).size, ids.length)
})

for (const { id, input, expected } of cases.nutrition) {
  test(`${id} aportes y datos faltantes`, () => {
    const summary = calculateNutrition(input.entries, input.foods)
    for (const key of ['totals', 'missing'] as const) {
      for (const name of Object.keys(expected[key]) as NutrientKey[]) {
        assert.equal(summary[key][name], expected[key][name], `${key}.${name}`)
      }
    }
    const index = new Map(input.foods.map(food => [food.id, food]))
    assert.deepEqual(calculateNutrition([...input.entries].reverse(), index), summary)
  })
}

for (const { id, input, expected } of cases.goals) {
  test(`${id} metas efectivas en cada fecha`, () => {
    const data = { ...emptyData(), ...input.data }
    assert.deepEqual(input.dates.map(date => goalStateForDate(data, date).goal ?? null), expected)
  })
}

for (const { id, input: { today, logged }, expected } of cases.calendar) {
  test(`${id} racha y semana civil`, () => {
    assert.deepEqual({ streak: countLoggingStreak(today, new Set(logged)), week: getCivilWeek(today) }, expected)
  })
}

for (const { id, input, expected } of cases.versions) {
  test(`${id} selección de fichas por fecha`, () => {
    assert.deepEqual(input.dates.map(date => selectableFoods(input.foods, date).map(food => food.id)), expected)
  })
}

for (const { id, input, expected } of cases.supplements) {
  test(`${id} cumplimiento de la pauta`, () => {
    const data = { ...emptyData(), ...input.data }
    const results = input.dates.map(date => {
      const { plan } = goalStateForDate(data, date)
      const { total, pending } = supplementScheduleProgress(data.supplements!, plan, date, data.supplementScheduleByDate?.[date])
      return { total, pending: pending.map(item => item.id) }
    })
    assert.deepEqual(results, expected)
  })
}
