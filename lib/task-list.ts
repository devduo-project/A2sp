import type { TaskListItem } from "@/app/actions/tasks"
import { COMPLETED_STATUS, CURRENT_EMPLOYEE, taskStatusLabel, type TaskContext, type TaskRecurrence } from "@/lib/lead-details"
import { employeeId, type QualificationTask } from "@/lib/qualification-task"
import { employees } from "@/lib/employees"

export type TaskRow = {
  key: string
  source: "regular" | "system"
  id: number | string
  leadId: string
  title: string
  description: string
  dueDate: string
  // Set only when the start was placed explicitly (Gantt); otherwise the bar starts at the creation day.
  startDate?: string
  createdAt: string
  executor: string
  creator: string
  coExecutors: string[]
  observers: string[]
  isCreator: boolean
  status: string
  context: TaskContext
  entity: TaskListItem["entity"]
  recurrence: TaskRecurrence | null
}

export const participationOptions = [
  { id: "all", label: "Все задачи" },
  { id: "executor", label: "Я исполнитель" },
  { id: "creator", label: "Я постановщик" },
  { id: "co", label: "Я соисполнитель" },
  { id: "observer", label: "Я наблюдатель" },
] as const
export type Participation = (typeof participationOptions)[number]["id"]

export const deadlinePresets = [
  { id: "today", label: "Сегодня" },
  { id: "tomorrow", label: "Завтра" },
  { id: "week", label: "На этой неделе" },
  { id: "nextWeek", label: "На следующей неделе" },
  { id: "overdue", label: "Просроченные" },
  { id: "none", label: "Без срока" },
] as const
export type DeadlinePreset = (typeof deadlinePresets)[number]["id"]
export type DeadlineFilter = { presets: DeadlinePreset[]; range: { from: string; to: string } | null }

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

const nextStatusByStatus: Record<string, string> = {
  "Новая": "В работе",
  "В работе": "Ждёт проверки",
  "Ждёт проверки": COMPLETED_STATUS,
}

// Single source of truth for the sequential workflow; undefined means no further automatic step (completed, postponed).
export const nextTaskStatus = (status: string): string | undefined => nextStatusByStatus[status]

const surname = (name: string) => name.trim().split(/\s+/).at(-1) ?? name
export const employeesBySurname = (query = "") => {
  const needle = query.trim().toLocaleLowerCase("ru-RU")
  return [...employees]
    .filter((name) => !needle || surname(name).toLocaleLowerCase("ru-RU").includes(needle))
    .sort((a, b) => surname(a).localeCompare(surname(b), "ru") || a.localeCompare(b, "ru"))
}

const creatorName = (creatorId: string | undefined) => {
  if (!creatorId || creatorId === "crm-prototype-user") return CURRENT_EMPLOYEE
  return employees.find((name) => employeeId(name) === creatorId) ?? CURRENT_EMPLOYEE
}

export function regularRow(item: TaskListItem): TaskRow {
  const recurrence = item.meta.recurrence?.enabled ? item.meta.recurrence : null
  return {
    key: `task-${item.id}`,
    source: "regular",
    id: item.id,
    leadId: item.hostLeadId,
    title: item.title,
    description: item.description,
    dueDate: item.dueDate,
    createdAt: item.createdAt,
    executor: item.executor,
    creator: creatorName(item.meta.creatorId),
    coExecutors: item.meta.coExecutors ?? [],
    observers: item.meta.observers ?? [],
    isCreator: item.meta.creatorId === "crm-prototype-user",
    status: item.status,
    context: item.context,
    entity: item.entity,
    recurrence,
  }
}

export function extraParticipants(row: Pick<TaskRow, "executor" | "coExecutors" | "observers">) {
  return [
    ...row.coExecutors.filter((name) => name !== row.executor).map((name) => ({ role: "Соисполнитель", name })),
    ...row.observers.map((name) => ({ role: "Наблюдатель", name })),
  ].filter((item, index, list) => list.findIndex((other) => other.role === item.role && other.name === item.name) === index)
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
    createdAt: task.createdAt,
    executor,
    creator: "Система",
    coExecutors: [],
    observers: [],
    isCreator: false,
    status: task.status,
    context: "lead",
    entity: { kind: "lead", id: task.leadId, name: entityName },
    recurrence: null,
  }
}

const DAY_MS = 86_400_000
const MAX_SCAN_DAYS = 800

// Date-only values ("2026-12-09") and datetime-local values are both read as local calendar days.
export function parseDay(value: string | undefined): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value ?? "")
  if (!match) return null
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
}

const dayNumber = (date: Date) => Math.round(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY_MS)
const weekdayOf = (date: Date) => (date.getDay() + 6) % 7
const addDays = (date: Date, days: number) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days)
const startOfDay = (time: number) => {
  const date = new Date(time)
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

export function occursOn(recurrence: TaskRecurrence, day: Date): boolean {
  const start = parseDay(recurrence.startDate)
  if (!start) return false
  const diff = dayNumber(day) - dayNumber(start)
  if (diff < 0) return false
  const end = parseDay(recurrence.endDate)
  if (end && dayNumber(day) > dayNumber(end)) return false
  const interval = Math.max(1, recurrence.interval || 1)
  switch (recurrence.frequency) {
    case "daily":
      return diff % interval === 0
    case "weekly": {
      const weekdays = recurrence.weekdays.length ? recurrence.weekdays : [weekdayOf(start)]
      const weekIndex = Math.floor((diff + weekdayOf(start)) / 7)
      return weekdays.includes(weekdayOf(day)) && weekIndex % interval === 0
    }
    case "monthly": {
      const months = (day.getFullYear() - start.getFullYear()) * 12 + day.getMonth() - start.getMonth()
      return months % interval === 0 && day.getDate() === start.getDate()
    }
    case "yearly":
      return (day.getFullYear() - start.getFullYear()) % interval === 0 && day.getMonth() === start.getMonth() && day.getDate() === start.getDate()
  }
}

// Inclusive range of calendar days.
function hasOccurrence(recurrence: TaskRecurrence, from: Date, to: Date) {
  const start = parseDay(recurrence.startDate)
  if (!start) return false
  const first = dayNumber(from) > dayNumber(start) ? from : start
  const span = Math.min(dayNumber(to) - dayNumber(first), MAX_SCAN_DAYS)
  for (let offset = 0; offset <= span; offset += 1) {
    if (occursOn(recurrence, addDays(first, offset))) return true
  }
  return false
}

export function matchesRange(row: TaskRow, from: Date, to: Date) {
  if (row.recurrence) return hasOccurrence(row.recurrence, from, to)
  const due = parseDay(row.dueDate)
  return due !== null && dayNumber(due) >= dayNumber(from) && dayNumber(due) <= dayNumber(to)
}

export const isOverdue = (row: TaskRow, now = Date.now()) => {
  if (row.recurrence || isCompleted(row.status)) return false
  const due = Date.parse(row.dueDate)
  return !Number.isNaN(due) && due < now
}

function matchesPreset(row: TaskRow, preset: DeadlinePreset, now: number) {
  const today = startOfDay(now)
  if (preset === "none") return !row.recurrence && parseDay(row.dueDate) === null
  if (preset === "overdue") return isOverdue(row, now)
  if (preset === "today") return matchesRange(row, today, today)
  if (preset === "tomorrow") return matchesRange(row, addDays(today, 1), addDays(today, 1))
  const weekStart = addDays(today, -weekdayOf(today))
  if (preset === "week") return matchesRange(row, weekStart, addDays(weekStart, 6))
  return matchesRange(row, addDays(weekStart, 7), addDays(weekStart, 13))
}

function matchesDeadline(row: TaskRow, filter: DeadlineFilter, now: number) {
  const range = filter.range
  if (filter.presets.length === 0 && !range) return true
  if (filter.presets.some((preset) => matchesPreset(row, preset, now))) return true
  if (!range) return false
  const from = parseDay(range.from)
  const to = parseDay(range.to || range.from)
  return from !== null && to !== null && matchesRange(row, from, to)
}

export type TaskFilters = {
  query: string
  participation: Participation
  status: string
  context: string
  deadline: DeadlineFilter
  executors: string[]
  // Org units (department, leadership position or section); a task matches when its executor works in any of them or in a nested unit.
  unitIds: number[]
}

export const emptyTaskFilters: TaskFilters = {
  query: "",
  participation: "all",
  status: "all",
  context: "all",
  deadline: { presets: [], range: null },
  executors: [],
  unitIds: [],
}

export function filterTasks(rows: TaskRow[], filters: TaskFilters, now = Date.now()) {
  const query = filters.query.trim().toLocaleLowerCase("ru-RU")
  return rows.filter((row) => {
    if (query && ![row.title, row.description, row.executor, row.entity?.name ?? ""].some((value) => value.toLocaleLowerCase("ru-RU").includes(query))) return false
    if (filters.participation === "executor" && row.executor !== CURRENT_EMPLOYEE) return false
    if (filters.participation === "creator" && !row.isCreator) return false
    if (filters.participation === "co" && !row.coExecutors.includes(CURRENT_EMPLOYEE)) return false
    if (filters.participation === "observer" && !row.observers.includes(CURRENT_EMPLOYEE)) return false
    if (filters.status !== "all" && row.status !== filters.status) return false
    if (filters.context !== "all" && row.context !== filters.context) return false
    if (filters.executors.length && !filters.executors.includes(row.executor)) return false
    return matchesDeadline(row, filters.deadline, now)
  })
}

const weekdayShort = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"]
const dayFormatter = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", year: "numeric" })

export function formatDay(value: string | undefined) {
  const date = parseDay(value)
  return date ? dayFormatter.format(date).replace(/\s?г\.$/, "") : ""
}

export function formatDueTime(value: string) {
  const match = /T(\d{2}:\d{2})/.exec(value)
  return match && match[1] !== "00:00" ? match[1] : ""
}

export function describeRecurrence(recurrence: TaskRecurrence) {
  const interval = Math.max(1, recurrence.interval || 1)
  if (recurrence.frequency === "weekly") {
    const days = [...recurrence.weekdays].sort((a, b) => a - b).map((index) => weekdayShort[index]).filter(Boolean)
    const base = days.length ? days.join(", ") : weekdayShort[weekdayOf(parseDay(recurrence.startDate) ?? new Date())]
    return interval > 1 ? `Раз в ${interval} нед.: ${base}` : base
  }
  const units = { daily: ["Каждый день", "дн."], monthly: ["Каждый месяц", "мес."], yearly: ["Каждый год", "г."] } as const
  const [every, unit] = units[recurrence.frequency]
  return interval > 1 ? `Каждые ${interval} ${unit}` : every
}
