import { COMPLETED_STATUS, type TaskRecurrence } from "@/lib/lead-details"
import { PROTOTYPE_TODAY, toIsoDay } from "@/lib/calendar"
import { formatDueTime, occursOn, parseDay, type TaskRow } from "@/lib/task-list"
import type { AttachedFile, TaskComment } from "@/lib/task-workspace"

// A recurring task is one series (the parent row) with independent occurrences. Occurrences are never stored as tasks:
// they are derived from the recurrence rule, and only what the user changed (status, results, comments, edits) is kept.

export const PLANNED_STATUS = "Запланирована"
export const SKIPPED_STATUS = "Пропущена"
export const DEFAULT_TIME = "10:00"
const HISTORY_LIMIT = 11
const UPCOMING_LIMIT = 5
const SCAN_BACK_DAYS = 500
const SCAN_FORWARD_DAYS = 400

export type ResultRevision = { id: string; occurrenceId: string; author: string; createdAt: string; text: string; files: AttachedFile[] }
export type OccurrenceEvent = { id: string; at: string; author: string; kind: "started" | "submitted" | "returned" | "accepted"; text?: string }
export type OccurrenceState = {
  status?: string
  executor?: string
  description?: string
  time?: string
  completedAt?: string
  revisions?: ResultRevision[]
  comments?: TaskComment[]
  events?: OccurrenceEvent[]
}
export type RecurrencePatch = Partial<Pick<TaskRecurrence, "frequency" | "interval" | "weekdays">>
// Applies to every occurrence on or after `from`; later patches win.
export type SeriesPatch = { id: string; from: string; description?: string; executor?: string; time?: string; recurrence?: RecurrencePatch }
export type OccurrenceStoreState = { occurrences: Record<string, OccurrenceState>; series: Record<string, SeriesPatch[]> }

export type OccurrencePhase = "done" | "current" | "upcoming" | "skipped"
export type Occurrence = {
  id: string
  seriesKey: string
  date: string
  time: string
  scheduledAt: string
  status: string
  phase: OccurrencePhase
  executor: string
  description: string
  completedAt?: string
  revisions: ResultRevision[]
  comments: TaskComment[]
  events: OccurrenceEvent[]
  position: number
  total: number
}

export type SeriesSummary = { count: number; status: string; deadline: string; scheduleLabel: string }

export const occurrenceId = (seriesKey: string, date: string) => `${seriesKey}@${date}`
export const todayKey = () => toIsoDay(PROTOTYPE_TODAY)
export const emptyOccurrenceStore: OccurrenceStoreState = { occurrences: {}, series: {} }

const hashOf = (value: string) => {
  let hash = 0
  for (let index = 0; index < value.length; index += 1) hash = (Math.imul(hash, 31) + value.charCodeAt(index)) >>> 0
  return hash
}

const dayAt = (key: string, offsetDays = 0) => {
  const day = parseDay(key) ?? new Date()
  return new Date(day.getFullYear(), day.getMonth(), day.getDate() + offsetDays)
}

const stamp = (date: string, time: string, offsetMinutes: number) => {
  const day = parseDay(date) ?? new Date()
  const [hours, minutes] = time.split(":").map(Number)
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), hours || 0, (minutes || 0) + offsetMinutes).toISOString()
}

export function recurrenceAt(base: TaskRecurrence, patches: SeriesPatch[], dateKey: string): TaskRecurrence {
  let merged = base
  for (const patch of patches) {
    if (patch.recurrence && patch.from <= dateKey) merged = { ...merged, ...patch.recurrence, startDate: patch.from > base.startDate ? patch.from : base.startDate }
  }
  return merged
}

function fieldAt<K extends "description" | "executor" | "time">(patches: SeriesPatch[], dateKey: string, field: K): SeriesPatch[K] | undefined {
  let value: SeriesPatch[K] | undefined
  for (const patch of patches) if (patch.from <= dateKey && patch[field] !== undefined) value = patch[field]
  return value
}

// The calendar and the list ask this for every visible day, so changed schedules show up everywhere.
export function occurrenceMatcher(row: TaskRow, state: OccurrenceStoreState) {
  const base = row.recurrence
  const patches = state.series[row.key] ?? []
  return (day: Date) => (base ? occursOn(recurrenceAt(base, patches, toIsoDay(day)), day) : false)
}

export function occurrenceTime(row: TaskRow, state: OccurrenceStoreState, date: string) {
  const own = state.occurrences[occurrenceId(row.key, date)]?.time
  return own ?? fieldAt(state.series[row.key] ?? [], date, "time") ?? (formatDueTime(row.dueDate) || DEFAULT_TIME)
}

export function isOccurrenceDone(state: OccurrenceStoreState, seriesKey: string, date: string) {
  const status = state.occurrences[occurrenceId(seriesKey, date)]?.status
  return status ? status === COMPLETED_STATUS : date < todayKey()
}

const sampleFiles: [string, number][] = [
  ["Отчёт.pdf", 2_516_582],
  ["Фото объекта.jpg", 1_887_436],
  ["Результаты проверки.xlsx", 184_320],
  ["Скриншот.png", 1_153_434],
]
const sampleTexts = [
  "Новые заявки проверены, все обработаны и распределены. Отчёт приложен.",
  "Проверка выполнена: замечаний нет, заявки переданы менеджерам.",
  "Нашла 3 заявки без ответственного, назначила исполнителей. Результаты проверки во вложении.",
  "Все заявки просмотрены, дубликаты объединены, сроки ответа соблюдены.",
]

// Past occurrences start with a believable history so the prototype shows results and attachments right away.
function seedRevisions(id: string, date: string, time: string, author: string): ResultRevision[] {
  const hash = hashOf(id)
  const fileAt = (shift: number) => {
    const [name, size] = sampleFiles[(hash + shift) % sampleFiles.length]
    return { id: `seed-${id}-f${shift}`, name, size }
  }
  const revisions: ResultRevision[] = [
    { id: `seed-${id}-1`, occurrenceId: id, author, createdAt: stamp(date, time, 55), text: sampleTexts[hash % sampleTexts.length], files: [fileAt(0), ...(hash % 3 === 0 ? [fileAt(1)] : [])] },
  ]
  if (hash % 4 === 1) {
    revisions.push({ id: `seed-${id}-2`, occurrenceId: id, author, createdAt: stamp(date, time, 230), text: "Добавила уточнение по спорной заявке и скриншот.", files: [fileAt(3)] })
  }
  return revisions
}

export function buildOccurrences(row: TaskRow, state: OccurrenceStoreState, ensureDate?: string): Occurrence[] {
  const base = row.recurrence
  const start = base ? parseDay(base.startDate) : null
  if (!base || !start) return []
  const patches = state.series[row.key] ?? []
  const today = todayKey()
  const baseTime = formatDueTime(row.dueDate) || DEFAULT_TIME
  const prefix = `${row.key}@`

  const scanFrom = dayAt(today, -SCAN_BACK_DAYS) > start ? dayAt(today, -SCAN_BACK_DAYS) : start
  const generated: string[] = []
  for (let offset = 0; offset <= SCAN_BACK_DAYS + SCAN_FORWARD_DAYS; offset += 1) {
    const day = new Date(scanFrom.getFullYear(), scanFrom.getMonth(), scanFrom.getDate() + offset)
    const key = toIsoDay(day)
    if (occursOn(recurrenceAt(base, patches, key), day)) generated.push(key)
  }

  const dates = new Set<string>([...generated.filter((key) => key < today).slice(-HISTORY_LIMIT), ...generated.filter((key) => key >= today).slice(0, UPCOMING_LIMIT)])
  // Occurrences the user already worked on stay even when a later schedule change no longer generates their date.
  for (const [id, own] of Object.entries(state.occurrences)) {
    if (id.startsWith(prefix) && (own.status || own.revisions?.length || own.comments?.length)) dates.add(id.slice(prefix.length))
  }
  if (ensureDate) dates.add(ensureDate)
  const sorted = [...dates].sort()

  const preliminary = sorted.map((date) => state.occurrences[occurrenceId(row.key, date)]?.status ?? (date < today ? COMPLETED_STATUS : undefined))
  const currentIndex = preliminary.findIndex((status) => status !== COMPLETED_STATUS && status !== SKIPPED_STATUS)

  return sorted.map((date, index) => {
    const id = occurrenceId(row.key, date)
    const own = state.occurrences[id] ?? {}
    const status = preliminary[index] ?? (index === currentIndex ? "Новая" : PLANNED_STATUS)
    const phase: OccurrencePhase = status === COMPLETED_STATUS ? "done" : status === SKIPPED_STATUS ? "skipped" : index === currentIndex ? "current" : "upcoming"
    const time = own.time ?? fieldAt(patches, date, "time") ?? baseTime
    const executor = own.executor ?? fieldAt(patches, date, "executor") ?? row.executor
    const revisions = [...(date < today ? seedRevisions(id, date, time, executor) : []), ...(own.revisions ?? [])].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt))
    return {
      id,
      seriesKey: row.key,
      date,
      time,
      scheduledAt: `${date}T${time}`,
      status,
      phase,
      executor,
      description: own.description ?? fieldAt(patches, date, "description") ?? row.description,
      completedAt: status === COMPLETED_STATUS ? own.completedAt ?? revisions.at(-1)?.createdAt ?? stamp(date, time, 0) : undefined,
      revisions,
      comments: own.comments ?? [],
      events: own.events ?? [],
      position: index + 1,
      total: sorted.length,
    }
  })
}

const everyLabel = ["Каждый понедельник", "Каждый вторник", "Каждую среду", "Каждый четверг", "Каждую пятницу", "Каждую субботу", "Каждое воскресенье"]
const weekdayShort = ["пн", "вт", "ср", "чт", "пт", "сб", "вс"]

export function scheduleLabel(recurrence: TaskRecurrence, time: string) {
  const interval = Math.max(1, recurrence.interval || 1)
  let text: string
  if (recurrence.frequency === "weekly") {
    const days = [...recurrence.weekdays].sort((a, b) => a - b)
    const startDay = parseDay(recurrence.startDate)
    const list = days.length ? days : [startDay ? (startDay.getDay() + 6) % 7 : 0]
    text = interval > 1 ? `Раз в ${interval} нед.: ${list.map((day) => weekdayShort[day]).join(", ")}` : list.length === 1 ? everyLabel[list[0]] : `По ${list.map((day) => weekdayShort[day]).join(", ")}`
  } else {
    const units = { daily: ["Каждый день", "дн."], monthly: ["Каждый месяц", "мес."], yearly: ["Каждый год", "г."] } as const
    const [every, unit] = units[recurrence.frequency]
    text = interval > 1 ? `Каждые ${interval} ${unit}` : every
  }
  return `${text} · ${time}`
}

export function summarizeSeries(row: TaskRow, occurrences: Occurrence[], state: OccurrenceStoreState): SeriesSummary | undefined {
  if (!row.recurrence) return undefined
  const current = occurrences.find((item) => item.phase === "current")
  const reference = current ?? occurrences.at(-1)
  const time = reference?.time ?? occurrenceTime(row, state, todayKey())
  return {
    count: occurrences.length,
    status: current ? current.status : occurrences.length > 0 ? COMPLETED_STATUS : row.status,
    deadline: reference ? reference.scheduledAt : row.dueDate,
    scheduleLabel: scheduleLabel(recurrenceAt(row.recurrence, state.series[row.key] ?? [], todayKey()), time),
  }
}

export const currentOccurrence = (occurrences: Occurrence[]) => occurrences.find((item) => item.phase === "current") ?? occurrences.at(-1) ?? null

export const phaseLabel: Record<OccurrencePhase, string> = { done: "Завершено", current: "Текущее", upcoming: "Предстоящее", skipped: "Пропущено" }
