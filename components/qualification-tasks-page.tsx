"use client"

import { ArrowUpRight, CalendarDays, Plus, UserRound } from "lucide-react"
import type { Lead } from "@/components/lead-card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { employeeId, qualificationTaskTitle, type QualificationTaskMap } from "@/lib/qualification-task"
import { employees } from "@/lib/employees"

export function QualificationTasksPage({
  leads,
  tasks,
  onOpen,
  onSimulateIntegration,
}: {
  leads: Lead[]
  tasks: QualificationTaskMap
  onOpen: (leadId: string) => void
  onSimulateIntegration: () => void
}) {
  const rows = Object.values(tasks).sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))

  return (
    <section className="system-tasks-page">
      <header className="system-tasks-page-head">
        <div>
          <p className="system-tasks-eyebrow">Рабочая область</p>
          <h1>Задачи</h1>
          <p>Системные задачи квалификации, связанные с новыми лидами.</p>
        </div>
        <Button type="button" variant="outline" onClick={onSimulateIntegration}><Plus data-icon="inline-start" />Симулировать лид из интеграции</Button>
      </header>
      <div className="system-tasks-list" aria-label="Системные задачи">
        {rows.map((task) => {
          const lead = leads.find((item) => item.id === task.leadId)
          if (!lead) return null
          return (
            <button key={task.id} type="button" className="system-task-row" onClick={() => onOpen(lead.id)}>
              <span className="system-task-row-icon"><CalendarDays aria-hidden="true" /></span>
              <span className="system-task-row-main">
                <span className="system-task-row-title">{qualificationTaskTitle}<Badge className="system-task-badge">Системная задача</Badge></span>
                <span className="system-task-row-subtitle">{lead.company} · {lead.id} · {lead.stage}</span>
                <span className="system-task-row-meta"><span><UserRound aria-hidden="true" />{(employees.find((name) => employeeId(name) === task.assigneeId) ?? lead.owner) || "Ответственный не указан"}</span>{task.qualification && <span>Квалификация: {task.qualification}</span>}{task.contactDate && <span>Контакт: {new Intl.DateTimeFormat("ru-RU").format(new Date(`${task.contactDate}T12:00:00`))}</span>}</span>
              </span>
              <Badge variant={task.status === "Выполнена" ? "secondary" : "outline"}>{task.status}</Badge>
              <ArrowUpRight className="system-task-row-arrow" aria-hidden="true" />
            </button>
          )
        })}
        {rows.length === 0 && <div className="system-tasks-empty"><p>Системных задач пока нет</p><span>Создайте лид вручную или запустите демонстрацию интеграции.</span></div>}
      </div>
    </section>
  )
}
