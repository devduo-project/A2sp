import type { EntryStatus, PlanEntry, PlanFilters, UnplannedEntry } from "./types"

export const DAY_NORM_MIN = 480
export const WEEK_NORM_MIN = DAY_NORM_MIN * 5

export const actualMin = (entry: PlanEntry) => entry.timeLogs.reduce((sum, log) => sum + log.minutes, 0)

export function fmtDuration(minutes: number) {
  const total = Math.max(0, Math.round(minutes))
  const h = Math.floor(total / 60)
  const m = total % 60
  if (h === 0 && m === 0) return "0 ч"
  if (m === 0) return `${h} ч`
  if (h === 0) return `${m} мин`
  return `${h} ч ${m} мин`
}

export function fmtShort(minutes: number) {
  const total = Math.max(0, Math.round(minutes))
  if (total < 60) return total === 0 ? "0 ч" : `${total} мин`
  const hours = total / 60
  return `${Number.isInteger(hours) ? hours : hours.toFixed(1).replace(".", ",")} ч`
}

export function weekTotals(entries: PlanEntry[], unplanned: UnplannedEntry[]) {
  const planned = entries.reduce((sum, e) => sum + e.plannedMin, 0)
  const actualPlanned = entries.reduce((sum, e) => sum + actualMin(e), 0)
  const actualUnplanned = unplanned.reduce((sum, u) => sum + u.minutes, 0)
  const actual = actualPlanned + actualUnplanned
  const done = entries.filter((e) => e.status === "done").length
  const unfinished = entries.filter((e) => e.status === "none" || e.status === "partial")
  return {
    planned,
    actual,
    actualPlanned,
    actualUnplanned,
    free: Math.max(0, WEEK_NORM_MIN - Math.max(planned, actual)),
    done,
    total: entries.length,
    unfinished,
  }
}

export const dayPlanned = (entries: PlanEntry[], day: number) =>
  entries.filter((e) => e.day === day).reduce((sum, e) => sum + e.plannedMin, 0)

export const statusLabels: Record<EntryStatus, string> = {
  none: "Не начата",
  done: "Выполнена",
  partial: "Выполнена частично",
  carried: "Перенесена",
}

export function matchesEntry(entry: PlanEntry, filters: PlanFilters, query: string) {
  if (filters.category !== "all" && entry.category !== filters.category) return false
  if (filters.source !== "all" && entry.source !== filters.source) return false
  if (filters.day !== "all" && entry.day !== Number(filters.day)) return false
  if (filters.status !== "all" && entry.status !== filters.status) return false
  const q = query.trim().toLowerCase()
  if (q && !`${entry.title} ${entry.leadName ?? ""}`.toLowerCase().includes(q)) return false
  return true
}

export function matchesUnplanned(item: UnplannedEntry, filters: PlanFilters, query: string) {
  if (filters.category !== "all" && filters.category !== "unplanned") return false
  if (filters.source === "crm") return false
  if (filters.day !== "all" && item.day !== Number(filters.day)) return false
  if (filters.status !== "all" && item.status !== filters.status) return false
  const q = query.trim().toLowerCase()
  if (q && !item.title.toLowerCase().includes(q)) return false
  return true
}
