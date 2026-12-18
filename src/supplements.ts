import { createId, goalStateForDate, scheduleValue, searchableName, type AppData, type GoalPlan, type Supplement, type SupplementIntake, type SupplementLogData } from './model.ts'

export function addSupplementToCatalog(data: AppData, name: string): AppData {
  const key = searchableName(name)
  const log = data.supplements ?? { catalog: [], intakes: [] }
  if (!key || log.catalog.some((item) => searchableName(item.name) === key)) return data
  return { ...data, supplements: { ...log, catalog: [...log.catalog, { id: createId(), name: name.trim() }] } }
}

export function scheduledSupplements(log: SupplementLogData | undefined, plan: GoalPlan | undefined, date: string, override?: readonly string[]) {
  const selected = override && new Set(override)
  return log?.catalog.filter(({ id }) => selected ? selected.has(id) : scheduleValue(plan?.supplements[id], date)) ?? []
}

export function withSupplementScheduleForDate(data: AppData, date: string, ids: readonly string[] | null): AppData {
  const overrides = { ...data.supplementScheduleByDate }
  if (ids === null) delete overrides[date]
  else {
    const selected = new Set(ids)
    const ordered = data.supplements?.catalog.filter(({ id }) => selected.has(id)).map(({ id }) => id) ?? []
    if (ordered.length !== selected.size) throw new Error('Un suplemento ya no está en el catálogo.')

    const habitual = scheduledSupplements(data.supplements, goalStateForDate(data, date).plan, date)
    if (habitual.length === ordered.length && habitual.every(({ id }) => selected.has(id))) delete overrides[date]
    else overrides[date] = ordered
  }
  if (Object.keys(overrides).length) return { ...data, supplementScheduleByDate: overrides }
  const { supplementScheduleByDate: _overrides, ...rest } = data
  return rest
}

export function supplementScheduleProgress(log: SupplementLogData, plan: GoalPlan | undefined, date: string, override?: readonly string[]) {
  const scheduled = scheduledSupplements(log, plan, date, override)
  const recorded = new Set(log.intakes.filter((item) => item.date === date).map(({ supplementId }) => supplementId))
  return { total: scheduled.length, pending: scheduled.filter(({ id }) => !recorded.has(id)) }
}

export function recentSupplements(log: SupplementLogData, today: string): Supplement[] {
  const available = new Map(log.catalog.map((item) => [item.id, item]))
  const recent: Supplement[] = []
  const priorIntakes = log.intakes.filter(({ date }) => date <= today).reverse().sort((a, b) => b.date.localeCompare(a.date))

  for (const { supplementId } of priorIntakes) {
    const item = available.get(supplementId)
    if (!item) continue
    recent.push(item)
    if (recent.length === 3) break
    available.delete(supplementId)
  }
  return recent
}

export function addSupplementIntakes(data: AppData, date: string, time: string | null, supplementIds: readonly string[]): AppData {
  if (!supplementIds.length) return data
  const log = data.supplements
  const catalogIds = new Set(log?.catalog.map(({ id }) => id))
  if (!log || supplementIds.some((id) => !catalogIds.has(id))) throw new Error('El suplemento ya no está en el catálogo.')

  const registered = Array.from(new Set(supplementIds), (supplementId) => ({ id: createId(), supplementId, date, time }))
  return { ...data, supplements: { ...log, intakes: [...log.intakes, ...registered] } }
}

export function changeIntake(data: AppData, original: SupplementIntake, change: Pick<SupplementIntake, 'time'> | null): AppData {
  const log = data.supplements
  const latest = log?.intakes.find(({ id }) => id === original.id)
  if (!log || !latest || latest.date !== original.date || latest.supplementId !== original.supplementId || latest.time !== original.time) {
    throw new Error('La toma cambió. Vuelve a abrirla antes de guardar.')
  }
  const intakes = change
    ? log.intakes.map(item => item === latest ? { ...item, time: change.time } : item)
    : log.intakes.filter(item => item !== latest)
  return { ...data, supplements: { ...log, intakes } }
}
