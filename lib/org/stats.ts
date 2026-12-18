import type { OrgAssignment, OrgPosition, OrgSnapshot, OrgSubstitution, OrgUnit, SubstitutionStatus } from "./types"

export function isAssignmentActive(assignment: OrgAssignment) {
  return assignment.endedAt === null
}

export function substitutionStatus(substitution: OrgSubstitution, today: string): SubstitutionStatus {
  if (substitution.manualStatus === "cancelled") return "cancelled"
  if (substitution.manualStatus === "completed") return "completed"
  if (today < substitution.startDate) return "planned"
  if (today > substitution.endDate) return "completed"
  return "active"
}

export function isSubstitutionLive(status: SubstitutionStatus) {
  return status === "active" || status === "planned"
}

// A position without a stated headcount counts as one slot, so it is vacant when nobody is assigned.
export function positionVacancies(position: OrgPosition, activeCount: number) {
  if (position.headcount !== null) return Math.max(0, position.headcount - activeCount)
  return activeCount === 0 ? 1 : 0
}

export type OrgIndex = ReturnType<typeof buildIndex>

export function buildIndex(snapshot: OrgSnapshot) {
  const units = snapshot.units.filter((unit) => unit.status === "active")
  const unitById = new Map(units.map((unit) => [unit.id, unit]))
  const childrenByUnit = new Map<number | null, OrgUnit[]>()
  for (const unit of units) {
    const parent = unit.parentId !== null && unitById.has(unit.parentId) ? unit.parentId : null
    const list = childrenByUnit.get(parent) ?? []
    list.push(unit)
    childrenByUnit.set(parent, list)
  }
  for (const list of childrenByUnit.values()) list.sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id)

  const positions = snapshot.positions.filter((position) => position.status === "active" && unitById.has(position.unitId))
  const positionById = new Map(positions.map((position) => [position.id, position]))
  const positionsByUnit = new Map<number, OrgPosition[]>()
  for (const position of positions) {
    const list = positionsByUnit.get(position.unitId) ?? []
    list.push(position)
    positionsByUnit.set(position.unitId, list)
  }
  for (const list of positionsByUnit.values()) list.sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id)

  const employeeById = new Map(snapshot.employees.map((employee) => [employee.id, employee]))
  const activeByPosition = new Map<number, OrgAssignment[]>()
  const activeByEmployee = new Map<number, OrgAssignment[]>()
  const employeeIdsByPosition = new Map<number, Set<number>>()
  for (const assignment of snapshot.assignments) {
    if (!positionById.has(assignment.positionId)) continue
    const ever = employeeIdsByPosition.get(assignment.positionId) ?? new Set<number>()
    ever.add(assignment.employeeId)
    employeeIdsByPosition.set(assignment.positionId, ever)
    if (!isAssignmentActive(assignment)) continue
    activeByPosition.set(assignment.positionId, [...(activeByPosition.get(assignment.positionId) ?? []), assignment])
    activeByEmployee.set(assignment.employeeId, [...(activeByEmployee.get(assignment.employeeId) ?? []), assignment])
  }
  return { units, unitById, childrenByUnit, positions, positionById, positionsByUnit, employeeById, activeByPosition, activeByEmployee, employeeIdsByPosition }
}

// The single position of a leadership node: the one named after the node, otherwise the first one.
export function leadershipPosition(index: OrgIndex, unit: Pick<OrgUnit, "id" | "name">) {
  const positions = index.positionsByUnit.get(unit.id) ?? []
  return positions.find((position) => position.name.trim().toLowerCase() === unit.name.trim().toLowerCase()) ?? positions[0]
}

export function descendantIds(index: OrgIndex, unitId: number): number[] {
  const result: number[] = []
  const stack = [...(index.childrenByUnit.get(unitId) ?? [])]
  while (stack.length) {
    const unit = stack.pop()!
    result.push(unit.id)
    stack.push(...(index.childrenByUnit.get(unit.id) ?? []))
  }
  return result
}

export type UnitStats = {
  directPositions: number
  directAssignments: number
  directEmployees: number
  nestedEmployees: number
  totalEmployees: number
  totalAssignments: number
  directVacancies: number
  totalVacancies: number
  plannedHeadcount: number | null
  dismissedEmployees: number
  totalPositions: number
  childCount: number
  descendantCount: number
}

function collect(index: OrgIndex, unitId: number) {
  const employees = new Set<number>()
  let assignments = 0
  let vacancies = 0
  let planned = 0
  let hasPlanned = false
  for (const position of index.positionsByUnit.get(unitId) ?? []) {
    const active = index.activeByPosition.get(position.id) ?? []
    assignments += active.length
    for (const item of active) employees.add(item.employeeId)
    vacancies += positionVacancies(position, active.length)
    if (position.headcount !== null) {
      planned += position.headcount
      hasPlanned = true
    }
  }
  return { employees, assignments, vacancies, planned, hasPlanned }
}

// Unique employees are tracked as a set so one person assigned at several levels is counted once in totals.
export function unitStats(index: OrgIndex, unitId: number): UnitStats {
  const own = collect(index, unitId)
  const nestedIds = descendantIds(index, unitId)
  const nestedEmployees = new Set<number>()
  let nestedAssignments = 0
  let nestedVacancies = 0
  let planned = own.planned
  let hasPlanned = own.hasPlanned
  for (const id of nestedIds) {
    const part = collect(index, id)
    part.employees.forEach((employeeId) => nestedEmployees.add(employeeId))
    nestedAssignments += part.assignments
    nestedVacancies += part.vacancies
    planned += part.planned
    hasPlanned ||= part.hasPlanned
  }
  const total = new Set([...own.employees, ...nestedEmployees])
  const dismissed = new Set<number>()
  let totalPositions = 0
  for (const id of [unitId, ...nestedIds]) {
    const positions = index.positionsByUnit.get(id) ?? []
    totalPositions += positions.length
    for (const position of positions) {
      for (const employeeId of index.employeeIdsByPosition.get(position.id) ?? []) {
        if (index.employeeById.get(employeeId)?.status === "inactive") dismissed.add(employeeId)
      }
    }
  }
  return {
    dismissedEmployees: dismissed.size,
    totalPositions,
    directPositions: (index.positionsByUnit.get(unitId) ?? []).length,
    directAssignments: own.assignments,
    directEmployees: own.employees.size,
    nestedEmployees: nestedEmployees.size,
    totalEmployees: total.size,
    totalAssignments: own.assignments + nestedAssignments,
    directVacancies: own.vacancies,
    totalVacancies: own.vacancies + nestedVacancies,
    plannedHeadcount: hasPlanned ? planned : null,
    childCount: (index.childrenByUnit.get(unitId) ?? []).length,
    descendantCount: nestedIds.length,
  }
}

export function wouldCreateCycle(units: Pick<OrgUnit, "id" | "parentId">[], unitId: number, newParentId: number | null) {
  const parentOf = new Map(units.map((unit) => [unit.id, unit.parentId]))
  let cursor: number | null = newParentId
  const seen = new Set<number>()
  while (cursor !== null) {
    if (cursor === unitId) return true
    if (seen.has(cursor)) return true
    seen.add(cursor)
    cursor = parentOf.get(cursor) ?? null
  }
  return false
}

export function unitPath(index: OrgIndex, unitId: number) {
  const path: OrgUnit[] = []
  let cursor = index.unitById.get(unitId)
  const seen = new Set<number>()
  while (cursor && !seen.has(cursor.id)) {
    seen.add(cursor.id)
    path.unshift(cursor)
    cursor = cursor.parentId !== null ? index.unitById.get(cursor.parentId) : undefined
  }
  return path
}

// Overlap is only reported, never blocked: the rules for concurrent substitutions are not approved yet.
export function findSubstitutionConflicts(
  existing: OrgSubstitution[],
  candidate: Pick<OrgSubstitution, "id" | "substitutedEmployeeId" | "substituteEmployeeId" | "unitId" | "startDate" | "endDate">,
  today: string,
) {
  const reasons: string[] = []
  for (const other of existing) {
    if (other.id === candidate.id) continue
    if (!isSubstitutionLive(substitutionStatus(other, today))) continue
    if (other.startDate > candidate.endDate || other.endDate < candidate.startDate) continue
    if (other.unitId === candidate.unitId && other.substitutedEmployeeId === candidate.substitutedEmployeeId) reasons.push("Руководитель уже замещается в пересекающийся период")
    else if (other.substituteEmployeeId === candidate.substituteEmployeeId) reasons.push("Замещающий сотрудник уже замещает другого руководителя в этот период")
    else if (other.substitutedEmployeeId === candidate.substituteEmployeeId) reasons.push("Замещающий сотрудник сам замещается в этот период")
    else if (other.substituteEmployeeId === candidate.substitutedEmployeeId) reasons.push("Замещаемый сотрудник сам замещает другого в этот период")
  }
  return [...new Set(reasons)]
}

export function formatDate(value: string | null | undefined) {
  if (!value) return ""
  const [year, month, day] = value.slice(0, 10).split("-")
  return `${day}.${month}.${year}`
}

export function isIsoDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

// Department code shown next to an employee: the nearest department above the unit, otherwise the nearest numbered unit.
export function unitCode(index: OrgIndex, unitId: number): string | null {
  const path = unitPath(index, unitId).reverse()
  const department = path.find((unit) => unit.type === "department" && unit.number)
  const numbered = department ?? path.find((unit) => unit.number)
  return numbered ? `DP${numbered.number}` : null
}

export type DirectoryEntry = {
  employee: OrgSnapshot["employees"][number]
  codes: string[]
  positions: string[]
  unitIds: number[]
}

const surnameOf = (fullName: string) => fullName.trim().split(/\s+/)[0] ?? ""

export function buildDirectory(index: OrgIndex): DirectoryEntry[] {
  const entries: DirectoryEntry[] = []
  for (const employee of index.employeeById.values()) {
    if (employee.status !== "active") continue
    const codes: string[] = []
    const positions: string[] = []
    const unitIds: number[] = []
    for (const assignment of index.activeByEmployee.get(employee.id) ?? []) {
      const position = index.positionById.get(assignment.positionId)
      if (!position) continue
      const code = unitCode(index, position.unitId)
      if (code && !codes.includes(code)) codes.push(code)
      if (!positions.includes(position.name)) positions.push(position.name)
      unitIds.push(position.unitId)
    }
    entries.push({ employee, codes, positions, unitIds })
  }
  return entries.sort(
    (a, b) =>
      surnameOf(a.employee.fullName).localeCompare(surnameOf(b.employee.fullName), "ru") ||
      a.employee.fullName.localeCompare(b.employee.fullName, "ru"),
  )
}
