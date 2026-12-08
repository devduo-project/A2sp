"use client"

import { useState } from "react"
import { Check } from "lucide-react"
import { toast } from "sonner"
import { updateLeadDetails } from "@/app/actions/lead-details"
import type { TaskListItem } from "@/app/actions/tasks"
import type { Lead } from "@/components/lead-card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { COMPLETED_STATUS, CURRENT_EMPLOYEE, formatDateTime, taskContexts, taskStatuses, taskStatusLabel } from "@/lib/lead-details"

const recurrenceLabels = { daily: "Каждый день", weekly: "Каждую неделю", monthly: "Каждый месяц", yearly: "Каждый год" } as const

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="tasks-detail-field">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  )
}

export function TaskDetailDialog({
  item,
  onOpenChange,
  onOpenEntity,
  onChanged,
  onLocalStatusChange,
}: {
  item: TaskListItem
  onOpenChange: (open: boolean) => void
  onOpenEntity: (entity: NonNullable<TaskListItem["entity"]>) => void
  onChanged: (lead: Lead) => void
  onLocalStatusChange?: (status: string) => void
}) {
  const [pending, setPending] = useState(false)
  const { meta } = item
  const context = taskContexts.find((entry) => entry.id === item.context)?.label ?? "Лиды"

  const changeStatus = async (status: string) => {
    if (status === item.status || pending) return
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

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="tasks-detail-dialog">
        <DialogHeader>
          <DialogTitle>{item.title || "Без названия"}</DialogTitle>
          <DialogDescription>{context}</DialogDescription>
        </DialogHeader>

        <dl className="tasks-detail-grid">
          <Field label="Статус">
            <Select value={item.status} onValueChange={(status) => void changeStatus(status)} disabled={pending}>
              <SelectTrigger aria-label="Статус задачи"><SelectValue /></SelectTrigger>
              <SelectContent><SelectGroup>{taskStatuses.map((status) => <SelectItem key={status} value={status}>{taskStatusLabel(status)}</SelectItem>)}</SelectGroup></SelectContent>
            </Select>
          </Field>
          <Field label="Крайний срок">{item.dueDate ? formatDateTime(item.dueDate) : "Без срока"}</Field>
          <Field label="Приоритет">{item.priority || "—"}</Field>
          <Field label="Постановщик">{meta.creatorId === "crm-prototype-user" ? CURRENT_EMPLOYEE : "—"}</Field>
          <Field label="Исполнитель">{item.executor || "—"}</Field>
          <Field label="Соисполнители">{meta.coExecutors?.length ? meta.coExecutors.join(", ") : "—"}</Field>
          <Field label="Наблюдатели">{meta.observers?.length ? meta.observers.join(", ") : "—"}</Field>
          <Field label="Повторение">
            {meta.recurrence ? `${recurrenceLabels[meta.recurrence.frequency]} · с ${meta.recurrence.startDate} · ${meta.recurrence.endDate || "бессрочно"}` : "Не повторяется"}
          </Field>
        </dl>

        {item.entity && (
          <Button type="button" variant="outline" className="tasks-detail-entity" onClick={() => item.entity && onOpenEntity(item.entity)}>
            {item.entity.kind === "lead" ? "Открыть лид" : "Открыть сделку"}: {item.entity.name}
          </Button>
        )}

        <section aria-label="Описание">
          <h3 className="tasks-detail-heading">Описание</h3>
          <p className="tasks-detail-text">{item.description || "Описание не указано"}</p>
        </section>

        {meta.attachments && meta.attachments.length > 0 && (
          <section aria-label="Вложения">
            <h3 className="tasks-detail-heading">Вложения</h3>
            <ul className="tasks-detail-files">{meta.attachments.map((file) => <li key={file.id}><Badge variant="secondary">{file.name}</Badge></li>)}</ul>
          </section>
        )}

        <div className="tasks-detail-footer">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Закрыть</Button>
          {item.status !== COMPLETED_STATUS && (
            <Button type="button" onClick={() => void changeStatus(COMPLETED_STATUS)} disabled={pending}><Check data-icon="inline-start" />Завершить задачу</Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
