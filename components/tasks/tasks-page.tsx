"use client"

import { useMemo, useState } from "react"
import useSWR from "swr"
import { ArrowUpRight, CalendarDays, Plus, RotateCcw, Search, UserRound } from "lucide-react"
import { getAllTasks } from "@/app/actions/tasks"
import type { Lead } from "@/components/lead-card"
import { TaskCreateDialog } from "@/components/lead-detail/task-create-dialog"
import { TaskDetailDialog } from "@/components/tasks/task-detail-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { employees } from "@/lib/employees"
import { formatDateTime, taskContexts, taskStatusLabel } from "@/lib/lead-details"
import { employeeId, qualificationTaskTitle, type QualificationTaskMap } from "@/lib/qualification-task"
import {
  contextFilterOptions,
  deadlineOptions,
  emptyTaskFilters,
  filterTasks,
  isCompleted,
  isOverdue,
  participationOptions,
  regularRow,
  statusFilterOptions,
  systemRow,
  type Deadline,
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
          <FilterSelect label="Исполнитель" value={filters.executor} options={[{ id: "all", label: "Все исполнители" }, ...employees.map((name) => ({ id: name, label: name }))]} onChange={(executor) => update({ executor })} />
          <FilterSelect label="Крайний срок" value={filters.deadline} options={deadlineOptions} onChange={(deadline) => update({ deadline: deadline as Deadline })} />
          {hasFilters && <Button type="button" variant="ghost" onClick={() => setFilters(emptyTaskFilters)}><RotateCcw data-icon="inline-start" />Сбросить</Button>}
        </div>
      </div>

      <p className="tasks-count" aria-live="polite">{isLoading ? "Загрузка задач…" : `Показано: ${visible.length} из ${rows.length}`}</p>

      <div className="tasks-list" aria-label="Список задач">
        {error && <div className="tasks-empty" role="alert"><p>Не удалось загрузить задачи</p><Button type="button" variant="outline" onClick={() => void mutate()}>Повторить</Button></div>}
        {visible.map((row) => (
          <article key={row.key} className={cn("tasks-row", isCompleted(row.status) && "is-done")}>
            <button type="button" className="tasks-row-main" onClick={() => openRow(row)}>
              <span className="tasks-row-title">
                {row.title || "Без названия"}
                {row.source === "system" && <Badge className="system-task-badge">Системная задача</Badge>}
              </span>
              <span className="tasks-row-meta">
                <span><UserRound aria-hidden="true" />{row.executor || "Исполнитель не указан"}</span>
                {row.priority && <span>Приоритет: {row.priority}</span>}
                <span className={cn(isOverdue(row) && "is-overdue")}>
                  <CalendarDays aria-hidden="true" />
                  {row.dueDate ? formatDateTime(row.dueDate) : "Без срока"}
                  {isOverdue(row) && " · просрочено"}
                </span>
              </span>
            </button>
            <div className="tasks-row-side">
              <Badge variant="outline">{contextLabel(row.context)}</Badge>
              <span className="tasks-status" data-status={row.status}>{taskStatusLabel(row.status)}</span>
            </div>
            {row.entity && (
              <button type="button" className="tasks-row-entity" onClick={() => openEntity(row)}>
                <span>{row.entity.kind === "lead" ? "Лид" : "Сделка"}: {row.entity.name}</span>
                <ArrowUpRight aria-hidden="true" />
              </button>
            )}
          </article>
        ))}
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
