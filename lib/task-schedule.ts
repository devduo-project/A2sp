import { parseDay, type TaskRow } from "@/lib/task-list"

const DAY_MS = 86_400_000

export type TaskSchedule = { start: string; due: string }
export type RowSpan = { start: Date; end: Date }

export const dayIndex = (date: Date) => Math.round(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY_MS)
export const addDays = (date: Date, days: number) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days)
export const weekdayIndex = (date: Date) => (date.getDay() + 6) % 7
export const startOfToday = () => {
  const now = new Date()
  return new Date(now.getFullYear(), now.getMonth(), now.getDate())
}

export const dayKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`

// Moving a deadline to another day must not drop the time of day the task already had.
export const withDueDay = (previousDue: string, day: string) => day + (/T.*$/.exec(previousDue)?.[0] ?? "")

// A recurring task has no single span; a task without a deadline has none either.
// Without an explicit start the bar begins on the creation day, but never after the deadline.
export function rowSpan(row: TaskRow): RowSpan | null {
  if (row.recurrence) return null
  const end = parseDay(row.dueDate)
  if (!end) return null
  const begin = parseDay(row.startDate) ?? parseDay(row.createdAt)
  return { start: begin && dayIndex(begin) <= dayIndex(end) ? begin : end, end }
}
