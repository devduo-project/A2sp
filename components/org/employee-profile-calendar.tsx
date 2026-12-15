"use client"

import { useMemo, useState } from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { cn } from "@/lib/utils"
import {
  PROTOTYPE_TODAY,
  formatFullDay,
  isSameDay,
  meetingsOnDay,
  monthGridDays,
  periodTitle,
  seedMeetings,
  shiftSelected,
  tasksOnDay,
  weekdayShortNames,
  type Meeting,
} from "@/lib/calendar"
import { sameEmployee } from "@/lib/org/task-units"
import { parseDay } from "@/lib/task-list"
import { rolesInTask, useEmployeeTaskRows } from "@/components/org/employee-profile-tasks"

type Props = {
  fullName: string
  onOpenTask: (taskId: number) => void
}

const MAX_CHIPS = 3

export function EmployeeProfileCalendar({ fullName, onOpenTask }: Props) {
  const { rows, isLoading } = useEmployeeTaskRows()
  const [selected, setSelected] = useState(PROTOTYPE_TODAY)
  const [meeting, setMeeting] = useState<Meeting | null>(null)

  const tasks = useMemo(() => rows.filter((row) => { const roles = rolesInTask(row, fullName); return roles.includes("executor") || roles.includes("coExecutor") }), [rows, fullName])
  const meetings = useMemo(() => seedMeetings.filter((item) => item.participants.some((name) => sameEmployee(name, fullName))), [fullName])
  const days = monthGridDays(selected)

  return (
    <section className="emp-tab" aria-label="Календарь сотрудника">
      <div className="emp-toolbar">
        <div className="emp-cal-nav">
          <Button variant="outline" size="icon" aria-label="Предыдущий месяц" onClick={() => setSelected(shiftSelected("month", selected, -1))}><ChevronLeft /></Button>
          <h3 aria-live="polite">{periodTitle("month", selected)}</h3>
          <Button variant="outline" size="icon" aria-label="Следующий месяц" onClick={() => setSelected(shiftSelected("month", selected, 1))}><ChevronRight /></Button>
        </div>
        <Button variant="ghost" size="sm" onClick={() => setSelected(PROTOTYPE_TODAY)}>Сегодня</Button>
      </div>
      {isLoading ? <p className="org-muted org-small">Загрузка задач…</p> : null}
      <div className="emp-cal" role="grid" aria-label="Месяц">
        <div className="emp-cal-head" role="row">
          {weekdayShortNames.map((name) => <span key={name} role="columnheader">{name}</span>)}
        </div>
        <div className="emp-cal-body">
          {days.map((day) => {
            const dayTasks = tasksOnDay(tasks, day).filter((row) => parseDay(row.dueDate) !== null || row.recurrence)
            const dayMeetings = meetingsOnDay(meetings, day)
            const entries = [
              ...dayMeetings.map((item) => ({ key: item.id, label: `${item.start} ${item.title}`, kind: "meeting" as const, open: () => setMeeting(item) })),
              ...dayTasks.map((row) => ({ key: row.key, label: row.title, kind: "task" as const, open: () => onOpenTask(row.id as number) })),
            ]
            const outside = day.getMonth() !== selected.getMonth()
            return (
              <div key={day.toISOString()} role="gridcell" className={cn("emp-cal-day", outside && "is-outside", isSameDay(day, PROTOTYPE_TODAY) && "is-today")}>
                <span className="emp-cal-num">{day.getDate()}</span>
                {entries.slice(0, MAX_CHIPS).map((entry) => (
                  <button key={entry.key} type="button" className={cn("emp-chip", entry.kind === "meeting" && "is-meeting")} title={entry.label} onClick={entry.open}>{entry.label}</button>
                ))}
                {entries.length > MAX_CHIPS ? <span className="emp-cal-more">Ещё {entries.length - MAX_CHIPS}</span> : null}
              </div>
            )
          })}
        </div>
      </div>
      <p className="org-muted org-small">Показаны задачи, где сотрудник исполнитель или соисполнитель, и встречи с его участием.</p>

      <Dialog open={meeting !== null} onOpenChange={(open) => !open && setMeeting(null)}>
        <DialogContent>
          {meeting ? (
            <>
              <DialogHeader>
                <DialogTitle>{meeting.title}</DialogTitle>
                <DialogDescription>{formatFullDay(parseDay(meeting.date) ?? PROTOTYPE_TODAY)}, {meeting.start}–{meeting.end}</DialogDescription>
              </DialogHeader>
              <dl className="emp-rows">
                {meeting.location ? <div className="emp-row"><dt>Место</dt><dd>{meeting.location}</dd></div> : null}
                <div className="emp-row"><dt>Участники</dt><dd>{meeting.participants.join(", ")}</dd></div>
                {meeting.description ? <div className="emp-row"><dt>Описание</dt><dd>{meeting.description}</dd></div> : null}
              </dl>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </section>
  )
}
