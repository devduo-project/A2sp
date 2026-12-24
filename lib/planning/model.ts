import type { EntryStatus, PlanCategory, PlanEntry, PlanFilters, PlanType } from "./types"
import { WEEK_CAPACITY_MINUTES } from "./week"

export const CATEGORY_META: Record<PlanCategory, { label: string }> = {
  metrics: { label: "Метрики и квоты" },
  leads: { label: "Лиды и сделки" },
  regular: { label: "Регулярные задачи" },
  learning: { label: "Обучение" },
  unplanned: { label: "Незапланированные" },
}

export const PLAN_TYPES: PlanType[] = ["metrics", "leads", "regular", "learning"]

export const STATUS_LABEL: Record<EntryStatus, string> = {
  not_started: "Не начата",
  done: "Выполнена",
  partial: "Выполнена частично",
  moved: "Перенесена",
}

export function actualMinutes(entry: PlanEntry) {
  return entry.timeLogs.reduce((sum, log) => sum + log.minutes, 0)
}

export function weekEntries(entries: PlanEntry[], weekKey: string) {
  return entries.filter((entry) => entry.weekKey === weekKey)
}

export function weekTotals(entries: PlanEntry[]) {
  const planned = entries.filter((entry) => !entry.unplanned)
  const unplanned = entries.filter((entry) => entry.unplanned)
  const plannedMinutes = planned.reduce((sum, entry) => sum + entry.plannedMinutes, 0)
  const actual = entries.reduce((sum, entry) => sum + actualMinutes(entry), 0)
  const done = planned.filter((entry) => entry.status === "done").length
  const unfinished = planned.filter((entry) => entry.status !== "done" && entry.status !== "moved")
  return {
    plannedMinutes,
    actualMinutes: actual,
    unplannedMinutes: unplanned.reduce((sum, entry) => sum + actualMinutes(entry), 0),
    freeMinutes: Math.max(0, WEEK_CAPACITY_MINUTES - plannedMinutes),
    plannedCount: planned.length,
    doneCount: done,
    unfinished,
    unplannedCount: unplanned.length,
    percent: plannedMinutes ? Math.round((actual / plannedMinutes) * 100) : 0,
  }
}

export function dayPlannedMinutes(entries: PlanEntry[], day: number) {
  return entries.filter((entry) => !entry.unplanned && entry.day === day).reduce((sum, entry) => sum + entry.plannedMinutes, 0)
}

export function matchesFilters(entry: PlanEntry, filters: PlanFilters, query: string) {
  if (filters.category !== "all" && entry.category !== filters.category) return false
  if (filters.source !== "all" && entry.source !== filters.source) return false
  if (filters.day !== "all" && entry.day !== filters.day) return false
  if (filters.status !== "all" && entry.status !== filters.status) return false
  const needle = query.trim().toLowerCase()
  if (needle && !`${entry.title} ${entry.leadName ?? ""} ${entry.assignedBy ?? ""}`.toLowerCase().includes(needle)) return false
  return true
}

export function createId(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`
}

export function carryEntriesOver(entries: PlanEntry[], ids: string[], nextWeekKey: string): PlanEntry[] {
  const carried: PlanEntry[] = []
  const next = entries.map((entry) => {
    if (!ids.includes(entry.id)) return entry
    const newId = createId("e")
    const remaining = Math.max(30, entry.plannedMinutes - actualMinutes(entry))
    carried.push({
      ...entry,
      id: newId,
      weekKey: nextWeekKey,
      day: 0,
      plannedMinutes: remaining,
      timeLogs: [],
      status: "not_started",
      resultText: "",
      comment: "",
      carriedFromId: entry.id,
      carriedToId: undefined,
    })
    return { ...entry, status: "moved" as const, carriedToId: newId }
  })
  return [...next, ...carried]
}
