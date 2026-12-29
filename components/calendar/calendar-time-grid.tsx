"use client"

import { useEffect, useRef } from "react"
import { DAY_START_HOUR, HOUR_HEIGHT, isSameDay, layoutMeetings, meetingsOnDay, minutesOf, PROTOTYPE_TODAY, tasksOnDay, timeOfMinutes, weekdayShortNames, type Meeting } from "@/lib/calendar"
import { planSlotsOnDay, type PlanSlot } from "@/lib/planning/calendar-sync"
import type { TaskRow } from "@/lib/task-list"
import { cn } from "@/lib/utils"
import { BusyAvatar, BusyChip, OverflowPopover, TaskChip } from "@/components/calendar/calendar-events"
import { BUSY_LABEL, busyLabel, busyOnDay, busyRange, timedBusy, type BusyBlock } from "@/lib/calendar-availability"

const MAX_ALL_DAY_TASKS = 3
const hours = Array.from({ length: 24 }, (_, hour) => hour)

type TimedBusy = BusyBlock & { start: string; end: string }
type TimedItem =
  | { type: "own"; meeting: Meeting; start: string; end: string }
  | { type: "plan"; slot: PlanSlot; start: string; end: string }
  | { type: "busy"; block: TimedBusy; start: string; end: string }

export function CalendarTimeGrid({
  days,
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
  onCreateAt,
}: {
  days: Date[]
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
  onCreateAt: (day: Date, time: string) => void
}) {
  const scrollRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = DAY_START_HOUR * HOUR_HEIGHT - 8
  }, [])

  const columns = { gridTemplateColumns: `56px repeat(${days.length}, minmax(0, 1fr))` }
  const dayTasks = days.map((day) => (showTasks ? tasksOnDay(tasks, day) : []))
  const dayBusyTasks = days.map((day) => (showTasks ? busyOnDay(busy, day, "task") : []))
  const visibleKind = (block: BusyBlock) => (block.kind === "task" ? showTasks : showMeetings)

  return (
    <div className="cal-time-grid">
      <div className="cal-sticky">
        <div className="cal-day-heads" style={columns}>
          <span aria-hidden="true" />
          {days.map((day) => (
            <button key={day.toISOString()} type="button" className={cn("cal-day-head", isSameDay(day, selected) && "is-selected", isSameDay(day, PROTOTYPE_TODAY) && "is-today")} onClick={() => onSelectDay(day)}>
              <span className="cal-day-name">{weekdayShortNames[(day.getDay() + 6) % 7]}</span>
              <span className="cal-day-number">{day.getDate()}</span>
            </button>
          ))}
        </div>
        {showTasks && (
          <div className="cal-all-day" style={columns}>
            <span className="cal-all-day-label">Задачи</span>
            {days.map((day, index) => {
              const list = dayTasks[index]
              const busyList = dayBusyTasks[index]
              const limit = list.length + busyList.length > MAX_ALL_DAY_TASKS ? MAX_ALL_DAY_TASKS - 1 : MAX_ALL_DAY_TASKS
              const visible = list.slice(0, limit)
              const visibleBusy = busyList.slice(0, limit - visible.length)
              const hidden = list.length + busyList.length - visible.length - visibleBusy.length
              return (
                <div key={day.toISOString()} className={cn("cal-all-day-cell", isSameDay(day, selected) && "is-selected")}>
                  {visible.map((row) => <TaskChip key={row.key} row={row} onOpen={onOpenTask} />)}
                  {visibleBusy.map((block) => <BusyChip key={block.key} block={block} />)}
                  {hidden > 0 && <OverflowPopover day={day} hidden={hidden} tasks={list} meetings={[]} busy={busyList} onOpenTask={onOpenTask} onOpenMeeting={onOpenMeeting} />}
                </div>
              )
            })}
          </div>
        )}
      </div>

      <div className="cal-scroll" ref={scrollRef}>
      <div className="cal-body" style={columns}>
        <div className="cal-hours" aria-hidden="true">
          {hours.map((hour) => <span key={hour} style={{ height: HOUR_HEIGHT }}>{hour === 0 ? "" : `${String(hour).padStart(2, "0")}:00`}</span>)}
        </div>
        {days.map((day) => {
          const ownItems: TimedItem[] = showMeetings ? meetingsOnDay(meetings, day).map((meeting) => ({ type: "own", meeting, start: meeting.start, end: meeting.end })) : []
          const planItems: TimedItem[] = showPlans ? planSlotsOnDay(plans, day).map((slot) => ({ type: "plan", slot, start: slot.start, end: slot.end })) : []
          const busyItems: TimedItem[] = timedBusy(busyOnDay(busy, day)).filter(visibleKind).map((block) => ({ type: "busy", block, start: block.start, end: block.end }))
          const positioned = layoutMeetings([...ownItems, ...planItems, ...busyItems])
          return (
            <div
              key={day.toISOString()}
              className={cn("cal-day-column", isSameDay(day, selected) && "is-selected")}
              style={{ height: HOUR_HEIGHT * 24 }}
              role="button"
              tabIndex={0}
              aria-label={`Создать встречу: ${day.toLocaleDateString("ru-RU", { day: "numeric", month: "long" })}`}
              onClick={(event) => {
                const rect = event.currentTarget.getBoundingClientRect()
                const minutes = Math.floor((((event.clientY - rect.top) / HOUR_HEIGHT) * 60) / 30) * 30
                onCreateAt(day, timeOfMinutes(minutes))
              }}
              onKeyDown={(event) => { if (event.key === "Enter" && event.target === event.currentTarget) onCreateAt(day, timeOfMinutes(DAY_START_HOUR * 60)) }}
            >
              {positioned.map(({ meeting: item, column, columns: total }) => {
                const start = minutesOf(item.start)
                const duration = Math.max(minutesOf(item.end) - start, 15)
                const height = (duration / 60) * HOUR_HEIGHT - 2
                const placement = { top: (start / 60) * HOUR_HEIGHT + 1, height, left: `calc(${(column / total) * 100}% + 2px)`, width: `calc(${100 / total}% - 4px)` }
                if (item.type === "busy") {
                  const { block } = item
                  return (
                    <div key={block.key} className={cn("cal-busy-block", block.kind === "task" ? "is-task" : "is-meeting", height < 36 && "is-compact")} style={placement} role="img" aria-label={busyLabel(block)} title={busyLabel(block)}>
                      <BusyAvatar employee={block.employee} />
                      <span className="cal-busy-text">
                        <span className="cal-meeting-title">{BUSY_LABEL}</span>
                        <span className="cal-meeting-time">{busyRange(block)}</span>
                      </span>
                    </div>
                  )
                }
                if (item.type === "plan") {
                  const { slot } = item
                  return (
                    <button
                      key={slot.id}
                      type="button"
                      className={cn("cal-meeting cal-plan", height < 36 && "is-compact", slot.done && "is-done", slot.draft && "is-draft")}
                      style={placement}
                      onClick={(event) => { event.stopPropagation(); onOpenPlan(slot) }}
                      title={`Из планирования: ${slot.title}, ${slot.start} – ${slot.end}`}
                    >
                      <span className="cal-meeting-title">{slot.title}</span>
                      <span className="cal-meeting-time">{slot.start} – {slot.end}</span>
                    </button>
                  )
                }
                const { meeting } = item
                return (
                  <button
                    key={meeting.id}
                    type="button"
                    className={cn("cal-meeting", height < 36 && "is-compact")}
                    style={{ top: (start / 60) * HOUR_HEIGHT + 1, height, left: `calc(${(column / total) * 100}% + 2px)`, width: `calc(${100 / total}% - 4px)` }}
                    onClick={(event) => { event.stopPropagation(); onOpenMeeting(meeting) }}
                    title={`${meeting.title}, ${meeting.start} – ${meeting.end}`}
                  >
                    <span className="cal-meeting-title">{meeting.title}</span>
                    <span className="cal-meeting-time">{meeting.start} – {meeting.end}</span>
                  </button>
                )
              })}
            </div>
          )
        })}
      </div>
      </div>
    </div>
  )
}
