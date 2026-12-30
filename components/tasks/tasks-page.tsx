"use client"

import { Fragment, useEffect, useMemo, useRef, useState } from "react"
import useSWR from "swr"
import {
  Archive,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ChartGantt,
  ChevronDown,
  Columns3,
  List,
  Plus,
  Repeat,
  RotateCcw,
  Search,
} from "lucide-react"
import { toast } from "sonner"
import { getAllTasks, type TaskListItem } from "@/app/actions/tasks"
import type { DealRecord } from "@/app/actions/deals"
import type { Lead } from "@/components/lead-card"
import { TaskCreateDialog } from "@/components/lead-detail/task-create-dialog"
import { OccurrenceDialog } from "@/components/tasks/occurrence-dialog"
import { OccurrenceTimeline } from "@/components/tasks/occurrence-parts"
import { TaskDetailDialog } from "@/components/tasks/task-detail-dialog"
import { DeadlineFilter, ExecutorFilter } from "@/components/tasks/task-filters"
import { UnitFilter } from "@/components/tasks/unit-picker"
import { buildTaskScope, unitWithDescendants } from "@/lib/org/task-units"
import type { OrgSnapshot } from "@/lib/org/types"
import { TasksBoard } from "@/components/tasks/tasks-board"
import { TasksGantt } from "@/components/tasks/tasks-gantt"
import { TaskTitleCell, type TaskRowActions } from "@/components/tasks/task-title-cell"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { COMPLETED_STATUS, taskContexts, taskStatusLabel } from "@/lib/lead-details"
import {
  contextFilterOptions,
  describeRecurrence,
  emptyTaskFilters,
  filterTasks,
  formatDay,
  formatDueTime,
  isCompleted,
  isOverdue,
  participationOptions,
  regularRow,
  statusFilterOptions,
  type Participation,
  type TaskFilters,
  type TaskRow,
} from "@/lib/task-list"
import { useOccurrenceStore } from "@/lib/task-occurrence-store"
import { buildOccurrences, occurrenceMatcher, summarizeSeries } from "@/lib/task-occurrences"
import type { TaskSchedule } from "@/lib/task-schedule"
import { seedSubtasks, subtaskProgress, type Subtask } from "@/lib/task-subtasks"
import { seedComments, type TaskWorkspaceData } from "@/lib/task-workspace"
import { cn } from "@/lib/utils"
import "@/components/tasks/tasks-page.css"
import "@/components/tasks/task-occurrences.css"

type TasksView = "list" | "board" | "gantt"

const contextLabel = (context: string) => taskContexts.find((item) => item.id === context)?.label ?? "Лиды"

function FilterSelect({ label, value, options, onChange }: { label: string; value: string; options: readonly { id: string; label: string }[]; onChange: (value: string) => void }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label={label} className="tasks-filter-select"><SelectValue /></SelectTrigger>
      <SelectContent><SelectGroup>{options.map((option) => <SelectItem key={option.id} value={option.id}>{option.label}</SelectItem>)}</SelectGroup></SelectContent>
    </Select>
  )
}


function DeadlineCell({ row }: { row: TaskRow }) {
  if (row.recurrence) {
    const time = formatDueTime(row.dueDate)
    return (
      <div className="tasks-deadline">
        <span className="tasks-recurrence"><Repeat aria-hidden="true" /><span>{row.series?.scheduleLabel ?? describeRecurrence(row.recurrence)}</span></span>
        <span className="tasks-deadline-sub">{row.series ? `Ближайший срок: ${formatDay(row.dueDate)}${time ? `, ${time}` : ""}` : `С ${formatDay(row.recurrence.startDate)}`}</span>
      </div>
    )
  }
  const day = formatDay(row.dueDate)
  if (!day) return <span className="tasks-muted">Без срока</span>
  const time = formatDueTime(row.dueDate)
  return (
    <div className="tasks-deadline">
      <span className={cn(isOverdue(row) && "is-overdue")}>{day}{time && <span className="tasks-deadline-time">{time}</span>}</span>
      {isOverdue(row) && <span className="tasks-deadline-sub is-overdue">Просрочено</span>}
    </div>
  )
}

function ParticipantsCell({ row }: { row: TaskRow }) {
  const [expanded, setExpanded] = useState(false)
  const extras = [
    ...row.coExecutors.filter((name) => name !== row.executor).map((name) => ({ role: "Соисполнитель", name })),
    ...row.observers.map((name) => ({ role: "Наблюдатель", name })),
  ].filter((item, index, list) => list.findIndex((other) => other.role === item.role && other.name === item.name) === index)
  return (
    <div className="tasks-people">
      <p><span>Исполнитель:</span> {row.executor || "не указан"}</p>
      <p><span>Постановщик:</span> {row.creator}</p>
      {extras.length > 0 && (
        <>
          <button type="button" className="tasks-more" aria-expanded={expanded} onClick={() => setExpanded((value) => !value)}>
            Другие участники
            <ChevronDown aria-hidden="true" />
          </button>
          <div className="tasks-more-panel" data-open={expanded}>
            <div>{extras.map((item) => <p key={`${item.role}-${item.name}`}><span>{item.role}:</span> {item.name}</p>)}</div>
          </div>
        </>
      )}
    </div>
  )
}

export function TasksPage({
  leads,
  onOpenLead,
  onOpenDeal,
  onLeadUpdated,
  onDealCreated,
  orgSnapshot,
  initialUnitId = null,
  onInitialUnitApplied,
  initialTaskId = null,
  onInitialTaskApplied,
  }: {
  orgSnapshot: OrgSnapshot | null
  initialUnitId?: number | null
  onInitialUnitApplied?: () => void
  initialTaskId?: number | null
  onInitialTaskApplied?: () => void
  leads: Lead[]
  onOpenLead: (leadId: string) => void
  onOpenDeal: (dealId: string) => void
  onLeadUpdated: (lead: Lead) => void
  onDealCreated?: (deal: DealRecord) => void
}) {
  const [filters, setFilters] = useState<TaskFilters>(() => ({ ...emptyTaskFilters, unitIds: initialUnitId === null ? [] : [initialUnitId] }))
  useEffect(() => {
    if (initialUnitId !== null) onInitialUnitApplied?.()
  }, [initialUnitId, onInitialUnitApplied])
  const scope = useMemo(() => (orgSnapshot ? buildTaskScope(orgSnapshot) : null), [orgSnapshot])
  const [createOpen, setCreateOpen] = useState(false)
  const [openedKey, setOpenedKey] = useState<number | null>(initialTaskId)
  useEffect(() => {
    if (initialTaskId !== null) onInitialTaskApplied?.()
  }, [initialTaskId, onInitialTaskApplied])
  const { data: items, error, isLoading, mutate } = useSWR("all-tasks", () => getAllTasks())
  // Row actions live in local prototype state only; nothing here is written to the database.
  const [titleOverrides, setTitleOverrides] = useState<Record<string, string>>({})
  const [statusOverrides, setStatusOverrides] = useState<Record<string, string>>({})
  // Deadlines placed on the Gantt chart; like the other row actions they live in prototype state and feed every view and filter.
  const [scheduleOverrides, setScheduleOverrides] = useState<Record<string, TaskSchedule>>({})
  const [archivedKeys, setArchivedKeys] = useState<string[]>([])
  const [copies, setCopies] = useState<TaskListItem[]>([])
  const [editingKey, setEditingKey] = useState<string | null>(null)
  const [createdSort, setCreatedSort] = useState<"desc" | "asc">("desc")
  const copyCounter = useRef(0)
  const [view, setView] = useState<TasksView>("list")
  // Subtasks are prototype data shared by both views; only changed lists are stored, the rest is seeded per task key.
  const [subtaskOverrides, setSubtaskOverrides] = useState<Record<string, Subtask[]>>({})
  const getSubtasks = (key: string) => subtaskOverrides[key] ?? seedSubtasks(key)
  const toggleSubtask = (key: string, subtaskId: string) =>
    setSubtaskOverrides((current) => ({
      ...current,
      [key]: (current[key] ?? seedSubtasks(key)).map((item) => (item.id === subtaskId ? { ...item, done: !item.done } : item)),
    }))

  // Results and comments of the task workspace are prototype state: kept per task while the page is mounted, never persisted.
  const [workspaceData, setWorkspaceData] = useState<Record<number, TaskWorkspaceData>>({})
  const patchWorkspace = (taskId: number, seed: TaskWorkspaceData, patch: (data: TaskWorkspaceData) => TaskWorkspaceData) =>
    setWorkspaceData((current) => ({ ...current, [taskId]: patch(current[taskId] ?? seed) }))

  const [showArchive, setShowArchive] = useState(false)
  const occurrenceStore = useOccurrenceStore()
  const [openedSeries, setOpenedSeries] = useState<{ key: string; date?: string } | null>(null)
  const [expandedSeries, setExpandedSeries] = useState<string[]>([])

  const allRows = useMemo<TaskRow[]>(() => {
    return [...(items ?? []), ...copies]
      .map(regularRow)
      .map((row) => {
        const schedule = scheduleOverrides[row.key]
        const next = {
          ...row,
          title: titleOverrides[row.key] ?? row.title,
          status: statusOverrides[row.key] ?? row.status,
          ...(schedule ? { startDate: schedule.start, dueDate: schedule.due } : {}),
        }
        if (!next.recurrence) return next
        // A series has no status or deadline of its own: both come from its current occurrence.
        const summary = summarizeSeries(next, buildOccurrences(next, occurrenceStore.state), occurrenceStore.state)
        return summary ? { ...next, status: summary.status, dueDate: summary.deadline, series: summary, occursOn: occurrenceMatcher(next, occurrenceStore.state) } : next
      })
      .sort((a, b) => (Date.parse(b.createdAt) - Date.parse(a.createdAt)) * (createdSort === "desc" ? 1 : -1))
  }, [items, copies, titleOverrides, statusOverrides, scheduleOverrides, createdSort, occurrenceStore.state])
  const seriesRow = useMemo(() => {
    const target = openedSeries ?? (openedKey === null ? null : { key: `task-${openedKey}` })
    const found = target ? allRows.find((row) => row.key === target.key && row.recurrence) : undefined
    return found && target ? { row: found, date: "date" in target ? target.date : undefined } : null
  }, [allRows, openedSeries, openedKey])

  const activeRows = useMemo(() => allRows.filter((row) => !archivedKeys.includes(row.key)), [allRows, archivedKeys])
  const archivedRows = useMemo(() => allRows.filter((row) => archivedKeys.includes(row.key)), [allRows, archivedKeys])
  const rows = showArchive ? archivedRows : activeRows

  const visible = useMemo(() => {
    const matched = filterTasks(rows, filters)
    if (filters.unitIds.length === 0 || !scope) return matched
    const unitIds = new Set<number>()
    for (const id of filters.unitIds) unitWithDescendants(scope.index, id).forEach((item) => unitIds.add(item))
    return matched.filter((row) => scope.unitIdsOf(row.executor).some((id) => unitIds.has(id)))
  }, [rows, filters, scope])
  const hasFilters = JSON.stringify(filters) !== JSON.stringify(emptyTaskFilters)
  const update = (patch: Partial<TaskFilters>) => setFilters((current) => ({ ...current, ...patch }))
  const storageLead = leads.find((lead) => !lead.id.startsWith("INT-"))
  const openedItem = useMemo(() => {
    if (openedKey === null) return null
    const found = [...(items ?? []), ...copies].find((item) => item.id === openedKey)
    if (!found) return null
    const key = `task-${found.id}`
    return { ...found, title: titleOverrides[key] ?? found.title, status: statusOverrides[key] ?? found.status, dueDate: scheduleOverrides[key]?.due ?? found.dueDate }
  }, [openedKey, items, copies, titleOverrides, statusOverrides, scheduleOverrides])

  const openedWorkspace = useMemo(() => {
    if (!openedItem) return null
    const creator = regularRow(openedItem).creator
    const seed: TaskWorkspaceData = { results: [], comments: seedComments(openedItem.id, creator, openedItem.executor, openedItem.createdAt) }
    const all = [...(items ?? []), ...copies]
    const relatedTasks = (openedItem.meta.linkedTaskIds ?? []).flatMap((id) => {
      const task = all.find((entry) => entry.id === id)
      return task ? [{ id, title: titleOverrides[`task-${id}`] ?? task.title }] : []
    })
    return { seed, relatedTasks, data: workspaceData[openedItem.id] ?? seed }
  }, [openedItem, items, copies, titleOverrides, workspaceData])

  const openRow = (row: TaskRow, date?: string) => {
    if (row.recurrence) setOpenedSeries({ key: row.key, date })
    else setOpenedKey(row.id as number)
  }

  const rowActions: TaskRowActions = {
    onOpen: (row) => openRow(row),
    onComplete: (row) => {
      if (row.recurrence) {
        openRow(row)
        toast("У повторяющейся задачи статус меняется для каждого выполнения отдельно")
        return
      }
      setStatusOverrides((current) => ({ ...current, [row.key]: COMPLETED_STATUS }))
      toast.success("Задача отмечена выполненной")
    },
    onSetStatus: (row, status) => {
      if (row.recurrence) {
        openRow(row)
        toast("У повторяющейся задачи статус меняется для каждого выполнения отдельно")
        return
      }
      setLocalStatus(row.key, status)
    },
    onRename: (row) => setEditingKey(row.key),
    onArchive: (row) => {
      setArchivedKeys((current) => [...current, row.key])
      setEditingKey((current) => (current === row.key ? null : current))
      toast("Задача перемещена в архив", {
        action: { label: "Вернуть", onClick: () => setArchivedKeys((current) => current.filter((key) => key !== row.key)) },
      })
    },
    onDuplicate: (row) => {
      const original = [...(items ?? []), ...copies].find((item) => item.id === row.id)
      copyCounter.current -= 1
      const id = copyCounter.current
      const meta = { ...(original?.meta ?? { context: row.context }), status: "Новая" as const, creatorId: "crm-prototype-user" }
      const copy: TaskListItem = {
        id,
        hostLeadId: original?.hostLeadId ?? row.leadId,
        title: row.title,
        description: row.description,
        dueDate: row.dueDate,
        createdAt: new Date().toISOString(),
        executor: row.executor,
        status: "Новая",
        context: row.context,
        entity: row.entity,
        meta,
      }
      setCopies((current) => [...current, copy])
      toast.success("Задача продублирована")
    },
    onCopyLink: (row) => {
      const link = `${window.location.origin}/?task=${encodeURIComponent(String(row.id))}`
      void navigator.clipboard?.writeText(link).catch(() => undefined)
      toast.success("Ссылка скопирована")
    },
  }

  const changeSchedule = (row: TaskRow, next: TaskSchedule, message: string) => {
    const previous = scheduleOverrides[row.key]
    setScheduleOverrides((current) => ({ ...current, [row.key]: next }))
    toast.success(message, {
      id: "gantt-schedule",
      action: {
        label: "Отменить",
        onClick: () =>
          setScheduleOverrides((current) => {
            const { [row.key]: _discarded, ...rest } = current
            return previous ? { ...rest, [row.key]: previous } : rest
          }),
      },
    })
  }

  const restoreFromArchive = (row: TaskRow) => {
    setArchivedKeys((current) => current.filter((key) => key !== row.key))
    toast.success("Задача возвращена из архива")
  }
  const listActions: TaskRowActions = showArchive ? { ...rowActions, onRestore: restoreFromArchive } : rowActions

  const saveTitle = (row: TaskRow, title: string) => {
    setTitleOverrides((current) => ({ ...current, [row.key]: title }))
    setEditingKey(null)
    toast.success("Название обновлено")
  }

  const setLocalStatus = (key: string, status: string) => {
    setStatusOverrides((current) => ({ ...current, [key]: status }))
    toast.success(status === COMPLETED_STATUS ? "Задача завершена" : "Статус обновлён")
  }

  const handleBasisConverted = (deal: DealRecord, lead: Lead) => {
    onLeadUpdated(lead)
    onDealCreated?.(deal)
    void mutate()
  }

  const openEntity = (row: TaskRow) => {
    if (!row.entity) return
    if (row.entity.kind === "lead") onOpenLead(row.entity.id)
    else onOpenDeal(row.entity.id)
  }

  return (
    <section className="tasks-page" aria-labelledby="tasks-page-title">
      <header className="tasks-page-head">
        <h1 id="tasks-page-title">{showArchive ? "Архив задач" : "Задачи"}</h1>
        {!showArchive && (
          <div className="tasks-page-actions">
            <Button type="button" onClick={() => setCreateOpen(true)} disabled={!storageLead}><Plus data-icon="inline-start" />Поставить задачу</Button>
          </div>
        )}
      </header>

      <div className="tasks-toolbar">
        <label className="tasks-search">
          <Search aria-hidden="true" />
          <Input value={filters.query} onChange={(event) => update({ query: event.target.value })} placeholder="Поиск по названию, описанию, лиду, сделке, исполнителю" aria-label="Поиск задач" />
        </label>
        <div className="tasks-toolbar-row">
          {showArchive ? (
            <p className="tasks-archive-hint">Здесь хранятся задачи, перемещённые в архив. Верните задачу через меню действий.</p>
          ) : (
            <div className="tasks-view-switch" role="group" aria-label="Режим отображения задач">
              <button type="button" aria-pressed={view === "list"} onClick={() => setView("list")}><List aria-hidden="true" />Список</button>
              <button type="button" aria-pressed={view === "board"} onClick={() => setView("board")}><Columns3 aria-hidden="true" />План</button>
              <button type="button" aria-pressed={view === "gantt"} onClick={() => setView("gantt")}><ChartGantt aria-hidden="true" />Гант</button>
            </div>
          )}
          <button type="button" className="tasks-archive-toggle" aria-pressed={showArchive} onClick={() => setShowArchive((value) => !value)}>
            {showArchive ? <ArrowLeft aria-hidden="true" /> : <Archive aria-hidden="true" />}
            {showArchive ? "К задачам" : "Архив"}
            {!showArchive && archivedRows.length > 0 && <span className="tasks-archive-count" aria-label={`Задач в архиве: ${archivedRows.length}`}>{archivedRows.length}</span>}
          </button>
        </div>
        <div className="tasks-filters">
          <FilterSelect label="Моя роль в задаче" value={filters.participation} options={participationOptions} onChange={(value) => update({ participation: value as Participation })} />
          <FilterSelect label="Статус" value={filters.status} options={statusFilterOptions} onChange={(status) => update({ status })} />
          <FilterSelect label="Контекст" value={filters.context} options={contextFilterOptions} onChange={(context) => update({ context })} />
              <DeadlineFilter value={filters.deadline} onChange={(deadline) => update({ deadline })} />
          <ExecutorFilter value={filters.executors} onChange={(executors) => update({ executors })} />
          {scope && <UnitFilter value={filters.unitIds} index={scope.index} onChange={(unitIds) => update({ unitIds })} />}
          {hasFilters && <Button type="button" variant="ghost" onClick={() => setFilters(emptyTaskFilters)}><RotateCcw data-icon="inline-start" />Сбросить</Button>}
        </div>
      </div>

      <p className="tasks-count" aria-live="polite">{isLoading ? "Загрузка задач…" : `Показано: ${visible.length} из ${rows.length}`}</p>

      {error && <div className="tasks-empty" role="alert"><p>Не удалось загрузить задачи</p><Button type="button" variant="outline" onClick={() => void mutate()}>Повторить</Button></div>}

      {view === "board" && !showArchive && !error && (
        <TasksBoard
          rows={visible}
          actions={rowActions}
          editingKey={editingKey}
          getSubtasks={getSubtasks}
          onSaveTitle={saveTitle}
          onCancelEdit={() => setEditingKey(null)}
          onToggleSubtask={toggleSubtask}
          onOpenEntity={openEntity}
          onBasisConverted={handleBasisConverted}
          onMove={(row, status) => setLocalStatus(row.key, status)}
        />
      )}

      {view === "gantt" && !showArchive && !error && (
        <TasksGantt
          rows={visible}
          onOpen={openRow}
          onSchedule={(row, next) => changeSchedule(row, next, "Срок обновлён")}
          onClear={(row) => changeSchedule(row, { start: "", due: "" }, "Срок убран")}
        />
      )}

      {(view === "list" || showArchive) && (
      <div className="tasks-table-wrap" aria-label={showArchive ? "Архив задач" : "Список задач"}>
        {visible.length > 0 && (
          <table className="tasks-table">
            <thead>
              <tr>
                <th scope="col" className="col-title" aria-sort={createdSort === "desc" ? "descending" : "ascending"}>
                  <button
                    type="button"
                    className="tasks-sort"
                    onClick={() => setCreatedSort((current) => (current === "desc" ? "asc" : "desc"))}
                    title={createdSort === "desc" ? "Сначала новые. Нажмите, чтобы показать сначала старые" : "Сначала старые. Нажмите, чтобы показать сначала новые"}
                  >
                    Название и дата постановки
                    {createdSort === "desc" ? <ArrowDown aria-hidden="true" /> : <ArrowUp aria-hidden="true" />}
                  </button>
                </th>
                <th scope="col" className="col-status">Статус</th>
                <th scope="col" className="col-deadline">Сроки</th>
                <th scope="col" className="col-people">Участники</th>
                <th scope="col" className="col-context">Контекст</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((row) => (
                <Fragment key={row.key}>
                <tr className={cn(isCompleted(row.status) && "is-done")}>
                  <td className="col-title">
                    <TaskTitleCell
                      row={row}
                      editing={editingKey === row.key}
                      subtasks={subtaskProgress(getSubtasks(row.key))}
                      actions={listActions}
                      onSaveTitle={saveTitle}
                      onCancelEdit={() => setEditingKey(null)}
                      onBasisConverted={handleBasisConverted}
                      expanded={expandedSeries.includes(row.key)}
                      onToggleSeries={() => setExpandedSeries((current) => (current.includes(row.key) ? current.filter((key) => key !== row.key) : [...current, row.key]))}
                    />
                  </td>
                  <td className="col-status"><span className="tasks-status" data-status={row.status}>{taskStatusLabel(row.status)}</span></td>
                  <td className="col-deadline"><DeadlineCell row={row} /></td>
                  <td className="col-people"><ParticipantsCell row={row} /></td>
                  <td className="col-context">
                    <span className="tasks-context-label">{contextLabel(row.context)}</span>
                    {row.entity && (
                      <button type="button" className="tasks-row-entity" onClick={() => openEntity(row)}>
                        <span>{row.entity.name}</span>
                      </button>
                    )}
                  </td>
                </tr>
                {row.series && expandedSeries.includes(row.key) && (
                  <tr className="tasks-occ-row">
                    <td colSpan={5}>
                      <OccurrenceTimeline occurrences={buildOccurrences(row, occurrenceStore.state)} onOpen={(occurrence) => openRow(row, occurrence.date)} />
                    </td>
                  </tr>
                )}
                </Fragment>
              ))}
            </tbody>
          </table>
        )}
        {!isLoading && !error && visible.length === 0 && (
          <div className="tasks-empty">
            <p>{rows.length === 0 ? (showArchive ? "Архив пуст" : "Задач пока нет") : "Нет задач по выбранным условиям"}</p>
            <span>{rows.length === 0 ? (showArchive ? "Задачи, помещённые в архив, появятся здесь." : "Поставьте первую задачу, чтобы она появилась здесь.") : "Измените фильтры или сбросьте их."}</span>
          </div>
        )}
      </div>
      )}

      {createOpen && storageLead && (
        <TaskCreateDialog
          lead={storageLead}
          open
          standalone
          onOpenChange={(open) => { if (!open) setCreateOpen(false) }}
          onLeadUpdated={onLeadUpdated}
          onCreated={() => { void mutate() }}
        />
      )}
      {seriesRow && (
        <OccurrenceDialog
          key={`${seriesRow.row.key}@${seriesRow.date ?? ""}`}
          row={seriesRow.row}
          initialDate={seriesRow.date}
          onClose={() => { setOpenedSeries(null); setOpenedKey(null) }}
          onOpenEntity={(entity) => { setOpenedSeries(null); setOpenedKey(null); if (entity.kind === "lead") onOpenLead(entity.id); else onOpenDeal(entity.id) }}
        />
      )}
      {openedItem && openedWorkspace && !seriesRow && (
        <TaskDetailDialog
          key={openedItem.id}
          item={openedItem}
          subtasks={getSubtasks(`task-${openedItem.id}`)}
          relatedTasks={openedWorkspace.relatedTasks}
          results={openedWorkspace.data.results}
          comments={openedWorkspace.data.comments}
          onToggleSubtask={(subtaskId) => toggleSubtask(`task-${openedItem.id}`, subtaskId)}
          onAddResult={(result) => patchWorkspace(openedItem.id, openedWorkspace.seed, (data) => ({ ...data, results: [...data.results, result] }))}
          onAddComment={(comment) => patchWorkspace(openedItem.id, openedWorkspace.seed, (data) => ({ ...data, comments: [...data.comments, comment] }))}
          onOpenTask={(id) => setOpenedKey(id)}
          onOpenChange={(open) => { if (!open) setOpenedKey(null) }}
          onOpenEntity={(entity) => { setOpenedKey(null); if (entity.kind === "lead") onOpenLead(entity.id); else onOpenDeal(entity.id) }}
          onDealCreated={onDealCreated}
          onLocalStatusChange={openedItem.id < 0 ? (status) => setLocalStatus(`task-${openedItem.id}`, status) : undefined}
          onChanged={(lead) => {
            setStatusOverrides((current) => Object.fromEntries(Object.entries(current).filter(([key]) => key !== `task-${openedItem.id}`)))
            onLeadUpdated(lead)
            void mutate()
          }}
        />
      )}
    </section>
  )
}
