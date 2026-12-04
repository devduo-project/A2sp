"use client"

import { useRef, useState } from "react"
import { CircleCheck, UserRound } from "lucide-react"
import { toast } from "sonner"
import type { Lead } from "@/components/lead-card"
import { EmployeePicker, initials } from "@/components/lead-detail/employee-picker"
import { QualificationObjectSection } from "@/components/lead-detail/qualification-object-section"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { employees } from "@/lib/employees"
import { historyEntry } from "@/lib/lead-details"
import { leadServices } from "@/lib/lead-services"
import {
  employeeId,
  nextActionOptions,
  qualificationOptions,
  qualificationTaskTitle,
  relatedTaskAction,
  resolveLeadStage,
  type Qualification,
  type QualificationResult,
  type QualificationTask,
} from "@/lib/qualification-task"

function quoteStatusValue(value: string | undefined) {
  if (value === "КП отправлено") return "Отправлено"
  if (value === "КП озвучено") return "Озвучено"
  return ""
}

function normalizeAmount(value: string) {
  return value.replace(/\D/g, "")
}

function isValidDate(value: string | undefined) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [year, month, day] = value.split("-").map(Number)
  const date = new Date(year, month - 1, day)
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
}

function RequiredMark() {
  return <span className="qualification-required" aria-hidden="true">*</span>
}

export function QualificationTaskDialog({
  open,
  lead,
  task,
  onOpenChange,
  onTaskChange,
  onLeadChange,
  onComplete,
  onAddRelatedTask,
}: {
  open: boolean
  lead: Lead
  task: QualificationTask
  onOpenChange: (open: boolean) => void
  onTaskChange: (patch: Partial<QualificationTask>) => void
  onLeadChange: (patch: Partial<Lead>) => void
  onComplete: (result: QualificationResult) => void
  onAddRelatedTask: () => void
}) {
  const [pending, setPending] = useState(false)
  const submitting = useRef(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const assignee = employees.find((name) => employeeId(name) === task.assigneeId) ?? ""
  const status = quoteStatusValue(lead.quoteStatus)
  const amount = normalizeAmount(lead.value)
  const isOtherRequest = lead.request === "Другой запрос"

  const updateTask = (patch: Partial<QualificationTask>) => {
    onTaskChange(patch)
    setErrors((current) => ({
      ...current,
      ...(patch.qualification !== undefined ? { qualification: "" } : {}),
      ...(patch.contactDate !== undefined ? { contactDate: "" } : {}),
      ...(patch.otherRequestDescription !== undefined ? { otherRequestDescription: "" } : {}),
    }))
  }
  const updateLead = (patch: Partial<Lead>) => {
    onLeadChange(patch)
    if (patch.request !== undefined) setErrors((current) => ({ ...current, service: "" }))
  }

  const stagePatch = (qualification: Qualification | undefined, quoteStatus: string | undefined): Partial<Lead> => {
    if (!qualification) return {}
    const stage = resolveLeadStage(qualification, quoteStatus)
    if (stage === lead.stage) return {}
    const details = lead.details ?? {}
    return {
      stage,
      days: 0,
      stageEnteredAt: new Date().toISOString(),
      details: { ...details, history: [...(details.history ?? []), historyEntry("Изменён этап лида", lead.stage, stage)] },
    }
  }

  const selectQualification = (qualification: Qualification) => {
    updateTask({ qualification })
    const patch = stagePatch(qualification, lead.quoteStatus)
    if (patch.stage) onLeadChange(patch)
  }

  const selectQuoteStatus = (value: string) => {
    const quoteStatus = value === "Отправлено" ? "КП отправлено" : "КП озвучено"
    onLeadChange({ quoteStatus, ...(task.qualification === "Целевой" ? stagePatch(task.qualification, quoteStatus) : {}) })
  }

  const finish = async () => {
    if (submitting.current || task.status === "Выполнена") return
    const nextErrors: Record<string, string> = {}
    if (!task.qualification) nextErrors.qualification = "Выберите квалификацию запроса"
    if (isOtherRequest) {
      if (!task.otherRequestDescription?.trim()) nextErrors.otherRequestDescription = "Опишите запрос заказчика"
    } else if (!lead.request.trim() || !(leadServices as readonly string[]).includes(lead.request)) {
      nextErrors.service = "Выберите услугу из справочника или укажите другой запрос"
    }
    if (!isValidDate(task.contactDate)) nextErrors.contactDate = "Укажите корректную дату следующего контакта"
    if (Object.keys(nextErrors).length || !task.qualification) {
      setErrors(nextErrors)
      return
    }
    submitting.current = true
    setPending(true)
    try {
      await new Promise((resolve) => window.setTimeout(resolve, 450))
      onComplete({ qualification: task.qualification, nextAction: task.nextAction })
      toast.success("Задача завершена", { description: `Лид переведён на этап «${resolveLeadStage(task.qualification, lead.quoteStatus)}»` })
      onOpenChange(false)
    } finally {
      submitting.current = false
      setPending(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="qualification-dialog" aria-describedby={undefined}>
        <DialogHeader>
          <div className="qualification-dialog-heading">
            <div>
              <DialogTitle>{qualificationTaskTitle}</DialogTitle>
              <p>{lead.company} · {lead.id}</p>
            </div>
            <Badge className="system-task-badge">Системная задача</Badge>
          </div>
        </DialogHeader>

        <div className="qualification-form">
          <section className="qualification-section">
            <h3>Ответственный</h3>
            <EmployeePicker current={assignee} onSelect={(name) => updateTask({ assigneeId: employeeId(name) })}>
              <button type="button" className="qualification-assignee" aria-label="Выбрать ответственного">
                <UserRound aria-hidden="true" />
                {assignee ? <span className="qualification-assignee-value"><span className="task-create-avatar">{initials(assignee)}</span>{assignee}</span> : <span>Выберите сотрудника</span>}
                <span className="qualification-chevron">Изменить</span>
              </button>
            </EmployeePicker>
          </section>

          <section className="qualification-section" data-invalid={Boolean(errors.qualification) || undefined}>
            <h3>Квалификация запроса <RequiredMark /></h3>
            <div className="qualification-choice-grid" role="radiogroup" aria-label="Квалификация запроса" aria-required="true">
              {qualificationOptions.map((option) => (
                <label key={option} className="qualification-choice" data-selected={task.qualification === option || undefined}>
                  <input className="qualification-radio-input" type="radio" name="qualification" value={option} checked={task.qualification === option} onChange={() => selectQualification(option)} />
                  {option}
                </label>
              ))}
            </div>
            {errors.qualification && <p className="qualification-error" role="alert">{errors.qualification}</p>}
          </section>

          <section className="qualification-section" data-invalid={Boolean(errors.service || errors.otherRequestDescription) || undefined}>
            <h3>Услуга / запрос заказчика <RequiredMark /></h3>
            <Select value={!isOtherRequest && (leadServices as readonly string[]).includes(lead.request) ? lead.request : ""} onValueChange={(request) => {
              updateLead({ request })
              updateTask({ otherRequestDescription: "" })
            }}>
              <SelectTrigger aria-label="Услуга или запрос заказчика" aria-invalid={Boolean(errors.service)}><SelectValue placeholder="Выберите услугу из справочника" /></SelectTrigger>
              <SelectContent><SelectGroup>{leadServices.map((service) => <SelectItem key={service} value={service}>{service}</SelectItem>)}</SelectGroup></SelectContent>
            </Select>
            <label className="qualification-choice qualification-service-other" data-selected={isOtherRequest || undefined}>
              <input className="qualification-radio-input" type="radio" name="service-choice" value="Другой запрос" checked={isOtherRequest} onChange={() => updateLead({ request: "Другой запрос" })} />
              Другой запрос
            </label>
            {isOtherRequest && (
              <label className="qualification-date-field qualification-request-description">
                <span>Опишите запрос заказчика <RequiredMark /></span>
                <Textarea value={task.otherRequestDescription ?? ""} onChange={(event) => updateTask({ otherRequestDescription: event.target.value })} rows={3} aria-invalid={Boolean(errors.otherRequestDescription)} />
                {errors.otherRequestDescription && <small className="qualification-error" role="alert">{errors.otherRequestDescription}</small>}
              </label>
            )}
            {errors.service && <p className="qualification-error" role="alert">{errors.service}</p>}
          </section>

          <QualificationObjectSection lead={lead} onLeadChange={onLeadChange} />

          <section className="qualification-section" data-invalid={Boolean(errors.contactDate) || undefined}>
            <h3>Выберите дальнейшее действие</h3>
            <div className="qualification-actions" role="radiogroup" aria-label="Дальнейшее действие">
              {nextActionOptions.map((option) => (
                <label key={option} className="qualification-action-choice" data-selected={task.nextAction === option || undefined}>
                  <input
                    className="qualification-radio-input"
                    type="radio"
                    name="next-action"
                    value={option}
                    checked={task.nextAction === option}
                    onChange={() => updateTask({ nextAction: option })}
                    onClick={() => { if (option === relatedTaskAction) onAddRelatedTask() }}
                  />
                  {option}
                </label>
              ))}
            </div>
            <label className="qualification-date-field">
              <span>Дата следующего контакта <RequiredMark /></span>
              <Input type="date" value={task.contactDate ?? ""} aria-required="true" aria-invalid={Boolean(errors.contactDate)} onChange={(event) => updateTask({ contactDate: event.target.value })} />
              {errors.contactDate && <small className="qualification-error" role="alert">{errors.contactDate}</small>}
            </label>
          </section>

          <section className="qualification-section">
            <h3>Статус КП и сумма</h3>
            <div className="qualification-kp-row">
              <label className="qualification-amount">
                <span>Сумма КП</span>
                <Input type="number" min="0" step="1" inputMode="numeric" value={amount} onChange={(event) => updateLead({ value: normalizeAmount(event.target.value) })} />
                <span className="qualification-currency">₽</span>
              </label>
              <label className="qualification-kp-status">
                <span>Статус КП</span>
                <Select value={status} onValueChange={selectQuoteStatus}>
                  <SelectTrigger aria-label="Статус КП"><SelectValue placeholder="Не выбран" /></SelectTrigger>
                  <SelectContent><SelectGroup><SelectItem value="Озвучено">Озвучено</SelectItem><SelectItem value="Отправлено">Отправлено</SelectItem></SelectGroup></SelectContent>
                </Select>
              </label>
            </div>
          </section>

          <DialogFooter className="qualification-footer">
            {task.status === "Выполнена"
              ? <Button type="button" variant="secondary" disabled><CircleCheck data-icon="inline-start" />Задача выполнена</Button>
              : <Button type="button" disabled={pending} onClick={() => void finish()}>{pending ? "Сохранение…" : "Задача выполнена"}</Button>}
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Выйти</Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  )
}
