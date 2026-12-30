"use client"

import { useEffect, useMemo, useState } from "react"
import useSWR from "swr"
import { ListTodo, Users } from "lucide-react"
import { toast } from "sonner"
import { getAllTasks } from "@/app/actions/tasks"
import type { Lead } from "@/components/lead-card"
import { TaskCreateDialog } from "@/components/lead-detail/task-create-dialog"
import { OccurrenceDialog } from "@/components/tasks/occurrence-dialog"
import "@/components/tasks/task-occurrences.css"
import { TaskDetailDialog } from "@/components/tasks/task-detail-dialog"
import { getCalendarEmployees, getEmployeeAvailability } from "@/app/actions/calendar-availability"
import type { AvailabilityStatus } from "@/components/calendar/calendar-employees-picker"
import { toBusyBlocks, visibleRange } from "@/lib/calendar-availability"
import { CalendarMonthGrid } from "@/components/calendar/calendar-month-grid"
import { CalendarSidebar } from "@/components/calendar/calendar-sidebar"
import { CalendarTimeGrid } from "@/components/calendar/calendar-time-grid"
import { CalendarToolbar } from "@/components/calendar/calendar-toolbar"
import { MeetingDetailsDialog, MeetingFormDialog, type MeetingDraft } from "@/components/calendar/meeting-dialog"
import { PlanSlotDialog } from "@/components/calendar/plan-slot-dialog"
import { usePlanningStore } from "@/components/planning/use-planning-store"
import { planSlots, type PlanSlot } from "@/lib/planning/calendar-sync"
import {
  addDays,
  daysForView,
  isSameDay,
  monthGridDays,
  periodTitle,
  PROTOTYPE_TODAY,
  seedMeetings,
  shiftSelected,
  timeOfMinutes,
  minutesOf,
  toIsoDay,
  type CalendarView,
  type Meeting,
} from "@/lib/calendar"
import { CURRENT_EMPLOYEE } from "@/lib/lead-details"
import { regularRow, parseDay, type TaskRow } from "@/lib/task-list"
import { seedSubtasks, type Subtask } from "@/lib/task-subtasks"
import { seedComments, type TaskWorkspaceData } from "@/lib/task-workspace"
import "@/components/calendar/calendar-page.css"

type QuickCreate = { day: Date; x: number; y: number }

const emptyDraft = (day: Date, start = "10:00", participants: string[] = []): MeetingDraft => ({
  title: "",
  date: toIsoDay(day),
  start,
  end: timeOfMinutes(minutesOf(start) + 60),
  participants,
  location: "",
  description: "",
})

export function CalendarPage({
  leads,
  onOpenLead,
  onOpenDeal,
  onLeadUpdated,
}: {
  leads: Lead[]
  onOpenLead: (leadId: string) => void
  onOpenDeal: (dealId: string) => void
  onLeadUpdated: (lead: Lead) => void
}) {
  const [selected, setSelected] = useState(PROTOTYPE_TODAY)
  const [miniMonth, setMiniMonth] = useState(PROTOTYPE_TODAY)
  const [view, setView] = useState<CalendarView>("week")
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [showTasks, setShowTasks] = useState(true)
  const [showMeetings, setShowMeetings] = useState(true)
  const [showPlans, setShowPlans] = useState(true)
  const [openedPlan, setOpenedPlan] = useState<PlanSlot | null>(null)
  const [selectedEmployeeIds, setSelectedEmployeeIds] = useState<number[]>([])
  const [meetings, setMeetings] = useState<Meeting[]>(seedMeetings)
  const [meetingForm, setMeetingForm] = useState<MeetingDraft | null>(null)
  const [openedMeetingId, setOpenedMeetingId] = useState<string | null>(null)
  const [quickCreate, setQuickCreate] = useState<QuickCreate | null>(null)
  const [createTaskOpen, setCreateTaskOpen] = useState(false)
  const [openedTaskId, setOpenedTaskId] = useState<number | null>(null)
  const [openedSeries, setOpenedSeries] = useState<{ row: TaskRow; date?: string } | null>(null)
  const [subtaskOverrides, setSubtaskOverrides] = useState<Record<string, Subtask[]>>({})
  const [workspaceData, setWorkspaceData] = useState<Record<number, TaskWorkspaceData>>({})

  // Same SWR key as the «Задачи» section: both screens read and refresh one shared task dataset.
  const { data: items, mutate } = useSWR("all-tasks", () => getAllTasks())
  const taskRows = useMemo(() => (items ?? []).map(regularRow).filter((row) => row.recurrence || parseDay(row.dueDate) !== null), [items])
  const storageLead = leads.find((lead) => !lead.id.startsWith("INT-"))

  const days = daysForView(view, selected)
  const rangeDays = view === "month" ? monthGridDays(selected) : days
  const { from, to } = visibleRange(rangeDays)

  const { data: employeesResult, error: employeesFailed, isLoading: employeesLoading, mutate: reloadEmployees } = useSWR("calendar-employees", () => getCalendarEmployees())
  const employees = useMemo(() => (employeesResult?.ok ? employeesResult.employees : []), [employeesResult])
  const employeesById = useMemo(() => new Map(employees.map((employee) => [employee.id, employee])), [employees])
  // Ids that no longer resolve to an active, viewable employee are dropped so a stale selection never requests their data.
  const activeIds = useMemo(() => (employeesResult?.ok ? selectedEmployeeIds.filter((id) => employeesById.has(id)) : []), [employeesResult, selectedEmployeeIds, employeesById])
  const idsKey = [...activeIds].sort((a, b) => a - b).join(",")
  const { data: availability, error: availabilityFailed, isLoading: availabilityLoading, mutate: reloadAvailability } = useSWR(
    activeIds.length > 0 ? ["calendar-availability", idsKey, from, to] : null,
    () => getEmployeeAvailability({ employeeIds: activeIds, from, to }),
    { keepPreviousData: true },
  )
  const busy = useMemo(() => (availability?.ok ? toBusyBlocks(availability.slots, employeesById) : []), [availability, employeesById])
  const availabilityStatus: AvailabilityStatus =
    activeIds.length === 0 ? "idle"
    : availabilityFailed || (availability && !availability.ok) || employeesFailed || (employeesResult && !employeesResult.ok) ? "error"
    : availabilityLoading || !availability ? "loading"
    : busy.length === 0 ? "empty"
    : "ready"

  // A new meeting or task always includes its author, plus every employee currently selected in the filter.
  const filteredNames = useMemo(() => activeIds.flatMap((id) => employeesById.get(id)?.fullName ?? []), [activeIds, employeesById])
  const defaultParticipants = useMemo(() => [...new Set([CURRENT_EMPLOYEE, ...filteredNames])], [filteredNames])
  const defaultTaskPeople = useMemo(() => {
    if (filteredNames.length === 0) return undefined
    const [executor, ...coExecutors] = filteredNames
    return { executor, coExecutors, observers: filteredNames.includes(CURRENT_EMPLOYEE) ? [] : [CURRENT_EMPLOYEE] }
  }, [filteredNames])

  // While employees are selected the calendar shows only their schedule: the current user's own tasks and meetings are hidden.
  const viewingEmployees = activeIds.length > 0
  const visibleTasks = useMemo(() => (viewingEmployees ? [] : taskRows), [viewingEmployees, taskRows])
  const visibleMeetings = useMemo(() => (viewingEmployees ? [] : meetings), [viewingEmployees, meetings])

  // Every task in «Планирование» books a slot on its day; slots flow around meetings and follow any plan change.
  const { entries: planEntries, weekMeta: planWeekMeta, metaOf: planMetaOf } = usePlanningStore()
  const planSlotList = useMemo(() => {
    const draftWeeks = new Set(planEntries.map((entry) => entry.weekKey).filter((weekKey) => planMetaOf(weekKey).state === "draft"))
    return planSlots(planEntries, meetings, draftWeeks)
    // planMetaOf is recreated each render; planWeekMeta is the state it reads from.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [planEntries, planWeekMeta, meetings])
  const visiblePlans = useMemo(() => (viewingEmployees ? [] : planSlotList), [viewingEmployees, planSlotList])

  const goTo = (date: Date) => {
    setSelected(date)
    setMiniMonth(date)
  }
  const changeView = (next: CalendarView) => setView(next)

  useEffect(() => {
    if (!quickCreate) return
    const close = () => setQuickCreate(null)
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") close() }
    window.addEventListener("pointerdown", close)
    window.addEventListener("keydown", onKey)
    window.addEventListener("resize", close)
    return () => {
      window.removeEventListener("pointerdown", close)
      window.removeEventListener("keydown", onKey)
      window.removeEventListener("resize", close)
    }
  }, [quickCreate])

  const openedMeeting = meetings.find((meeting) => meeting.id === openedMeetingId) ?? null
  const openedItem = useMemo(() => (items ?? []).find((item) => item.id === openedTaskId) ?? null, [items, openedTaskId])
  const openedWorkspace = useMemo(() => {
    if (!openedItem) return null
    const creator = regularRow(openedItem).creator
    const seed: TaskWorkspaceData = { results: [], comments: seedComments(openedItem.id, creator, openedItem.executor, openedItem.createdAt) }
    const relatedTasks = (openedItem.meta.linkedTaskIds ?? []).flatMap((id) => {
      const task = (items ?? []).find((entry) => entry.id === id)
      return task ? [{ id, title: task.title }] : []
    })
    return { seed, relatedTasks, data: workspaceData[openedItem.id] ?? seed }
  }, [openedItem, items, workspaceData])

  const subtasksOf = (key: string) => subtaskOverrides[key] ?? seedSubtasks(key)
  const patchWorkspace = (taskId: number, seed: TaskWorkspaceData, patch: (data: TaskWorkspaceData) => TaskWorkspaceData) =>
    setWorkspaceData((current) => ({ ...current, [taskId]: patch(current[taskId] ?? seed) }))

  const saveMeeting = (draft: MeetingDraft) => {
    const saved: Meeting = { ...draft, id: draft.id ?? `m-${Date.now()}` }
    setMeetings((current) => (draft.id ? current.map((meeting) => (meeting.id === draft.id ? saved : meeting)) : [...current, saved]))
    setMeetingForm(null)
    const day = parseDay(saved.date)
    if (day) {
      const visible = view === "month" ? day.getMonth() === selected.getMonth() && day.getFullYear() === selected.getFullYear() : daysForView(view, selected).some((item) => isSameDay(item, day))
      if (!visible) goTo(day)
    }
    setShowMeetings(true)
    toast.success(draft.id ? "Встреча обновлена" : "Встреча создана")
  }

  const deleteMeeting = (id: string) => {
    setMeetings((current) => current.filter((meeting) => meeting.id !== id))
    setOpenedMeetingId(null)
    toast.success("Встреча удалена")
  }

  const editOpenedMeeting = () => {
    if (!openedMeeting) return
    setMeetingForm({ ...openedMeeting })
    setOpenedMeetingId(null)
  }

  const openTask = (row: TaskRow) => {
    if (row.recurrence) setOpenedSeries({ row, date: row.occurrenceDate })
    else if (typeof row.id === "number") setOpenedTaskId(row.id)
  }

  return (
    <section className="cal-page" aria-label="Календарь">
      {sidebarOpen && (
        <CalendarSidebar
          month={miniMonth}
          selected={selected}
          showTasks={showTasks}
          showMeetings={showMeetings}
          showPlans={showPlans}
          canCreateTask={Boolean(storageLead)}
          onMonthChange={setMiniMonth}
          onSelect={goTo}
          onShowTasks={setShowTasks}
          onShowMeetings={setShowMeetings}
          onShowPlans={setShowPlans}
          onCreateTask={() => setCreateTaskOpen(true)}
          onCreateMeeting={() => setMeetingForm(emptyDraft(selected, "10:00", defaultParticipants))}
          people={{
            employees,
            employeesLoading,
            employeesError: Boolean(employeesFailed) || (employeesResult !== undefined && !employeesResult.ok),
            selectedIds: activeIds,
            status: availabilityStatus,
            onChange: setSelectedEmployeeIds,
            onRetry: () => { void reloadEmployees(); void reloadAvailability() },
          }}
        />
      )}

      <div className="cal-main">
        <CalendarToolbar
          title={periodTitle(view, selected)}
          view={view}
          sidebarOpen={sidebarOpen}
          onToggleSidebar={() => setSidebarOpen((value) => !value)}
          onToday={() => goTo(PROTOTYPE_TODAY)}
          onPrevious={() => goTo(shiftSelected(view, selected, -1))}
          onNext={() => goTo(shiftSelected(view, selected, 1))}
          onViewChange={changeView}
        />

        <div className="cal-surface">
          {view === "month" ? (
            <CalendarMonthGrid
              selected={selected}
              tasks={visibleTasks}
              meetings={visibleMeetings}
              plans={visiblePlans}
              busy={busy}
              showTasks={showTasks}
              showMeetings={showMeetings}
              showPlans={showPlans}
              onSelectDay={setSelected}
              onOpenTask={openTask}
              onOpenMeeting={(meeting) => setOpenedMeetingId(meeting.id)}
              onOpenPlan={setOpenedPlan}
              onQuickCreate={(day, point) => setQuickCreate({ day, ...point })}
            />
          ) : (
            <CalendarTimeGrid
              key={view}
              days={days}
              selected={selected}
              tasks={visibleTasks}
              meetings={visibleMeetings}
              plans={visiblePlans}
              busy={busy}
              showTasks={showTasks}
              showMeetings={showMeetings}
              showPlans={showPlans}
              onSelectDay={setSelected}
              onOpenTask={openTask}
              onOpenMeeting={(meeting) => setOpenedMeetingId(meeting.id)}
              onOpenPlan={setOpenedPlan}
              onCreateAt={(day, time) => setMeetingForm(emptyDraft(day, time, defaultParticipants))}
            />
          )}
        </div>
      </div>

      {quickCreate && (
        <div
          className="cal-quick-menu"
          role="menu"
          style={{ left: Math.min(quickCreate.x, window.innerWidth - 190), top: Math.min(quickCreate.y, window.innerHeight - 110) }}
          onPointerDown={(event) => event.stopPropagation()}
        >
          <p>{quickCreate.day.toLocaleDateString("ru-RU", { day: "numeric", month: "long" })}</p>
          <button type="button" role="menuitem" disabled={!storageLead} onClick={() => { setQuickCreate(null); setCreateTaskOpen(true) }}><ListTodo aria-hidden="true" />Задача</button>
          <button type="button" role="menuitem" onClick={() => { setMeetingForm(emptyDraft(quickCreate.day, "10:00", defaultParticipants)); setQuickCreate(null) }}><Users aria-hidden="true" />Встреча</button>
        </div>
      )}

      {meetingForm && <MeetingFormDialog key={meetingForm.id ?? "new"} draft={meetingForm} onClose={() => setMeetingForm(null)} onSave={saveMeeting} />}
      {openedPlan && <PlanSlotDialog slot={openedPlan} onClose={() => setOpenedPlan(null)} />}
      {openedMeeting && <MeetingDetailsDialog meeting={openedMeeting} onClose={() => setOpenedMeetingId(null)} onEdit={editOpenedMeeting} onDelete={() => deleteMeeting(openedMeeting.id)} />}

      {createTaskOpen && storageLead && (
        <TaskCreateDialog
          lead={storageLead}
          open
          standalone
          defaultPeople={defaultTaskPeople}
          onOpenChange={(open) => { if (!open) setCreateTaskOpen(false) }}
          onLeadUpdated={onLeadUpdated}
          onCreated={() => { setShowTasks(true); void mutate() }}
        />
      )}

      {openedSeries && (
        <OccurrenceDialog
          key={`${openedSeries.row.key}@${openedSeries.date ?? ""}`}
          row={openedSeries.row}
          initialDate={openedSeries.date}
          onClose={() => setOpenedSeries(null)}
          onOpenEntity={(entity) => { setOpenedSeries(null); if (entity.kind === "lead") onOpenLead(entity.id); else onOpenDeal(entity.id) }}
        />
      )}
      {openedItem && openedWorkspace && (
        <TaskDetailDialog
          key={openedItem.id}
          item={openedItem}
          subtasks={subtasksOf(`task-${openedItem.id}`)}
          relatedTasks={openedWorkspace.relatedTasks}
          results={openedWorkspace.data.results}
          comments={openedWorkspace.data.comments}
          onToggleSubtask={(subtaskId) => setSubtaskOverrides((current) => ({ ...current, [`task-${openedItem.id}`]: (current[`task-${openedItem.id}`] ?? seedSubtasks(`task-${openedItem.id}`)).map((item) => (item.id === subtaskId ? { ...item, done: !item.done } : item)) }))}
          onAddResult={(result) => patchWorkspace(openedItem.id, openedWorkspace.seed, (data) => ({ ...data, results: [...data.results, result] }))}
          onAddComment={(comment) => patchWorkspace(openedItem.id, openedWorkspace.seed, (data) => ({ ...data, comments: [...data.comments, comment] }))}
          onOpenTask={(id) => setOpenedTaskId(id)}
          onOpenChange={(open) => { if (!open) setOpenedTaskId(null) }}
          onOpenEntity={(entity) => { setOpenedTaskId(null); if (entity.kind === "lead") onOpenLead(entity.id); else onOpenDeal(entity.id) }}
          onChanged={(lead) => { onLeadUpdated(lead); void mutate() }}
        />
      )}
    </section>
  )
}
