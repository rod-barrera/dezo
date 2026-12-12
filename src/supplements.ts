import { createId, scheduleValue, searchableName, type AppData, type GoalPlan, type Supplement, type SupplementLogData } from './model.ts'

export function addSupplementToCatalog(data: AppData, name: string): AppData {
  const key = searchableName(name)
  const log = data.supplements ?? { catalog: [], intakes: [] }
  if (!key || log.catalog.some((item) => searchableName(item.name) === key)) return data
  return { ...data, supplements: { ...log, catalog: [...log.catalog, { id: createId(), name: name.trim() }] } }
}

export function supplementScheduleProgress(log: SupplementLogData, plan: GoalPlan | undefined, date: string) {
  const scheduled = plan ? log.catalog.filter(({ id }) => scheduleValue(plan.supplements[id], date)) : []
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

export function addSupplementIntakes(data: AppData, date: string, time: string | null, names: readonly string[]): AppData {
  const catalog = [...(data.supplements?.catalog ?? [])]
  const byName = new Map(catalog.map((item) => [searchableName(item.name), item]))
  const savedNames = new Set<string>()
  const intakes = [...(data.supplements?.intakes ?? [])]

  for (const rawName of names) {
    const name = rawName.trim()
    const normalized = searchableName(name)
    if (!normalized || savedNames.has(normalized)) continue
    savedNames.add(normalized)

    let item = byName.get(normalized)
    if (!item) {
      item = { id: createId(), name }
      catalog.push(item)
    }
    intakes.push({ id: createId(), supplementId: item.id, date, time })
  }

  return savedNames.size ? { ...data, supplements: { catalog, intakes } } : data
}
