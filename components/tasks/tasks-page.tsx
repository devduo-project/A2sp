"use client"

import { useMemo, useState } from "react"
import useSWR from "swr"
import { ChevronDown, Plus, Repeat, RotateCcw, Search } from "lucide-react"
import { getAllTasks } from "@/app/actions/tasks"
import type { Lead } from "@/components/lead-card"
import { TaskCreateDialog } from "@/components/lead-detail/task-create-dialog"
import { TaskDetailDialog } from "@/components/tasks/task-detail-dialog"
import { DeadlineFilter, ExecutorFilter, PriorityFilter } from "@/components/tasks/task-filters"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { employees } from "@/lib/employees"
import { taskContexts, taskStatusLabel } from "@/lib/lead-details"
import { employeeId, qualificationTaskTitle, type QualificationTaskMap } from "@/lib/qualification-task"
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
  systemRow,
  type Participation,
  type TaskFilters,
  type TaskRow,
} from "@/lib/task-list"
import { cn } from "@/lib/utils"
import "@/components/tasks/tasks-page.css"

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
    return (
      <div className="tasks-deadline">
        <span className="tasks-recurrence"><Repeat aria-hidden="true" /><span>{describeRecurrence(row.recurrence)}</span></span>
        <span className="tasks-deadline-sub">С {formatDay(row.recurrence.startDate)}</span>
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
  const observer = row.observers[0]
  const extras = [
    ...row.coExecutors.filter((name) => name !== row.executor).map((name) => ({ role: "Соисполнитель", name })),
    ...row.observers.slice(1).map((name) => ({ role: "Наблюдатель", name })),
  ].filter((item, index, list) => list.findIndex((other) => other.role === item.role && other.name === item.name) === index)
  return (
    <div className="tasks-people">
      <p><span>Исполнитель:</span> {row.executor || "не указан"}</p>
      <p><span>Постановщик:</span> {row.creator}</p>
      <p><span>Наблюдатель:</span> {observer ?? <em className="tasks-muted">не назначен</em>}</p>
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
  systemTasks,
  onOpenLead,
  onOpenDeal,
  onOpenSystemTask,
  onLeadUpdated,
  onSimulateIntegration,
}: {
  leads: Lead[]
  systemTasks: QualificationTaskMap
  onOpenLead: (leadId: string) => void
  onOpenDeal: (dealId: string) => void
  onOpenSystemTask: (leadId: string) => void
  onLeadUpdated: (lead: Lead) => void
  onSimulateIntegration: () => void
}) {
  const [filters, setFilters] = useState<TaskFilters>(emptyTaskFilters)
  const [createOpen, setCreateOpen] = useState(false)
  const [openedKey, setOpenedKey] = useState<number | null>(null)
  const { data: items, error, isLoading, mutate } = useSWR("all-tasks", () => getAllTasks())

  const rows = useMemo<TaskRow[]>(() => {
    const regular = (items ?? []).map(regularRow)
    const system = Object.values(systemTasks).flatMap((task) => {
      const lead = leads.find((item) => item.id === task.leadId)
      if (!lead) return []
      const executor = employees.find((name) => employeeId(name) === task.assigneeId) ?? lead.owner
      return [systemRow(task, qualificationTaskTitle, executor, [lead.company, lead.request].filter(Boolean).join(" — "))]
    })
    return [...regular, ...system].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
  }, [items, systemTasks, leads])

  const visible = useMemo(() => filterTasks(rows, filters), [rows, filters])
  const hasFilters = JSON.stringify(filters) !== JSON.stringify(emptyTaskFilters)
  const update = (patch: Partial<TaskFilters>) => setFilters((current) => ({ ...current, ...patch }))
  const storageLead = leads.find((lead) => !lead.id.startsWith("INT-"))
  const openedItem = openedKey === null ? null : (items ?? []).find((item) => item.id === openedKey) ?? null

  const openRow = (row: TaskRow) => {
    if (row.source === "system") onOpenSystemTask(row.leadId)
    else setOpenedKey(row.id as number)
  }

  const openEntity = (row: TaskRow) => {
    if (!row.entity) return
    if (row.entity.kind === "lead") onOpenLead(row.entity.id)
    else onOpenDeal(row.entity.id)
  }

  return (
    <section className="tasks-page" aria-labelledby="tasks-page-title">
      <header className="tasks-page-head">
        <h1 id="tasks-page-title">Задачи</h1>
        <div className="tasks-page-actions">
          <Button type="button" variant="outline" onClick={onSimulateIntegration}><Plus data-icon="inline-start" />Симулировать лид из интеграции</Button>
          <Button type="button" onClick={() => setCreateOpen(true)} disabled={!storageLead}><Plus data-icon="inline-start" />Поставить задачу</Button>
        </div>
      </header>

      <div className="tasks-toolbar">
        <label className="tasks-search">
          <Search aria-hidden="true" />
          <Input value={filters.query} onChange={(event) => update({ query: event.target.value })} placeholder="Поиск по названию, лиду, сделке, исполнителю" aria-label="Поиск задач" />
        </label>
        <div className="tasks-filters">
          <FilterSelect label="Моя роль в задаче" value={filters.participation} options={participationOptions} onChange={(value) => update({ participation: value as Participation })} />
          <FilterSelect label="Статус" value={filters.status} options={statusFilterOptions} onChange={(status) => update({ status })} />
          <FilterSelect label="Контекст" value={filters.context} options={contextFilterOptions} onChange={(context) => update({ context })} />
          <PriorityFilter value={filters.priorities} onChange={(priorities) => update({ priorities })} />
          <DeadlineFilter value={filters.deadline} onChange={(deadline) => update({ deadline })} />
          <ExecutorFilter value={filters.executors} onChange={(executors) => update({ executors })} />
          {hasFilters && <Button type="button" variant="ghost" onClick={() => setFilters(emptyTaskFilters)}><RotateCcw data-icon="inline-start" />Сбросить</Button>}
        </div>
      </div>

      <p className="tasks-count" aria-live="polite">{isLoading ? "Загрузка задач…" : `Показано: ${visible.length} из ${rows.length}`}</p>

      <div className="tasks-table-wrap" aria-label="Список задач">
        {error && <div className="tasks-empty" role="alert"><p>Не удалось загрузить задачи</p><Button type="button" variant="outline" onClick={() => void mutate()}>Повторить</Button></div>}
        {visible.length > 0 && (
          <table className="tasks-table">
            <thead>
              <tr>
                <th scope="col" className="col-title">Название и статус</th>
                <th scope="col" className="col-deadline">Сроки</th>
                <th scope="col" className="col-people">Участники</th>
                <th scope="col" className="col-context">Контекст</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((row) => (
                <tr key={row.key} className={cn(isCompleted(row.status) && "is-done")}>
                  <td className="col-title">
                    <button type="button" className="tasks-title" onClick={() => openRow(row)}>{row.title || "Без названия"}</button>
                    <div className="tasks-title-badges">
                      <span className="tasks-status" data-status={row.status}>{taskStatusLabel(row.status)}</span>
                      {row.source === "system" && <Badge className="system-task-badge">Системная задача</Badge>}
                    </div>
                  </td>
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
              ))}
            </tbody>
          </table>
        )}
        {!isLoading && !error && visible.length === 0 && (
          <div className="tasks-empty">
            <p>{rows.length === 0 ? "Задач пока нет" : "Нет задач по выбранным условиям"}</p>
            <span>{rows.length === 0 ? "Поставьте первую задачу, чтобы она появилась здесь." : "Измените фильтры или сбросьте их."}</span>
          </div>
        )}
      </div>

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
      {openedItem && (
        <TaskDetailDialog
          item={openedItem}
          onOpenChange={(open) => { if (!open) setOpenedKey(null) }}
          onOpenEntity={(entity) => { setOpenedKey(null); if (entity.kind === "lead") onOpenLead(entity.id); else onOpenDeal(entity.id) }}
          onChanged={(lead) => { onLeadUpdated(lead); void mutate() }}
        />
      )}
    </section>
  )
}
