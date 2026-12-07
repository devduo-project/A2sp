import type { TaskListItem } from "@/app/actions/tasks"
import { COMPLETED_STATUS, CURRENT_EMPLOYEE, taskStatusLabel, type TaskContext } from "@/lib/lead-details"
import type { QualificationTask } from "@/lib/qualification-task"

export type TaskRow = {
  key: string
  source: "regular" | "system"
  id: number | string
  leadId: string
  title: string
  description: string
  dueDate: string
  priority: string
  createdAt: string
  executor: string
  coExecutors: string[]
  observers: string[]
  isCreator: boolean
  status: string
  context: TaskContext
  entity: TaskListItem["entity"]
}

export const participationOptions = [
  { id: "all", label: "Все задачи" },
  { id: "executor", label: "Я исполнитель" },
  { id: "creator", label: "Я постановщик" },
  { id: "co", label: "Я соисполнитель" },
  { id: "observer", label: "Я наблюдатель" },
] as const
export type Participation = (typeof participationOptions)[number]["id"]

export const deadlineOptions = [
  { id: "all", label: "Любой срок" },
  { id: "overdue", label: "Просрочено" },
  { id: "today", label: "Сегодня" },
  { id: "week", label: "На этой неделе" },
  { id: "none", label: "Без срока" },
] as const
export type Deadline = (typeof deadlineOptions)[number]["id"]

export const contextFilterOptions = [
  { id: "all", label: "Все контексты" },
  { id: "lead", label: "Лиды" },
  { id: "deal", label: "Сделки" },
  { id: "personal", label: "Личные" },
  { id: "internal", label: "Внутренние" },
] as const

export const statusFilterOptions = [
  { id: "all", label: "Все статусы" },
  ...(["Новая", "В работе", "Ждёт проверки", "Выполнена", "Отложена"] as const).map((status) => ({ id: status, label: taskStatusLabel(status) })),
]

export const isCompleted = (status: string) => status === COMPLETED_STATUS

export function regularRow(item: TaskListItem): TaskRow {
  return {
    key: `task-${item.id}`,
    source: "regular",
    id: item.id,
    leadId: item.hostLeadId,
    title: item.title,
    description: item.description,
    dueDate: item.dueDate,
    priority: item.priority,
    createdAt: item.createdAt,
    executor: item.executor,
    coExecutors: item.meta.coExecutors ?? [],
    observers: item.meta.observers ?? [],
    isCreator: item.meta.creatorId === "crm-prototype-user",
    status: item.status,
    context: item.context,
    entity: item.entity,
  }
}

export function systemRow(task: QualificationTask, title: string, executor: string, entityName: string): TaskRow {
  return {
    key: `system-${task.id}`,
    source: "system",
    id: task.id,
    leadId: task.leadId,
    title,
    description: task.description ?? "",
    dueDate: "",
    priority: "",
    createdAt: task.createdAt,
    executor,
    coExecutors: [],
    observers: [],
    isCreator: false,
    status: task.status,
    context: "lead",
    entity: { kind: "lead", id: task.leadId, name: entityName },
  }
}

const parseDue = (value: string) => {
  const time = Date.parse(value)
  return Number.isNaN(time) ? null : time
}

export const isOverdue = (row: TaskRow, now = Date.now()) => {
  const due = parseDue(row.dueDate)
  return due !== null && due < now && !isCompleted(row.status)
}

function matchesDeadline(row: TaskRow, deadline: Deadline, now: number) {
  if (deadline === "all") return true
  const due = parseDue(row.dueDate)
  if (deadline === "none") return due === null
  if (due === null) return false
  if (deadline === "overdue") return isOverdue(row, now)
  const startOfToday = new Date(now)
  startOfToday.setHours(0, 0, 0, 0)
  const dayMs = 86_400_000
  if (deadline === "today") return due >= startOfToday.getTime() && due < startOfToday.getTime() + dayMs
  const weekday = (startOfToday.getDay() + 6) % 7
  const weekStart = startOfToday.getTime() - weekday * dayMs
  return due >= weekStart && due < weekStart + 7 * dayMs
}

export type TaskFilters = {
  query: string
  participation: Participation
  status: string
  context: string
  executor: string
  deadline: Deadline
}

export const emptyTaskFilters: TaskFilters = { query: "", participation: "all", status: "all", context: "all", executor: "all", deadline: "all" }

export function filterTasks(rows: TaskRow[], filters: TaskFilters, now = Date.now()) {
  const query = filters.query.trim().toLocaleLowerCase("ru-RU")
  return rows.filter((row) => {
    if (query && ![row.title, row.executor, row.entity?.name ?? ""].some((value) => value.toLocaleLowerCase("ru-RU").includes(query))) return false
    if (filters.participation === "executor" && row.executor !== CURRENT_EMPLOYEE) return false
    if (filters.participation === "creator" && !row.isCreator) return false
    if (filters.participation === "co" && !row.coExecutors.includes(CURRENT_EMPLOYEE)) return false
    if (filters.participation === "observer" && !row.observers.includes(CURRENT_EMPLOYEE)) return false
    if (filters.status !== "all" && row.status !== filters.status) return false
    if (filters.context !== "all" && row.context !== filters.context) return false
    if (filters.executor !== "all" && row.executor !== filters.executor) return false
    return matchesDeadline(row, filters.deadline, now)
  })
}
