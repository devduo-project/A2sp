import { buildIndex, type OrgIndex } from "@/lib/org/stats"
import type { OrgSnapshot, OrgUnit } from "@/lib/org/types"

const tokens = (name: string) =>
  name
    .toLocaleLowerCase("ru-RU")
    .replace(/ё/g, "е")
    .split(/\s+/)
    .filter(Boolean)

// Task executors are stored as "Имя Фамилия", org employees as "Фамилия Имя Отчество": every word of the former must occur in the latter.
export const sameEmployee = (taskName: string, orgFullName: string) => {
  const wanted = tokens(taskName)
  const available = new Set(tokens(orgFullName))
  return wanted.length > 0 && wanted.every((word) => available.has(word))
}

export type OrgTaskScope = {
  index: OrgIndex
  unitIdsOf: (executor: string) => number[]
}

// Units an executor belongs to are derived from active assignments, so a task never needs its own department field.
export function buildTaskScope(snapshot: OrgSnapshot): OrgTaskScope {
  const index = buildIndex(snapshot)
  const cache = new Map<string, number[]>()
  const unitIdsOf = (executor: string) => {
    const cached = cache.get(executor)
    if (cached) return cached
    const unitIds = new Set<number>()
    for (const employee of snapshot.employees) {
      if (!sameEmployee(executor, employee.fullName)) continue
      for (const assignment of index.activeByEmployee.get(employee.id) ?? []) {
        const position = index.positionById.get(assignment.positionId)
        if (position) unitIds.add(position.unitId)
      }
    }
    const result = [...unitIds]
    cache.set(executor, result)
    return result
  }
  return { index, unitIdsOf }
}

export function unitWithDescendants(index: OrgIndex, unitId: number) {
  const ids = new Set<number>()
  const stack = [unitId]
  while (stack.length) {
    const id = stack.pop()!
    if (ids.has(id)) continue
    ids.add(id)
    stack.push(...(index.childrenByUnit.get(id) ?? []).map((child) => child.id))
  }
  return ids
}

export type UnitOption = { unit: OrgUnit; depth: number }

export function unitOptions(index: OrgIndex): UnitOption[] {
  const result: UnitOption[] = []
  const walk = (parentId: number | null, depth: number) => {
    for (const unit of index.childrenByUnit.get(parentId) ?? []) {
      result.push({ unit, depth })
      walk(unit.id, depth + 1)
    }
  }
  walk(null, 0)
  return result
}

export const unitLabel = (unit: OrgUnit) => (unit.number ? `${unit.number}. ${unit.name}` : unit.name)
