"use client"

import { useMemo, useState } from "react"
import useSWR from "swr"
import { getAllTasks } from "@/app/actions/tasks"
import { cn } from "@/lib/utils"
import { sameEmployee } from "@/lib/org/task-units"
import { formatDay, formatDueTime, isCompleted, regularRow, describeRecurrence, type TaskRow } from "@/lib/task-list"
import { taskContextLabel, taskStatusLabel } from "@/lib/lead-details"

export type EmployeeTaskRole = "executor" | "coExecutor" | "creator" | "observer"

export const roleLabels: Record<EmployeeTaskRole, string> = {
  executor: "Исполнитель",
  coExecutor: "Соисполнитель",
  creator: "Постановщик",
  observer: "Наблюдатель",
}

export function rolesInTask(row: TaskRow, fullName: string): EmployeeTaskRole[] {
  const roles: EmployeeTaskRole[] = []
  if (sameEmployee(row.executor, fullName)) roles.push("executor")
  if (row.coExecutors.some((name) => sameEmployee(name, fullName))) roles.push("coExecutor")
  if (sameEmployee(row.creator, fullName)) roles.push("creator")
  if (row.observers.some((name) => sameEmployee(name, fullName))) roles.push("observer")
  return roles
}

export function useEmployeeTaskRows() {
  const { data, error, isLoading } = useSWR("all-tasks", () => getAllTasks())
  const rows = useMemo(() => (data ?? []).map(regularRow), [data])
  return { rows, error, isLoading }
}

type Props = {
  fullName: string
  onOpenTask: (taskId: number) => void
}

const filters: { id: "all" | EmployeeTaskRole; label: string }[] = [{ id: "all", label: "Все" }, ...(Object.keys(roleLabels) as EmployeeTaskRole[]).map((id) => ({ id, label: roleLabels[id] }))]

export function EmployeeProfileTasks({ fullName, onOpenTask }: Props) {
  const { rows, error, isLoading } = useEmployeeTaskRows()
  const [role, setRole] = useState<"all" | EmployeeTaskRole>("all")
  const [activeOnly, setActiveOnly] = useState(false)

  const mine = useMemo(() => rows.flatMap((row) => { const roles = rolesInTask(row, fullName); return roles.length ? [{ row, roles }] : [] }), [rows, fullName])
  const visible = mine.filter(({ row, roles }) => (role === "all" || roles.includes(role)) && (!activeOnly || !isCompleted(row.status)))

  if (isLoading) return <p className="org-muted org-small emp-state">Загрузка задач…</p>
  if (error) return <p className="emp-state emp-error">Не удалось загрузить задачи. Обновите страницу.</p>

  return (
    <section className="emp-tab" aria-label="Задачи сотрудника">
      <div className="emp-toolbar">
        <div className="org-segmented" role="group" aria-label="Роль в задаче">
          {filters.map((item) => (
            <button key={item.id} type="button" aria-pressed={role === item.id} className={cn(role === item.id && "is-active")} onClick={() => setRole(item.id)}>{item.label}</button>
          ))}
        </div>
        <label className="org-check emp-check">
          <input type="checkbox" checked={activeOnly} onChange={(event) => setActiveOnly(event.target.checked)} /> Только невыполненные
        </label>
      </div>
      {visible.length ? (
        <ul className="emp-task-list">
          {visible.map(({ row, roles }) => (
            <li key={row.key}>
              <button type="button" className="emp-task" onClick={() => onOpenTask(row.id as number)}>
                <span className="emp-task-title">{row.title}</span>
                <span className="emp-task-meta">
                  {roles.map((item) => <span key={item} className="emp-pill">{roleLabels[item]}</span>)}
                  <span>{taskStatusLabel(row.status)}</span>
                  <span>{row.recurrence ? describeRecurrence(row.recurrence) : row.dueDate ? `${formatDay(row.dueDate)}${formatDueTime(row.dueDate) ? `, ${formatDueTime(row.dueDate)}` : ""}` : "Без срока"}</span>
                  {taskContextLabel(row.context) ? <span>{taskContextLabel(row.context)}{row.entity?.name ? ` · ${row.entity.name}` : ""}</span> : null}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="org-muted org-small emp-state">{mine.length ? "Нет задач по выбранным условиям" : "У сотрудника пока нет задач"}</p>
      )}
    </section>
  )
}
