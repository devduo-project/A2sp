import { addDays } from "date-fns"
import { minutesOf, timeOfMinutes, toIsoDay, type Meeting } from "@/lib/calendar"
import { parseKey } from "./dates"
import type { PlanCategory, PlanEntry } from "./types"

// A slot booked on the calendar for one planning entry. Derived from the plan, never stored on its own.
export type PlanSlot = {
  id: string
  entryId: string
  title: string
  date: string
  start: string
  end: string
  plannedMin: number
  category: PlanCategory
  leadName?: string
  done: boolean
  draft: boolean
}

export const PLAN_DAY_START = 9 * 60
const PLAN_DAY_END = 24 * 60

/**
 * Books a calendar slot for every planned task: the task's day gives the date,
 * the interval chosen in the plan gives the start and the end of the slot.
 */
export function planSlots(entries: PlanEntry[], _meetings: Meeting[], draftWeeks: ReadonlySet<string> = new Set()): PlanSlot[] {
  const slots: PlanSlot[] = []
  for (const entry of entries) {
    if (entry.status === "carried" || entry.plannedMin <= 0) continue
    const date = toIsoDay(addDays(parseKey(entry.weekKey), entry.day))
    const duration = Math.min(entry.plannedMin, PLAN_DAY_END - 1)
    const start = Math.min(Math.max(entry.startMin ?? PLAN_DAY_START, 0), PLAN_DAY_END - duration)
    const end = start + duration
    slots.push({
      id: `plan-${entry.id}`,
      entryId: entry.id,
      title: entry.title,
      date,
      start: timeOfMinutes(start),
      end: end >= PLAN_DAY_END ? "23:59" : timeOfMinutes(end),
      plannedMin: entry.plannedMin,
      category: entry.category,
      leadName: entry.leadName,
      done: entry.status === "done",
      draft: draftWeeks.has(entry.weekKey),
    })
  }
  return slots
}

export const planSlotsOnDay = (slots: PlanSlot[], day: Date) => {
  const iso = toIsoDay(day)
  return slots.filter((slot) => slot.date === iso).sort((a, b) => minutesOf(a.start) - minutesOf(b.start))
}
