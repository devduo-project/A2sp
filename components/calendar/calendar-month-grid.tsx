"use client"

import { isSameDay, meetingsOnDay, monthGridDays, PROTOTYPE_TODAY, tasksOnDay, weekdayShortNames, type Meeting } from "@/lib/calendar"
import type { TaskRow } from "@/lib/task-list"
import { cn } from "@/lib/utils"
import { BusyChip, MeetingChip, OverflowPopover, PlanChip, TaskChip } from "@/components/calendar/calendar-events"
import { planSlotsOnDay, type PlanSlot } from "@/lib/planning/calendar-sync"
import { busyOnDay, type BusyBlock } from "@/lib/calendar-availability"

const MAX_VISIBLE = 3

export function CalendarMonthGrid({
  selected,
  tasks,
  meetings,
  plans,
  busy,
  showTasks,
  showMeetings,
  showPlans,
  onSelectDay,
  onOpenTask,
  onOpenMeeting,
  onOpenPlan,
  onQuickCreate,
}: {
  selected: Date
  tasks: TaskRow[]
  meetings: Meeting[]
  plans: PlanSlot[]
  busy: BusyBlock[]
  showTasks: boolean
  showMeetings: boolean
  showPlans: boolean
  onSelectDay: (day: Date) => void
  onOpenTask: (row: TaskRow) => void
  onOpenMeeting: (meeting: Meeting) => void
  onOpenPlan: (slot: PlanSlot) => void
  onQuickCreate: (day: Date, point: { x: number; y: number }) => void
}) {
  const days = monthGridDays(selected)
  const rowCount = days.length / 7

  return (
    <div className="cal-month">
      <div className="cal-month-weekdays">
        {weekdayShortNames.map((name) => <span key={name}>{name}</span>)}
      </div>
      <div className="cal-month-cells" style={{ gridTemplateRows: `repeat(${rowCount}, minmax(104px, 1fr))` }}>
        {days.map((day) => {
          const dayTasks = showTasks ? tasksOnDay(tasks, day) : []
          const dayMeetings = showMeetings ? meetingsOnDay(meetings, day) : []
          const dayBusy = busyOnDay(busy, day).filter((block) => (block.kind === "task" ? showTasks : showMeetings))
          const dayPlans = showPlans ? planSlotsOnDay(plans, day) : []
          const total = dayTasks.length + dayMeetings.length + dayPlans.length + dayBusy.length
          const visibleTasks = dayTasks.slice(0, MAX_VISIBLE)
          const visibleMeetings = dayMeetings.slice(0, Math.max(0, MAX_VISIBLE - visibleTasks.length))
          const visiblePlans = dayPlans.slice(0, Math.max(0, MAX_VISIBLE - visibleTasks.length - visibleMeetings.length))
          const visibleBusy = dayBusy.slice(0, Math.max(0, MAX_VISIBLE - visibleTasks.length - visibleMeetings.length - visiblePlans.length))
          const hidden = total - visibleTasks.length - visibleMeetings.length - visiblePlans.length - visibleBusy.length
          return (
            <div
              key={day.toISOString()}
              className={cn("cal-month-cell", day.getMonth() !== selected.getMonth() && "is-outside", isSameDay(day, selected) && "is-selected")}
              role="button"
              tabIndex={0}
              aria-label={`Создать событие: ${day.toLocaleDateString("ru-RU", { day: "numeric", month: "long" })}`}
              onClick={(event) => { onSelectDay(day); onQuickCreate(day, { x: event.clientX, y: event.clientY }) }}
              onKeyDown={(event) => {
                if (event.key !== "Enter" || event.target !== event.currentTarget) return
                const rect = event.currentTarget.getBoundingClientRect()
                onSelectDay(day)
                onQuickCreate(day, { x: rect.left + 16, y: rect.top + 32 })
              }}
            >
              <span className={cn("cal-month-number", isSameDay(day, PROTOTYPE_TODAY) && "is-today")}>{day.getDate() === 1 ? `${day.getDate()} ${day.toLocaleDateString("ru-RU", { month: "short" }).replace(".", "")}` : day.getDate()}</span>
              {visibleTasks.map((row) => <TaskChip key={row.key} row={row} onOpen={onOpenTask} />)}
              {visibleMeetings.map((meeting) => <MeetingChip key={meeting.id} meeting={meeting} onOpen={onOpenMeeting} />)}
              {visiblePlans.map((slot) => <PlanChip key={slot.id} slot={slot} onOpen={onOpenPlan} />)}
              {visibleBusy.map((block) => <BusyChip key={block.key} block={block} />)}
              {hidden > 0 && <OverflowPopover day={day} hidden={hidden} tasks={dayTasks} meetings={dayMeetings} plans={dayPlans} busy={dayBusy} onOpenTask={onOpenTask} onOpenMeeting={onOpenMeeting} onOpenPlan={onOpenPlan} />}
            </div>
          )
        })}
      </div>
    </div>
  )
}
