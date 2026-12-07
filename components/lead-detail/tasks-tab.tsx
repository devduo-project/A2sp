"use client"

import { useEffect, useState } from "react"
import { Link2, Plus } from "lucide-react"
import type { LeadTaskRow } from "@/app/actions/lead-details"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import type { Lead } from "@/components/lead-card"
import type { SaveLead } from "@/components/lead-detail/use-lead-save"
import { DRAFT_STATUS, formatDateTime, taskStatuses, taskStatusLabel, type TaskStatus } from "@/lib/lead-details"
import { qualificationTaskTitle, type QualificationTask, type RelatedTask } from "@/lib/qualification-task"

export function TasksTab({
  lead,
  tasks,
  loading,
  failed,
  save,
  focusId,
  onCreate,
  onOpenDraft,
  onOpenCommunication,
  systemTask,
  relatedTasks = [],
  onOpenSystemTask,
}: {
  lead: Lead
  tasks: LeadTaskRow[]
  loading: boolean
  failed: boolean
  save: SaveLead
  focusId?: number
  onCreate: () => void
  onOpenDraft: (task: LeadTaskRow) => void
  onOpenCommunication: (id: string) => void
  systemTask?: QualificationTask
  relatedTasks?: RelatedTask[]
  onOpenSystemTask: () => void
}) {
  const taskMeta = lead.details?.taskMeta ?? {}
  const communications = lead.details?.communications ?? []
  const [updating, setUpdating] = useState<number | null>(null)

  useEffect(() => {
    if (focusId) document.getElementById(`ld-task-${focusId}`)?.scrollIntoView({ block: "center", behavior: "smooth" })
  }, [focusId, tasks.length])

  const changeStatus = async (id: number, status: string) => {
    setUpdating(id)
    await save({ details: { taskMeta: { ...taskMeta, [id]: { ...taskMeta[id], status: status as TaskStatus } } } })
    setUpdating(null)
  }

  return (
    <section className="ld-card ld-tab-card" aria-labelledby="ld-tasks-title">
      <header className="ld-card-head ld-tasks-head">
        <h3 id="ld-tasks-title">Задачи по лиду</h3>
        <Button type="button" size="sm" onClick={onCreate}><Plus data-icon="inline-start" />Новая задача</Button>
      </header>
      {systemTask && (
        <button type="button" className="ld-system-task" onClick={onOpenSystemTask} aria-label={`Открыть системную задачу: ${qualificationTaskTitle}`}>
          <span className="ld-system-task-mark" aria-hidden="true">S</span>
          <span className="ld-system-task-main"><strong>{qualificationTaskTitle}</strong><span>{systemTask.qualification ? `Квалификация: ${systemTask.qualification}` : "Требуется квалификация нового лида"}</span></span>
          <Badge className="system-task-badge">Системная задача</Badge>
          <Badge variant={systemTask.status === "Выполнена" ? "secondary" : "outline"}>{systemTask.status}</Badge>
        </button>
      )}
      {relatedTasks.map((task) => (
        <article key={task.id} className="ld-system-task ld-related-task" aria-label={`Связанная задача: ${task.title}`}>
          <span className="ld-system-task-mark" aria-hidden="true">ДП</span>
          <span className="ld-system-task-main"><strong>{task.title}</strong><span>Исполнитель: {task.assignee} · создана по задаче «{qualificationTaskTitle}»</span></span>
          <Badge variant="outline">Создана автоматически</Badge>
          <Badge variant="outline">{task.status}</Badge>
        </article>
      ))}
      {loading ? (
        <p className="ld-empty-text">Загрузка задач…</p>
      ) : failed ? (
        <p role="alert" className="ld-error">Не удалось загрузить задачи</p>
      ) : tasks.length === 0 ? (
        systemTask || relatedTasks.length ? <p className="ld-empty-text">Обычных задач пока нет</p> : <div className="ld-empty-block"><p>По этому лиду пока нет задач</p></div>
      ) : (
        <div className="ld-table-scroll">
          <table className="ld-table">
            <thead><tr><th>Название задачи</th><th>Дата и время</th><th>Ответственный</th><th>Статус</th></tr></thead>
            <tbody>
              {tasks.map((task) => {
                const meta = taskMeta[task.id]
                const source = meta?.communicationId ? communications.find((item) => item.id === meta.communicationId) : undefined
                const sourceTask = meta?.source?.type === "task" ? tasks.find((item) => String(item.id) === meta.source?.id) : undefined
                return (
                  <tr key={task.id} id={`ld-task-${task.id}`} data-focused={focusId === task.id || undefined}>
                    <td>
                      {meta?.status === DRAFT_STATUS
                        ? <button type="button" className="ld-link ld-draft-link" onClick={() => onOpenDraft(task)}><strong>{task.title || "Без названия"}</strong></button>
                        : <strong>{task.title}</strong>}
                      {task.description && <p className="ld-muted">{task.description}</p>}
                      <div className="ld-task-tags">
                        <Badge variant="secondary">{task.priority}</Badge>
                        {source && <button type="button" className="ld-link" onClick={() => onOpenCommunication(source.id)}><Link2 aria-hidden="true" />Коммуникация: {source.subject}</button>}
                        {sourceTask && <span className="ld-task-meta-label"><Link2 aria-hidden="true" />Основание: {sourceTask.title}</span>}
                        {meta?.creatorId === "crm-prototype-user" && <Badge variant="outline">Постановщик: Вы</Badge>}
                        {meta?.coExecutors?.map((name) => <Badge key={`co-${name}`} variant="outline">Соисполнитель: {name}</Badge>)}
                        {meta?.observers?.map((name) => <Badge key={`observer-${name}`} variant="outline">Наблюдатель: {name}</Badge>)}
                        {meta?.recurrence?.enabled && <Badge variant="outline"><span className="ld-recurrence-badge">Повтор · {meta.recurrence.frequency === "daily" ? "день" : meta.recurrence.frequency === "weekly" ? "неделя" : meta.recurrence.frequency === "monthly" ? "месяц" : "год"}</span></Badge>}
                        {meta?.attachments?.map((file) => <Badge key={file.id} variant="outline">{file.name}</Badge>)}
                      </div>
                    </td>
                    <td suppressHydrationWarning>{task.dueDate ? formatDateTime(task.dueDate) : "—"}</td>
                    <td>{task.owner || "—"}</td>
                    <td>
                      {meta?.status === DRAFT_STATUS ? (
                        <Badge variant="outline" className="ld-draft-badge">{DRAFT_STATUS}</Badge>
                      ) : (
                        <Select value={meta?.status ?? "Новая"} onValueChange={(status) => changeStatus(task.id, status)} disabled={updating === task.id}>
                          <SelectTrigger size="sm" aria-label={`Статус задачи ${task.title}`} data-status={meta?.status ?? "Новая"}><SelectValue /></SelectTrigger>
                          <SelectContent><SelectGroup>{taskStatuses.map((status) => <SelectItem key={status} value={status}>{taskStatusLabel(status)}</SelectItem>)}</SelectGroup></SelectContent>
                        </Select>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
