"use client"

import { useMemo, useState } from "react"
import { Check, Maximize2, Minimize2, Plus, Repeat, X } from "lucide-react"
import { toast } from "sonner"
import { updateLeadDetails } from "@/app/actions/lead-details"
import type { DealRecord } from "@/app/actions/deals"
import type { TaskListItem } from "@/app/actions/tasks"
import { DealBasisPicker } from "@/components/tasks/deal-basis-picker"
import type { Lead } from "@/components/lead-card"
import { TaskCommentsPanel, TaskAvatar } from "@/components/tasks/task-comments-panel"
import { ExpandSection } from "@/components/tasks/task-expand-section"
import { AttachmentList, TaskResultDialog } from "@/components/tasks/task-result-dialog"
import { Button } from "@/components/ui/button"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { COMPLETED_STATUS, formatDateTime, taskContexts, taskStatuses, taskStatusLabel } from "@/lib/lead-details"
import { describeRecurrence, extraParticipants, formatDay, regularRow } from "@/lib/task-list"
import { subtaskProgress, type Subtask } from "@/lib/task-subtasks"
import { newEntry, type AttachedFile, type TaskComment, type TaskResult } from "@/lib/task-workspace"
import { cn } from "@/lib/utils"
import "@/components/tasks/task-workspace.css"

function Field({ label, wide, children }: { label: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <div className={cn("tw-field", wide && "is-wide")}>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  )
}

export function TaskDetailDialog({
  item,
  subtasks,
  relatedTasks,
  results,
  comments,
  onOpenChange,
  onOpenEntity,
  onOpenTask,
  onChanged,
  onDealCreated,
  onLocalStatusChange,
  onToggleSubtask,
  onAddResult,
  onAddComment,
}: {
  item: TaskListItem
  subtasks: Subtask[]
  relatedTasks: { id: number; title: string }[]
  results: TaskResult[]
  comments: TaskComment[]
  onOpenChange: (open: boolean) => void
  onOpenEntity: (entity: NonNullable<TaskListItem["entity"]>) => void
  onOpenTask: (id: number) => void
  onChanged: (lead: Lead) => void
  onDealCreated?: (deal: DealRecord) => void
  onLocalStatusChange?: (status: string) => void
  onToggleSubtask: (subtaskId: string) => void
  onAddResult: (result: TaskResult) => void
  onAddComment: (comment: TaskComment) => void
}) {
  const [pending, setPending] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [resultOpen, setResultOpen] = useState(false)
  const { meta } = item
  const row = useMemo(() => regularRow(item), [item])
  const context = taskContexts.find((entry) => entry.id === item.context)?.label ?? "Лиды"
  const extras = extraParticipants(row)
  const progress = subtaskProgress(subtasks)
  const hasDescription = item.description.trim().length > 0
  const attachments = meta.attachments ?? []
  const isBasisTask = meta.kind === "deal-basis"

  const changeStatus = async (status: string) => {
    if (status === item.status || pending) return
    if (isBasisTask && status === COMPLETED_STATUS) {
      toast.info("Выберите основание для перехода в сделку", { description: "Задача завершится автоматически после выбора" })
      return
    }
    if (onLocalStatusChange) {
      onLocalStatusChange(status)
      return
    }
    setPending(true)
    try {
      const updated = await updateLeadDetails(item.hostLeadId, { details: { taskMeta: { [item.id]: { ...meta, status: status as typeof meta.status } } } })
      onChanged(updated)
      toast.success(status === COMPLETED_STATUS ? "Задача завершена" : "Статус обновлён")
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : ""
      toast.error(!message || message.startsWith("An error occurred") ? "Не удалось изменить статус. Попробуйте ещё раз." : message)
    } finally {
      setPending(false)
    }
  }

  const saveResult = (text: string, files: AttachedFile[]) => {
    onAddResult(newEntry(text, files))
    setResultOpen(false)
    toast.success("Результат сохранён")
  }

  const deadline = row.recurrence ? (
    <span className="tw-recurrence"><Repeat aria-hidden="true" />{describeRecurrence(row.recurrence)}<span className="tw-muted"> · с {formatDay(row.recurrence.startDate)}</span></span>
  ) : item.dueDate ? (
    formatDateTime(item.dueDate)
  ) : (
    <span className="tw-muted">Без срока</span>
  )

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="tw" showCloseButton={false} aria-describedby="task-workspace-description">
        <DialogDescription id="task-workspace-description" className="sr-only">Рабочая область задачи: информация, результаты и комментарии</DialogDescription>
        <header className="tw-head">
          <div className="tw-head-title">
            <DialogTitle>{item.title || "Без названия"}</DialogTitle>
            <span className="tasks-status" data-status={item.status}>{taskStatusLabel(item.status)}</span>
          </div>
          <div className="tw-head-actions">
            <Button type="button" variant="outline" aria-pressed={expanded} onClick={() => setExpanded((value) => !value)}>
              {expanded ? <Minimize2 data-icon="inline-start" /> : <Maximize2 data-icon="inline-start" />}
              <span className="tw-head-label">{expanded ? "Показать комментарии" : "Развернуть на весь экран"}</span>
            </Button>
            <DialogClose asChild>
              <Button type="button" variant="outline" size="icon" aria-label="Закрыть задачу"><X /></Button>
            </DialogClose>
          </div>
        </header>

        <div className="tw-body" data-expanded={expanded}>
          <section className="tw-panel tw-info" aria-label="Информация о задаче">
            <div className="tw-scroll">
              <dl className="tw-grid">
                <Field label="Постановщик">{row.creator}</Field>
                <Field label="Исполнитель">{item.executor || <span className="tw-muted">Не указан</span>}</Field>
                <Field label="Сроки">{deadline}</Field>
                <Field label="Статус">
                  <Select value={item.status} onValueChange={(status) => void changeStatus(status)} disabled={pending}>
                    <SelectTrigger aria-label="Статус задачи" className="tw-status-select"><SelectValue /></SelectTrigger>
                    <SelectContent><SelectGroup>{taskStatuses.map((status) => <SelectItem key={status} value={status}>{taskStatusLabel(status)}</SelectItem>)}</SelectGroup></SelectContent>
                  </Select>
                </Field>
                <Field label="Дата создания">{formatDateTime(item.createdAt)}</Field>
                <Field label="Контекст">
                  <span>{context}</span>
                  {item.entity && (
                    <button type="button" className="tw-link" onClick={() => item.entity && onOpenEntity(item.entity)}>{item.entity.name}</button>
                  )}
                </Field>
                {relatedTasks.length > 0 && (
                  <Field label="Связанные задачи" wide>
                    <ul className="tw-related">
                      {relatedTasks.map((task) => (
                        <li key={task.id}><button type="button" className="tw-link" onClick={() => onOpenTask(task.id)}>{task.title || "Без названия"}</button></li>
                      ))}
                    </ul>
                  </Field>
                )}
              </dl>

              {extras.length > 0 && (
                <ExpandSection title="Другие участники" summary={` (${extras.length})`} defaultOpen={false} compact>
                  <ul className="tw-people">
                    {extras.map((person) => (
                      <li key={`${person.role}-${person.name}`}><TaskAvatar name={person.name} /><span>{person.name}</span><span className="tw-muted">{person.role}</span></li>
                    ))}
                  </ul>
                </ExpandSection>
              )}

              {isBasisTask && (
                <DealBasisPicker taskId={item.id} completedBasis={meta.dealBasis} dealId={meta.dealId} onConverted={(deal, lead) => { onChanged(lead); onDealCreated?.(deal) }} />
              )}

              {hasDescription && (
                <ExpandSection title="Описание задачи">
                  <p className="tw-text">{item.description}</p>
                </ExpandSection>
              )}

              {attachments.length > 0 && (
                <ExpandSection title="Вложения">
                  <AttachmentList files={attachments.map(({ id, name, size }) => ({ id, name, size }))} />
                </ExpandSection>
              )}

              {subtasks.length > 0 && (
                <ExpandSection title="Подзадачи" summary={` (${progress.done} / ${progress.total})`} progress={progress.percent}>
                  <ul className="tw-subtasks">
                    {subtasks.map((subtask) => (
                      <li key={subtask.id} data-done={subtask.done}>
                        <button type="button" role="checkbox" aria-checked={subtask.done} aria-label={subtask.title} className="tw-check" onClick={() => onToggleSubtask(subtask.id)}>
                          {subtask.done && <Check aria-hidden="true" />}
                        </button>
                        <span className="tw-subtask-title">{subtask.title}</span>
                        {subtask.dueDate && <span className="tw-muted">{formatDateTime(subtask.dueDate)}</span>}
                      </li>
                    ))}
                  </ul>
                </ExpandSection>
              )}

              {results.length > 0 && (
                <section className="tw-results" aria-label="Результаты">
                  <h3 className="tw-results-title">Результаты</h3>
                  <ul>
                    {results.map((result) => (
                      <li key={result.id} className="tw-result">
                        <header>
                          <TaskAvatar name={result.author} />
                          <strong>{result.author}</strong>
                          <time dateTime={result.createdAt}>{formatDateTime(result.createdAt)}</time>
                        </header>
                        <p className="tw-text">{result.text}</p>
                        <AttachmentList files={result.files} />
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
            <footer className="tw-panel-footer">
              <Button type="button" onClick={() => setResultOpen(true)}><Plus data-icon="inline-start" />Добавить результат</Button>
              {item.status !== COMPLETED_STATUS && !isBasisTask && (
                <Button type="button" variant="outline" onClick={() => void changeStatus(COMPLETED_STATUS)} disabled={pending}><Check data-icon="inline-start" />Завершить задачу</Button>
              )}
            </footer>
          </section>

          <section className="tw-panel tw-comments" aria-label="Комментарии к задаче" inert={expanded}>
            <TaskCommentsPanel comments={comments} onSend={(text, files) => onAddComment(newEntry(text, files))} />
          </section>
        </div>

        {resultOpen && <TaskResultDialog onClose={() => setResultOpen(false)} onSave={saveResult} />}
      </DialogContent>
    </Dialog>
  )
}
