"use server"

import { getAllTasks } from "@/app/actions/tasks"
import { getOrgData } from "@/app/actions/org-structure"
import { getEmployeeProfiles } from "@/app/actions/org-profiles"
import {
  MAX_AVAILABILITY_DAYS,
  MAX_AVAILABILITY_EMPLOYEES,
  type AvailabilityResult,
  type AvailabilitySlot,
  type CalendarEmployeesResult,
} from "@/lib/calendar-availability"
import { addDays, seedMeetings, toIsoDay } from "@/lib/calendar"
import { isCompleted, occursOn, parseDay } from "@/lib/task-list"
import { getOrgActor } from "@/lib/org/permissions"
import { sameEmployee } from "@/lib/org/task-units"

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/

// Active employees the current user may look up. The current user is excluded: their own calendar is always shown in full.
export async function getCalendarEmployees(): Promise<CalendarEmployeesResult> {
  try {
    const actor = await getOrgActor()
    if (!actor.canView) return { ok: false, error: "Недостаточно прав для просмотра календарей сотрудников" }
    const [{ snapshot }, profiles] = await Promise.all([getOrgData(), getEmployeeProfiles()])
    const photos = new Map(profiles.map((profile) => [profile.employeeId, profile.photoVersion]))
    const employees = snapshot.employees
      .filter((employee) => employee.status === "active" && employee.fullName !== actor.name)
      .map((employee) => ({ id: employee.id, fullName: employee.fullName, photoVersion: photos.get(employee.id) ?? null }))
      .sort((a, b) => a.fullName.localeCompare(b.fullName, "ru"))
    return { ok: true, employees }
  } catch (error) {
    console.error("Calendar employees failed:", error)
    return { ok: false, error: "Не удалось загрузить список сотрудников" }
  }
}

const timeOf = (value: string) => /T(\d{2}:\d{2})/.exec(value)?.[1]

// Privacy boundary: this is the only place that reads other employees' tasks and meetings for the calendar.
// It returns type, date, time range and employee id, and nothing else, so titles, descriptions, companies,
// deals, comments and attachments never leave the server.
export async function getEmployeeAvailability(input: { employeeIds: number[]; from: string; to: string }): Promise<AvailabilityResult> {
  try {
    const actor = await getOrgActor()
    if (!actor.canView) return { ok: false, error: "Недостаточно прав для просмотра календарей сотрудников" }

    const ids = [...new Set(input.employeeIds)].filter((id) => Number.isInteger(id) && id > 0)
    if (ids.length === 0) return { ok: true, slots: [] }
    if (ids.length > MAX_AVAILABILITY_EMPLOYEES) return { ok: false, error: "Выбрано слишком много сотрудников" }
    if (!ISO_DAY.test(input.from) || !ISO_DAY.test(input.to)) return { ok: false, error: "Некорректный период" }
    const from = parseDay(input.from)
    const to = parseDay(input.to)
    if (!from || !to || to < from) return { ok: false, error: "Некорректный период" }
    const days = Math.round((to.getTime() - from.getTime()) / 86_400_000) + 1
    if (days > MAX_AVAILABILITY_DAYS) return { ok: false, error: "Слишком большой период" }

    const [{ snapshot }, tasks] = await Promise.all([getOrgData(), getAllTasks()])
    const requested = new Set(ids)
    const candidates = snapshot.employees.filter((employee) => employee.status === "active" && employee.fullName !== actor.name && requested.has(employee.id))
    // Tasks and meetings store "Имя Фамилия", the org stores "Фамилия Имя Отчество".
    const employeeIdOf = (name: string) => candidates.find((employee) => sameEmployee(name, employee.fullName))?.id

    const slots: AvailabilitySlot[] = []
    const period = Array.from({ length: days }, (_, index) => addDays(from, index))

    for (const task of tasks) {
      if (isCompleted(task.status)) continue
      const owners = new Set<number>()
      for (const name of [task.executor, ...(task.meta.coExecutors ?? [])]) {
        const id = employeeIdOf(name)
        if (id !== undefined) owners.add(id)
      }
      if (owners.size === 0) continue
      const recurrence = task.meta.recurrence?.enabled ? task.meta.recurrence : null
      const dueDays = recurrence ? period.filter((day) => occursOn(recurrence, day)).map(toIsoDay) : period.map(toIsoDay).filter((iso) => iso === task.dueDate.slice(0, 10))
      const time = timeOf(task.dueDate)
      const clock = time && time !== "00:00" ? time : null
      for (const employeeId of owners) {
        for (const date of dueDays) slots.push({ employeeId, kind: "task", date, start: clock, end: clock })
      }
    }

    const fromIso = toIsoDay(from)
    const toIso = toIsoDay(to)
    for (const meeting of seedMeetings) {
      if (meeting.date < fromIso || meeting.date > toIso) continue
      const attendees = new Set<number>()
      for (const name of meeting.participants) {
        const employeeId = employeeIdOf(name)
        if (employeeId !== undefined) attendees.add(employeeId)
      }
      for (const employeeId of attendees) slots.push({ employeeId, kind: "meeting", date: meeting.date, start: meeting.start, end: meeting.end })
    }

    return { ok: true, slots }
  } catch (error) {
    console.error("Employee availability failed:", error)
    return { ok: false, error: "Не удалось загрузить календари сотрудников" }
  }
}
