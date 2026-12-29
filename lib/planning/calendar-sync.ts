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

type Interval = { start: number; end: number }

// Earliest start at or after `from` where `duration` fits between the busy intervals.
function firstFreeStart(from: number, duration: number, busy: Interval[]) {
  let start = from
  for (const block of busy) {
    if (block.end <= start) continue
    if (block.start >= start + duration) break
    start = block.end
  }
  return start
}

/**
 * Books a calendar slot for every planned task: the task's day gives the date, its planned minutes give the length.
 * Tasks of one day are stacked from the start of the work day in plan order and flow around meetings that are already booked.
 */
export function planSlots(entries: PlanEntry[], meetings: Meeting[], draftWeeks: ReadonlySet<string> = new Set()): PlanSlot[] {
  const byDate = new Map<string, PlanEntry[]>()
  for (const entry of entries) {
    if (entry.status === "carried" || entry.plannedMin <= 0) continue
    const date = toIsoDay(addDays(parseKey(entry.weekKey), entry.day))
    byDate.set(date, [...(byDate.get(date) ?? []), entry])
  }

  const slots: PlanSlot[] = []
  for (const [date, dayEntries] of byDate) {
    const busy: Interval[] = meetings
      .filter((meeting) => meeting.date === date)
      .map((meeting) => ({ start: minutesOf(meeting.start), end: Math.max(minutesOf(meeting.end), minutesOf(meeting.start) + 15) }))
      .sort((a, b) => a.start - b.start)

    let cursor = PLAN_DAY_START
    for (const entry of dayEntries) {
      const duration = Math.min(entry.plannedMin, PLAN_DAY_END - 1)
      const start = Math.min(firstFreeStart(cursor, duration, busy), PLAN_DAY_END - duration)
      const end = start + duration
      cursor = end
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
  }
  return slots
}

export const planSlotsOnDay = (slots: PlanSlot[], day: Date) => {
  const iso = toIsoDay(day)
  return slots.filter((slot) => slot.date === iso).sort((a, b) => minutesOf(a.start) - minutesOf(b.start))
}
