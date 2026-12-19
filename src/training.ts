import { z } from 'zod'
import { isCivilDate } from './model.ts'
import { mondayOffset, shiftCivilDate } from './calendar.ts'

const date = z.string().refine(isCivilDate).meta({ format: 'date' })
const text = z.string().trim().min(1).max(100)
const reps = z.int().min(1).max(9999)
const seconds = z.int().min(0).max(86400)
const exercise = z.strictObject({ id: text, name: text, group: text, equipment: text })
const target = z.strictObject({ id: text, count: z.int().min(1).max(100), reps, rest: seconds })
const routine = z.strictObject({ group: text, items: z.array(target) })
const series = z.strictObject({
  kg: z.number().min(0).max(10000), reps, rest: seconds.nullable(),
  ended: z.int().nonnegative().optional(),
})
const workout = z.strictObject({
  plan: routine.nullable(), done: z.boolean(),
  exercises: z.array(z.strictObject({ id: text, sets: z.array(series) })),
})
export const trainingSchema = z.strictObject({
  catalog: z.array(exercise),
  plans: z.record(date, z.array(routine.nullable()).length(7)),
  sessions: z.record(date, workout),
  autoRest: z.boolean(),
}).refine(data => {
  const ids = new Set(data.catalog.map(item => item.id))
  const valid = (list: { id: string }[]) => list.every(item => ids.has(item.id))
    && new Set(list.map(item => item.id)).size === list.length
  return ids.size === data.catalog.length
    && Object.values(data.plans).every(week => week.every(day => !day || valid(day.items)))
    && Object.values(data.sessions).every(day => valid(day.exercises) && (!day.plan || valid(day.plan.items))
      && (!day.done || day.exercises.some(item => item.sets.length)))
})

export type TrainingData = z.infer<typeof trainingSchema>
export type Routine = z.infer<typeof routine>
export type Workout = z.infer<typeof workout>
export type Series = z.infer<typeof series>
export type Exercise = z.infer<typeof exercise>
export const emptyTraining: TrainingData = { catalog: [], plans: {}, sessions: {}, autoRest: true }

export function weekOn(data: TrainingData, date: string): (Routine | null)[] {
  const start = Object.keys(data.plans).filter(key => key <= date).sort().at(-1)
  return start ? data.plans[start] : Array(7).fill(null)
}

export function sessionOn(data: TrainingData, date: string): Workout {
  const plan = weekOn(data, date)[mondayOffset(date)]
  return data.sessions[date] ?? { plan, done: false, exercises: plan?.items.map(({ id }) => ({ id, sets: [] })) ?? [] }
}

export function trainingStreak(data: TrainingData, today: string) {
  const dates = Object.keys(data.sessions).filter(key => key <= today && data.sessions[key].done).sort()
  if (!dates.length) return 0
  const starts = Object.keys(data.plans).sort()
  let index = 0
  let count = 0
  for (let day = dates[0]; day <= today;) {
    while (index < starts.length && starts[index] <= day) index++
    const session = data.sessions[day]
    if (session?.done) count++
    else if (day < today && (session ? session.plan : data.plans[starts[index - 1]]?.[mondayOffset(day)])) count = 0
    if (day === today) break
    day = shiftCivilDate(day, 1)
  }
  return count
}

export function previousSets(data: TrainingData, id: string, date: string) {
  for (const key of Object.keys(data.sessions).filter(key => key < date).sort().reverse()) {
    const day = data.sessions[key]
    const sets = day.done && day.exercises.find(item => item.id === id)?.sets
    if (sets && sets.length) return { date: key, sets }
  }
}

export function elapsed(end: number, now: number) {
  return Math.min(86400, Math.max(0, Math.floor((now - end) / 1000)))
}
