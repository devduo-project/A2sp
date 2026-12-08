"use client"

import { Check } from "lucide-react"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { formatFullDay, type Meeting } from "@/lib/calendar"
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

export function OverflowPopover({
  day,
  hidden,
  tasks,
  meetings,
  onOpenTask,
  onOpenMeeting,
}: {
  day: Date
  hidden: number
  tasks: TaskRow[]
  meetings: Meeting[]
  onOpenTask: (row: TaskRow) => void
  onOpenMeeting: (meeting: Meeting) => void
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
        </div>
      </PopoverContent>
    </Popover>
  )
}
