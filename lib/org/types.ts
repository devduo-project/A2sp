export const unitTypes = [
  { value: "company", label: "Компания" },
  { value: "owner", label: "Владелец" },
  { value: "general_director", label: "Генеральный директор" },
  { value: "director", label: "Директор" },
  { value: "department", label: "Департамент" },
  { value: "office", label: "Офис" },
  { value: "service", label: "Служба" },
  { value: "division", label: "Отдел" },
  { value: "section", label: "Секция" },
  { value: "council", label: "Совет" },
  { value: "other", label: "Иная единица" },
] as const

export type UnitType = (typeof unitTypes)[number]["value"]

export const unitTypeValues = unitTypes.map((item) => item.value) as UnitType[]

export function unitTypeLabel(type: string) {
  return unitTypes.find((item) => item.value === type)?.label ?? type
}

// Owner and director-level nodes are single leadership positions, not departments with many employees.
const leadershipTypes: readonly string[] = ["owner", "general_director", "director"]

export function isLeadershipType(type: string) {
  return leadershipTypes.includes(type)
}

export type OrgUnit = {
  id: number
  name: string
  number: string | null
  type: UnitType
  parentId: number | null
  ckp: string | null
  headEmployeeId: number | null
  deputyEmployeeId: number | null
  status: "active" | "archived"
  sortOrder: number
}

export type OrgPosition = {
  id: number
  unitId: number
  name: string
  headcount: number | null
  status: "active" | "archived"
  sortOrder: number
}

export type OrgEmployee = {
  id: number
  fullName: string
  status: "active" | "inactive"
  isKey: boolean
}

export type OrgAssignment = {
  id: number
  employeeId: number
  positionId: number
  startedAt: string
  endedAt: string | null
  isPrimary: boolean | null
}

export type SubstitutionManualStatus = "completed" | "cancelled"
export type SubstitutionStatus = "planned" | "active" | "completed" | "cancelled"

export const substitutionStatusLabels: Record<SubstitutionStatus, string> = {
  planned: "Запланировано",
  active: "Действует",
  completed: "Завершено",
  cancelled: "Отменено",
}

export type OrgSubstitution = {
  id: number
  substitutedEmployeeId: number
  substituteEmployeeId: number
  positionId: number | null
  unitId: number
  startDate: string
  endDate: string
  basis: string
  comment: string
  manualStatus: SubstitutionManualStatus | null
  createdBy: string
  createdAt: string
  updatedBy: string
  updatedAt: string
}

export type OrgSnapshot = {
  units: OrgUnit[]
  positions: OrgPosition[]
  employees: OrgEmployee[]
  assignments: OrgAssignment[]
  substitutions: OrgSubstitution[]
  today: string
}

export type OrgHistoryEvent = {
  id: number
  objectType: string
  objectId: string
  unitId: number | null
  eventType: string
  oldValue: string | null
  newValue: string | null
  actor: string
  comment: string | null
  createdAt: string
}

export const historyEventLabels: Record<string, string> = {
  unit_created: "Создана организационная единица",
  unit_renamed: "Изменено название",
  unit_number_changed: "Изменён номер",
  unit_type_changed: "Изменён тип",
  unit_moved: "Изменена иерархия",
  unit_archived: "Единица архивирована",
  ckp_changed: "Изменён ЦКП",
  head_changed: "Изменён руководитель",
  deputy_changed: "Изменён заместитель",
  position_created: "Создана должность",
  position_renamed: "Изменено название должности",
  position_headcount_changed: "Изменено количество штатных позиций",
  position_archived: "Должность архивирована",
  employee_created: "Создан сотрудник",
  assigned: "Сотрудник назначен",
  unassigned: "Назначение снято",
  key_changed: "Изменён статус ключевого сотрудника",
  substitution_created: "Создано замещение",
  substitution_updated: "Изменено замещение",
  substitution_ended: "Замещение завершено",
  substitution_cancelled: "Замещение отменено",
}

export type OrgPermission =
  | "structure"
  | "positions"
  | "assignments"
  | "heads"
  | "ckp"
  | "key_employees"
  | "substitutions"
  | "history"

export type OrgAccess = { canView: boolean; permissions: OrgPermission[] }

export type OrgResult = { ok: true; snapshot: OrgSnapshot } | { ok: false; error: string }
