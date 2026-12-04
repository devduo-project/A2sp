"use client"

import { useState } from "react"
import { CircleCheck, UserRound } from "lucide-react"
import { toast } from "sonner"
import type { Lead } from "@/components/lead-card"
import { EmployeePicker, initials } from "@/components/lead-detail/employee-picker"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { employees } from "@/lib/employees"
import { formatAddress } from "@/lib/lead-details"
import { leadServices } from "@/lib/lead-services"
import { employeeId, nextActionOptions, qualificationOptions, qualificationTaskTitle, targetStage, type Qualification, type QualificationTask } from "@/lib/qualification-task"

const objectFields = [
  ["area", "Площадь объекта, м²", "input"],
  ["floors", "Этажность", "input"],
  ["volume", "Строительный объём, м³", "input"],
  ["projectDocumentation", "Проектная документация", "textarea"],
  ["previousSurvey", "Данные предыдущего обследования", "textarea"],
  ["constructionSolutions", "Предварительные сведения о конструктивных решениях", "textarea"],
  ["objectCondition", "Информация о состоянии объекта", "textarea"],
  ["renovationHistory", "Сведения о ремонте или реконструкции", "textarea"],
  ["comment", "Дополнительные сведения и комментарии", "textarea"],
] as const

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

export function QualificationTaskDialog({
  open,
  lead,
  task,
  onOpenChange,
  onTaskChange,
  onLeadChange,
  onComplete,
}: {
  open: boolean
  lead: Lead
  task: QualificationTask
  onOpenChange: (open: boolean) => void
  onTaskChange: (patch: Partial<QualificationTask>) => void
  onLeadChange: (patch: Partial<Lead>) => void
  onComplete: (qualification: Qualification) => void
}) {
  const [pending, setPending] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const assignee = employees.find((name) => employeeId(name) === task.assigneeId) ?? ""
  const status = quoteStatusValue(lead.quoteStatus)
  const address = formatAddress(lead.address)
  const amount = normalizeAmount(lead.value)
  const isOtherRequest = lead.request === "Другой запрос"
  const hasObjectInformation = Boolean(
    lead.objectName?.trim() || address.trim() || Object.values(lead.details ?? {}).some((value) => typeof value === "string" && value.trim()),
  )

  const updateTask = (patch: Partial<QualificationTask>) => {
    onTaskChange(patch)
    setErrors((current) => ({
      ...current,
      ...(patch.assigneeId !== undefined ? { assignee: "" } : {}),
      ...(patch.qualification !== undefined ? { qualification: "" } : {}),
      ...(patch.nextAction !== undefined ? { nextAction: "" } : {}),
      ...(patch.contactDate !== undefined ? { contactDate: "" } : {}),
      ...(patch.description !== undefined ? { description: "" } : {}),
      ...(patch.otherRequestDescription !== undefined ? { otherRequestDescription: "" } : {}),
    }))
  }
  const updateLead = (patch: Partial<Lead>) => {
    onLeadChange(patch)
    setErrors((current) => ({
      ...current,
      ...(patch.request !== undefined ? { service: "" } : {}),
      ...(patch.quoteStatus !== undefined ? { quoteStatus: "" } : {}),
      ...(patch.value !== undefined ? { amount: "" } : {}),
      ...(patch.objectName !== undefined || patch.address !== undefined || patch.details !== undefined ? { object: "" } : {}),
    }))
  }
  const updateDetails = (key: string, value: string) => updateLead({ details: { ...(lead.details ?? {}), [key]: value } })
  const updateAddress = (value: string) => {
    const [city = "", street = "", building = "", ...rest] = value.split(",").map((part) => part.trim())
    updateLead({ address: { city, street, building, additional: rest.join(", ") } })
  }

  const finish = async () => {
    const nextErrors: Record<string, string> = {}
    if (!task.assigneeId || !assignee) nextErrors.assignee = "Выберите ответственного"
    if (!task.description?.trim()) nextErrors.description = "Заполните описание задачи"
    if (!task.qualification) nextErrors.qualification = "Выберите квалификацию запроса"
    if (isOtherRequest) {
      if (!task.otherRequestDescription?.trim()) nextErrors.otherRequestDescription = "Опишите запрос заказчика"
    } else if (!lead.request.trim() || !(leadServices as readonly string[]).includes(lead.request)) {
      nextErrors.service = "Выберите услугу из справочника или укажите другой запрос"
    }
    if (!hasObjectInformation) nextErrors.object = "Добавьте исходные данные по объекту или запросу"
    if (!task.nextAction) nextErrors.nextAction = "Выберите дальнейшее действие"
    if (!isValidDate(task.contactDate)) nextErrors.contactDate = "Укажите корректную дату следующего контакта"
    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors)
      return
    }
    if (!task.qualification) return
    setPending(true)
    await new Promise((resolve) => window.setTimeout(resolve, 550))
    onComplete(task.qualification)
    setPending(false)
    toast.success("Задача завершена", { description: `Лид переведён на этап «${targetStage(task.qualification)}»` })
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
              <button type="button" className="qualification-assignee" aria-label="Выбрать ответственного" aria-invalid={Boolean(errors.assignee)}>
                <UserRound aria-hidden="true" />
                {assignee ? <span className="qualification-assignee-value"><span className="task-create-avatar">{initials(assignee)}</span>{assignee}</span> : <span>Выберите сотрудника</span>}
                <span className="qualification-chevron">Изменить</span>
              </button>
            </EmployeePicker>
            {errors.assignee && <p className="qualification-error" role="alert">{errors.assignee}</p>}
          </section>

          <section className="qualification-section" data-invalid={Boolean(errors.description) || undefined}>
            <h3>Описание задачи <span className="qualification-required">Обязательно</span></h3>
            <Textarea value={task.description ?? ""} onChange={(event) => updateTask({ description: event.target.value })} maxLength={2000} rows={3} aria-label="Описание задачи" aria-invalid={Boolean(errors.description)} />
            {errors.description && <p className="qualification-error" role="alert">{errors.description}</p>}
          </section>

          <section className="qualification-section" data-invalid={Boolean(errors.qualification) || undefined}>
            <h3>Квалификация запроса</h3>
            <div className="qualification-choice-grid" role="radiogroup" aria-label="Квалификация запроса" aria-required="true">
              {qualificationOptions.map((option) => (
                <label key={option} className="qualification-choice" data-selected={task.qualification === option || undefined}>
                  <input className="qualification-radio-input" type="radio" name="qualification" value={option} checked={task.qualification === option} onChange={() => updateTask({ qualification: option })} />
                  <span className="qualification-radio-indicator" aria-hidden="true" />{option}
                </label>
              ))}
            </div>
            {errors.qualification && <p className="qualification-error" role="alert">{errors.qualification}</p>}
          </section>

          <section className="qualification-section" data-invalid={Boolean(errors.service || errors.otherRequestDescription) || undefined}>
            <h3>Услуга / запрос заказчика</h3>
            <Select value={!isOtherRequest && (leadServices as readonly string[]).includes(lead.request) ? lead.request : ""} onValueChange={(request) => {
              updateLead({ request })
              updateTask({ otherRequestDescription: "" })
            }}>
              <SelectTrigger aria-label="Услуга или запрос заказчика" aria-invalid={Boolean(errors.service)}><SelectValue placeholder="Выберите услугу из справочника" /></SelectTrigger>
              <SelectContent><SelectGroup>{leadServices.map((service) => <SelectItem key={service} value={service}>{service}</SelectItem>)}</SelectGroup></SelectContent>
            </Select>
            <label className="qualification-choice qualification-service-other" data-selected={isOtherRequest || undefined}>
              <input className="qualification-radio-input" type="radio" name="service-choice" value="Другой запрос" checked={isOtherRequest} onChange={() => updateLead({ request: "Другой запрос" })} />
              <span className="qualification-radio-indicator" aria-hidden="true" />Другой запрос
            </label>
            {isOtherRequest && <label className="qualification-date-field qualification-request-description"><span>Опишите запрос заказчика <span className="qualification-required">Обязательно</span></span><Textarea value={task.otherRequestDescription ?? ""} onChange={(event) => updateTask({ otherRequestDescription: event.target.value })} rows={3} aria-label="Опишите запрос заказчика" aria-invalid={Boolean(errors.otherRequestDescription)} />{errors.otherRequestDescription && <small className="qualification-error" role="alert">{errors.otherRequestDescription}</small>}</label>}
            {errors.service && <p className="qualification-error" role="alert">{errors.service}</p>}
          </section>

          <section className="qualification-section" data-invalid={Boolean(errors.object) || undefined}>
            <h3>Исходные данные по объекту</h3>
            <div className="qualification-object-grid">
              <label>
                <span>Название объекта</span>
                <Input value={lead.objectName ?? ""} onChange={(event) => updateLead({ objectName: event.target.value })} aria-label="Название объекта" />
              </label>
              <label>
                <span>Адрес</span>
                <Input value={address} onChange={(event) => updateAddress(event.target.value)} aria-label="Адрес объекта" />
              </label>
              {objectFields.map(([key, label, kind]) => (
                <label key={key} className={kind === "textarea" ? "qualification-wide" : ""}>
                  <span>{label}</span>
                  {kind === "input" ? <Input inputMode={key === "area" || key === "volume" ? "decimal" : "numeric"} value={(lead.details as Record<string, string> | undefined)?.[key] ?? ""} onChange={(event) => updateDetails(key, event.target.value)} aria-label={label} /> : <Textarea value={(lead.details as Record<string, string> | undefined)?.[key] ?? ""} onChange={(event) => updateDetails(key, event.target.value)} aria-label={label} rows={2} />}
                </label>
              ))}
            </div>
            {errors.object && <p className="qualification-error" role="alert">{errors.object}</p>}
          </section>

          <section className="qualification-section" data-invalid={Boolean(errors.nextAction || errors.contactDate) || undefined}>
            <h3>Выберите дальнейшее действие</h3>
            <div className="qualification-actions" role="radiogroup" aria-label="Дальнейшее действие" aria-required="true">
              {nextActionOptions.map((option) => <label key={option} className="qualification-action-choice" data-selected={task.nextAction === option || undefined}><input className="qualification-radio-input" type="radio" name="next-action" value={option} checked={task.nextAction === option} onChange={() => updateTask({ nextAction: option })} /><span className="qualification-radio-indicator" aria-hidden="true" />{option}</label>)}
            </div>
            <label className="qualification-date-field">
              <span>Дата следующего контакта <span className="qualification-required">Обязательно</span></span>
              <Input type="date" value={task.contactDate ?? ""} aria-invalid={Boolean(errors.contactDate)} onChange={(event) => updateTask({ contactDate: event.target.value })} />
              {errors.contactDate && <small className="qualification-error" role="alert">{errors.contactDate}</small>}
            </label>
            {errors.nextAction && <p className="qualification-error" role="alert">{errors.nextAction}</p>}
          </section>

          <section className="qualification-section">
            <h3>Статус КП и сумма</h3>
            <div className="qualification-kp-row">
              <label className="qualification-amount">
                <span>Сумма КП</span>
                <Input type="number" min="0" step="1" inputMode="numeric" value={amount} aria-label="Сумма КП" onChange={(event) => updateLead({ value: normalizeAmount(event.target.value) })} />
                <span className="qualification-currency">₽</span>
              </label>
              <label className="qualification-kp-status">
                <span>Статус КП</span>
                <Select value={status} onValueChange={(value) => updateLead({ quoteStatus: value === "Отправлено" ? "КП отправлено" : "КП озвучено" })}>
                  <SelectTrigger aria-label="Статус КП"><SelectValue placeholder="Не выбран" /></SelectTrigger>
                  <SelectContent><SelectGroup><SelectItem value="Озвучено">Озвучено</SelectItem><SelectItem value="Отправлено">Отправлено</SelectItem></SelectGroup></SelectContent>
                </Select>
              </label>
            </div>
          </section>

          <DialogFooter className="qualification-footer">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Отмена</Button>
            {task.status === "Выполнена" ? <Button type="button" variant="secondary" disabled><CircleCheck data-icon="inline-start" />Задача выполнена</Button> : <Button type="button" disabled={pending} onClick={() => void finish()}>{pending ? "Сохранение…" : "Завершить задачу"}</Button>}
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  )
}
