import { minutesOf, toIsoDay } from "@/lib/calendar"

export const BUSY_LABEL = "Занят"

export type BusyKind = "task" | "meeting"

// The only fields the server ever sends about another employee's calendar: no titles, no descriptions, no links to records.
export type AvailabilitySlot = {
  employeeId: number
  kind: BusyKind
  date: string
  // Tasks without a due time are all-day deadlines, so they carry no time range.
  start: string | null
  end: string | null
}

export type CalendarEmployee = {
  id: number
  fullName: string
  photoVersion: number | null
}

export type AvailabilityResult = { ok: true; slots: AvailabilitySlot[] } | { ok: false; error: string }
export type CalendarEmployeesResult = { ok: true; employees: CalendarEmployee[] } | { ok: false; error: string }

export type BusyBlock = {
  key: string
  employee: CalendarEmployee
  kind: BusyKind
  date: string
  start: string | null
  end: string | null
}

export const MAX_AVAILABILITY_EMPLOYEES = 30
export const MAX_AVAILABILITY_DAYS = 70

export function toBusyBlocks(slots: AvailabilitySlot[], employeesById: Map<number, CalendarEmployee>): BusyBlock[] {
  return slots.flatMap((slot, index) => {
    const employee = employeesById.get(slot.employeeId)
    return employee ? [{ key: `busy-${slot.employeeId}-${slot.kind}-${slot.date}-${slot.start ?? "day"}-${index}`, employee, kind: slot.kind, date: slot.date, start: slot.start, end: slot.end }] : []
  })
}

export function busyOnDay(blocks: BusyBlock[], day: Date, kind?: BusyKind): BusyBlock[] {
  const iso = toIsoDay(day)
  return blocks
    .filter((block) => block.date === iso && (kind === undefined || block.kind === kind))
    .sort((a, b) => minutesOf(a.start ?? "00:00") - minutesOf(b.start ?? "00:00") || a.employee.fullName.localeCompare(b.employee.fullName, "ru"))
}

export const timedBusy = (blocks: BusyBlock[]) =>
  blocks.flatMap((block) => (block.start && block.end ? [{ ...block, start: block.start, end: block.end }] : []))

export function busyRange(block: Pick<BusyBlock, "start" | "end">) {
  if (!block.start) return "весь день"
  return block.end && block.end !== block.start ? `${block.start} – ${block.end}` : block.start
}

// Accessible and tooltip text: availability only, never the event content.
export function busyLabel(block: BusyBlock) {
  return `${BUSY_LABEL}: ${block.employee.fullName}, ${busyRange(block)}`
}

export function visibleRange(days: Date[]) {
  return { from: toIsoDay(days[0]), to: toIsoDay(days[days.length - 1]) }
}
