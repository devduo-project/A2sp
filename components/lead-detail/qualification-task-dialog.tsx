"use client"

import { useState } from "react"
import { Check, CircleCheck, UserRound } from "lucide-react"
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
  ["objectName", "Наименование объекта", "input"],
  ["volume", "Строительный объём, м³", "input"],
  ["area", "Площадь, м²", "input"],
  ["floors", "Этажность", "input"],
  ["address", "Местоположение / адрес", "input"],
  ["constructionSolutions", "Предварительные сведения о конструктивных решениях", "textarea"],
  ["projectDocumentation", "Проектная документация", "textarea"],
  ["previousSurvey", "Результаты предыдущих обследований", "textarea"],
  ["objectCondition", "Информация о состоянии объекта", "textarea"],
  ["renovationHistory", "Сведения о ремонте или реконструкции", "textarea"],
] as const

function isBuildingSurvey(service: string) {
  return service.toLocaleLowerCase("ru-RU").includes("обследование здан")
}

function quoteStatusValue(value: string | undefined) {
  if (value === "КП отправлено") return "Отправлено"
  if (value === "КП озвучено") return "Озвучено"
  return ""
}

function normalizeAmount(value: string) {
  return value.replace(/\D/g, "")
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
  const buildingSurvey = isBuildingSurvey(lead.request)
  const address = formatAddress(lead.address)
  const [addressDraft, setAddressDraft] = useState(address)
  const amount = normalizeAmount(lead.value)

  const updateTask = (patch: Partial<QualificationTask>) => {
    onTaskChange(patch)
    setErrors((current) => ({
      ...current,
      ...(patch.assigneeId !== undefined ? { assignee: "" } : {}),
      ...(patch.qualification !== undefined ? { qualification: "" } : {}),
      ...(patch.nextAction !== undefined ? { nextAction: "" } : {}),
      ...(patch.contactDate !== undefined ? { contactDate: "" } : {}),
    }))
  }
  const updateLead = (patch: Partial<Lead>) => {
    onLeadChange(patch)
    setErrors((current) => ({
      ...current,
      ...(patch.request !== undefined ? { service: "" } : {}),
      ...(patch.quoteStatus !== undefined ? { quoteStatus: "" } : {}),
      ...(patch.value !== undefined ? { amount: "" } : {}),
    }))
  }
  const updateDetails = (key: string, value: string) => updateLead({ details: { ...(lead.details ?? {}), [key]: value } })
  const updateAddress = (value: string) => {
    setAddressDraft(value)
    const [city = "", street = "", building = "", ...rest] = value.split(",").map((part) => part.trim())
    updateLead({ address: { city, street, building, additional: rest.join(", ") } })
  }

  const finish = async () => {
    const nextErrors: Record<string, string> = {}
    if (!task.assigneeId || !assignee) nextErrors.assignee = "Выберите ответственного"
    if (!task.qualification) nextErrors.qualification = "Выберите квалификацию запроса"
    if (!lead.request.trim()) nextErrors.service = "Выберите услугу или запрос заказчика"
    if (!task.nextAction) nextErrors.nextAction = "Выберите дальнейшее действие"
    if (task.nextAction === nextActionOptions[1] && !task.contactDate) nextErrors.contactDate = "Укажите дату следующего контакта"
    if (!status) nextErrors.quoteStatus = "Выберите статус КП"
    if (status === "Озвучено" && (!amount || Number(amount) <= 0)) nextErrors.amount = "Введите сумму КП больше нуля"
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

          <section className="qualification-section">
            <h3>Квалификация запроса</h3>
            <div className="qualification-choice-grid" role="radiogroup" aria-label="Квалификация запроса">
              {qualificationOptions.map((option) => (
                <button key={option} type="button" role="radio" aria-checked={task.qualification === option} className="qualification-choice" data-selected={task.qualification === option || undefined} onClick={() => updateTask({ qualification: option })}>
                  <span>{option}</span>{task.qualification === option && <Check aria-hidden="true" />}
                </button>
              ))}
            </div>
            {errors.qualification && <p className="qualification-error" role="alert">{errors.qualification}</p>}
          </section>

          <section className="qualification-section">
            <h3>Услуга / запрос заказчика</h3>
            <Select value={lead.request} onValueChange={(request) => updateLead({ request })}>
              <SelectTrigger aria-label="Услуга или запрос заказчика" aria-invalid={Boolean(errors.service)}><SelectValue placeholder="Выберите услугу" /></SelectTrigger>
              <SelectContent><SelectGroup>
                {lead.request && !(leadServices as readonly string[]).includes(lead.request) && <SelectItem value={lead.request}>{lead.request}</SelectItem>}
                {leadServices.map((service) => <SelectItem key={service} value={service}>{service}</SelectItem>)}
              </SelectGroup></SelectContent>
            </Select>
            {errors.service && <p className="qualification-error" role="alert">{errors.service}</p>}
          </section>

          <section className="qualification-section">
            <h3>Исходные данные по объекту</h3>
            {buildingSurvey ? (
              <div className="qualification-object-grid">
                {objectFields.map(([key, label, kind]) => (
                  <label key={key} className={kind === "textarea" ? "qualification-wide" : ""}>
                    <span>{label}</span>
                    {key === "objectName" ? <Input value={lead.objectName ?? ""} onChange={(event) => updateLead({ objectName: event.target.value })} aria-label={label} /> : key === "address" ? <Input value={addressDraft} onChange={(event) => updateAddress(event.target.value)} aria-label={label} /> : kind === "input" ? <Input inputMode={key === "volume" || key === "area" ? "decimal" : key === "floors" ? "numeric" : "text"} value={(lead.details as Record<string, string> | undefined)?.[key] ?? ""} onChange={(event) => updateDetails(key, event.target.value)} aria-label={label} /> : <Textarea value={(lead.details as Record<string, string> | undefined)?.[key] ?? ""} onChange={(event) => updateDetails(key, event.target.value)} aria-label={label} rows={2} />}
                  </label>
                ))}
              </div>
            ) : (
              <label className="qualification-object-grid qualification-single-field">
                <span>Исходные данные по объекту и запросу заказчика</span>
                <Textarea value={lead.details?.comment ?? ""} onChange={(event) => updateDetails("comment", event.target.value)} rows={4} aria-label="Исходные данные по объекту и запросу заказчика" />
              </label>
            )}
          </section>

          <section className="qualification-section">
            <h3>Выберите дальнейшее действие</h3>
            <div className="qualification-actions" role="radiogroup" aria-label="Дальнейшее действие">
              {nextActionOptions.map((option) => <button key={option} type="button" role="radio" aria-checked={task.nextAction === option} className="qualification-action-choice" data-selected={task.nextAction === option || undefined} onClick={() => updateTask({ nextAction: option })}>{option}{task.nextAction === option && <Check aria-hidden="true" />}</button>)}
            </div>
            {task.nextAction === nextActionOptions[1] && <label className="qualification-date-field"><span>Дата следующего контакта</span><Input type="date" value={task.contactDate ?? ""} aria-invalid={Boolean(errors.contactDate)} onChange={(event) => updateTask({ contactDate: event.target.value })} />{errors.contactDate && <small className="qualification-error">{errors.contactDate}</small>}</label>}
            {errors.nextAction && <p className="qualification-error" role="alert">{errors.nextAction}</p>}
          </section>

          <section className="qualification-section">
            <h3>Выберите статус КП</h3>
            {status ? (
              <div className="qualification-kp-current"><Badge variant="secondary">КП {status.toLowerCase()}</Badge><span>Общий статус лида и задачи</span><Select value={status} onValueChange={(value) => updateLead({ quoteStatus: value === "Отправлено" ? "КП отправлено" : "КП озвучено" })}><SelectTrigger aria-label="Статус КП"><SelectValue /></SelectTrigger><SelectContent><SelectGroup><SelectItem value="Озвучено">Озвучено</SelectItem><SelectItem value="Отправлено">Отправлено</SelectItem></SelectGroup></SelectContent></Select></div>
            ) : (
              <Select value={status} onValueChange={(value) => updateLead({ quoteStatus: value === "Отправлено" ? "КП отправлено" : "КП озвучено" })}>
                <SelectTrigger aria-label="Статус КП" aria-invalid={Boolean(errors.quoteStatus)}><SelectValue placeholder="Выберите статус КП" /></SelectTrigger>
                <SelectContent><SelectGroup><SelectItem value="Озвучено">Озвучено</SelectItem><SelectItem value="Отправлено">Отправлено</SelectItem></SelectGroup></SelectContent>
              </Select>
            )}
            {errors.quoteStatus && <p className="qualification-error" role="alert">{errors.quoteStatus}</p>}
          </section>

          {status === "Озвучено" && <section className="qualification-section">
            <h3>Сумма КП</h3>
            <label className="qualification-amount"><Input type="number" min="1" step="1" inputMode="numeric" value={amount} aria-label="Сумма КП" aria-invalid={Boolean(errors.amount)} onChange={(event) => updateLead({ value: normalizeAmount(event.target.value) })} /><span>₽</span></label>
            {errors.amount && <p className="qualification-error" role="alert">{errors.amount}</p>}
          </section>}

          <DialogFooter className="qualification-footer">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Отмена</Button>
            {task.status === "Выполнена" ? <Button type="button" variant="secondary" disabled><CircleCheck data-icon="inline-start" />Задача выполнена</Button> : <Button type="button" disabled={pending} onClick={() => void finish()}>{pending ? "Сохранение…" : "Завершить задачу"}</Button>}
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  )
}
