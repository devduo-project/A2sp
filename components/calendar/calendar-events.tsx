"use client"

import { Check } from "lucide-react"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { EmployeeAvatar } from "@/components/org/employee-avatar"
import { BUSY_LABEL, busyLabel, type BusyBlock, type CalendarEmployee } from "@/lib/calendar-availability"
import { formatFullDay, type Meeting } from "@/lib/calendar"
import type { PlanSlot } from "@/lib/planning/calendar-sync"
import { formatDueTime, isCompleted, type TaskRow } from "@/lib/task-list"
import { cn } from "@/lib/utils"

export function TaskChip({ row, onOpen }: { row: TaskRow; onOpen: (row: TaskRow) => void }) {
  const done = isCompleted(row.status)
  const time = row.recurrence ? "" : formatDueTime(row.dueDate)
  return (
    <button type="button" className={cn("cal-chip cal-chip-task", done && "is-done")} onClick={(event) => { event.stopPropagation(); onOpen(row) }} title={`Задача: ${row.title}${time ? `, до ${time}` : ""}`}>
      {done && <Check aria-hidden="true" />}
      <span className="cal-chip-text">{row.title}</span>
      {time && <span className="cal-chip-time">{time}</span>}
    </button>
  )
}

export function MeetingChip({ meeting, onOpen }: { meeting: Meeting; onOpen: (meeting: Meeting) => void }) {
  return (
    <button type="button" className="cal-chip cal-chip-meeting" onClick={(event) => { event.stopPropagation(); onOpen(meeting) }} title={`Встреча: ${meeting.title}, ${meeting.start} – ${meeting.end}`}>
      <span className="cal-chip-time">{meeting.start}</span>
      <span className="cal-chip-text">{meeting.title}</span>
    </button>
  )
}

export function PlanChip({ slot, onOpen }: { slot: PlanSlot; onOpen: (slot: PlanSlot) => void }) {
  return (
    <button type="button" className={cn("cal-chip cal-chip-plan", slot.done && "is-done")} onClick={(event) => { event.stopPropagation(); onOpen(slot) }} title={`Из планирования: ${slot.title}, ${slot.start} – ${slot.end}`}>
      {slot.done && <Check aria-hidden="true" />}
      <span className="cal-chip-time">{slot.start}</span>
      <span className="cal-chip-text">{slot.title}</span>
    </button>
  )
}

export function BusyAvatar({ employee }: { employee: CalendarEmployee }) {
  return <EmployeeAvatar employeeId={employee.id} fullName={employee.fullName} photoVersion={employee.photoVersion} size="xs" className="cal-busy-avatar" />
}

// Another employee's task or meeting: only the kind (by color), the time and who is busy. Never the content.
export function BusyChip({ block }: { block: BusyBlock }) {
  const time = block.start ?? ""
  return (
    <div className={cn("cal-chip cal-busy-chip", block.kind === "task" ? "cal-chip-task" : "cal-chip-meeting")} role="img" aria-label={busyLabel(block)} title={busyLabel(block)}>
      <BusyAvatar employee={block.employee} />
      <span className="cal-chip-text">{BUSY_LABEL}</span>
      {time && <span className="cal-chip-time">{time}</span>}
    </div>
  )
}

export function OverflowPopover({
  day,
  hidden,
  tasks,
  meetings,
  plans = [],
  busy = [],
  onOpenTask,
  onOpenMeeting,
  onOpenPlan,
}: {
  day: Date
  hidden: number
  tasks: TaskRow[]
  meetings: Meeting[]
  plans?: PlanSlot[]
  busy?: BusyBlock[]
  onOpenTask: (row: TaskRow) => void
  onOpenMeeting: (meeting: Meeting) => void
  onOpenPlan?: (slot: PlanSlot) => void
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" className="cal-more" onClick={(event) => event.stopPropagation()} aria-label={`Ещё событий: ${hidden}`}>+{hidden} ещё</button>
      </PopoverTrigger>
      <PopoverContent align="start" className="cal-overflow-popover" onClick={(event) => event.stopPropagation()}>
        <p className="cal-overflow-title">{formatFullDay(day)}</p>
        <div className="cal-overflow-list">
          {tasks.map((row) => <TaskChip key={row.key} row={row} onOpen={onOpenTask} />)}
          {meetings.map((meeting) => <MeetingChip key={meeting.id} meeting={meeting} onOpen={onOpenMeeting} />)}
          {onOpenPlan && plans.map((slot) => <PlanChip key={slot.id} slot={slot} onOpen={onOpenPlan} />)}
          {busy.map((block) => <BusyChip key={block.key} block={block} />)}
        </div>
      </PopoverContent>
    </Popover>
  )
}
