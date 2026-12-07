"use client"

import { useMemo, useRef, useState, type FormEvent } from "react"
import useSWR, { useSWRConfig } from "swr"
import { CalendarDays, Check, ChevronDown, CircleAlert, Link2, Repeat2, Search, UserRound, X } from "lucide-react"
import { toast } from "sonner"
import { createLeadTask, publishLeadTaskDraft, saveLeadTaskDraft } from "@/app/actions/lead-records"
import { getLeadTasks, updateLeadDetails, type LeadTaskRow } from "@/app/actions/lead-details"
import { getLeads } from "@/app/actions/leads"
import { TaskEntitySearch } from "@/components/lead-detail/task-entity-search"
import { deals } from "@/lib/deals"
import type { Lead } from "@/components/lead-card"
import { AttachButton, FileList } from "@/components/lead-detail/file-list"
import { EmployeePicker, initials } from "@/components/lead-detail/employee-picker"
import { RelatedTasksDialog } from "@/components/lead-detail/related-tasks-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { CURRENT_EMPLOYEE, DRAFT_STATUS, formatDateTime, taskContexts, type Communication, type StoredFile, type TaskContext, type TaskMeta, type TaskRecurrence, type TaskSource } from "@/lib/lead-details"
import { taskPriorities } from "@/lib/task-priorities"

const NO_SOURCE = "none"
const PROTOTYPE_CREATOR_ID = "crm-prototype-user"
const weekdays = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"]
type Frequency = TaskRecurrence["frequency"]

type TaskFormState = {
  title: string
  description: string
  context: TaskContext
  leadId: string
  dealId: string
  dueDate: string
  priority: string
  executor: string
  coExecutors: string[]
  observers: string[]
  sourceType: "communication" | "task" | ""
  sourceId: string
}

const pad = (value: number) => String(value).padStart(2, "0")
const toDateString = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
const today = () => toDateString(new Date())
const parseDate = (value: string) => new Date(`${value}T00:00:00`)
const weekdayIndex = (value: string) => (parseDate(value).getDay() + 6) % 7

// Returns the first date on or after `from` (never earlier than today) that falls on one of the given weekdays (0 = Пн).
const nearestWeekdayDate = (from: string, days: number[]) => {
  const floor = today()
  const base = !from || from < floor ? floor : from
  if (days.length === 0 || days.includes(weekdayIndex(base))) return from && from >= floor ? from : base
  const date = parseDate(base)
  for (let step = 0; step < 7; step += 1) {
    if (days.includes(weekdayIndex(toDateString(date)))) return toDateString(date)
    date.setDate(date.getDate() + 1)
  }
  return base
}

const dueBeforeRecurrenceError = (dueDate: string, startDate: string) => {
  const dueDay = /^\d{4}-\d{2}-\d{2}/.test(dueDate) ? dueDate.slice(0, 10) : ""
  if (!dueDay || !startDate || dueDay >= startDate) return ""
  const [year, month, day] = startDate.split("-")
  return `Крайний срок не может быть раньше первой задачи при повторе (${day}.${month}.${year})`
}

const newRecurrence = (dueDate = ""): TaskRecurrence => {
  const dueDay = /^\d{4}-\d{2}-\d{2}/.test(dueDate) ? dueDate.slice(0, 10) : ""
  const start = dueDay && dueDay >= today() ? dueDay : today()
  const weekdays = dueDay ? [weekdayIndex(start)] : [1]
  return { enabled: true, frequency: "weekly", interval: 1, weekdays, startDate: nearestWeekdayDate(start, weekdays), endDate: "" }
}

export function TaskCreateDialog({
  lead,
  open,
  onOpenChange,
  initialCommunicationId,
  initialContext = "lead",
  draft,
  standalone = false,
  onCreated,
  onLeadUpdated,
}: {
  lead: Lead
  open: boolean
  onOpenChange: (open: boolean) => void
  initialCommunicationId?: string
  initialContext?: TaskContext
  draft?: LeadTaskRow
  // Opened from the «Задачи» section: `lead` is only a fallback storage lead, and the task is stored on the lead picked in the form.
  standalone?: boolean
  onCreated: (id?: number) => void
  onLeadUpdated?: (lead: Lead) => void
}) {
  const titleRef = useRef<HTMLHeadingElement>(null)
  const [overrideLead, setOverrideLead] = useState<Lead | null>(null)
  const baseLead = overrideLead ?? lead
  const draftMeta = draft ? baseLead.details?.taskMeta?.[String(draft.id)] : undefined
  const [form, setForm] = useState<TaskFormState>(() => ({
    title: draft?.title ?? "",
    description: draft?.description ?? "",
    context: draftMeta?.context ?? initialContext,
    leadId: standalone ? "" : draft ? draftMeta?.leadId ?? "" : lead.id.startsWith("INT-") ? "" : lead.id,
    dealId: draftMeta?.dealId ?? "",
    dueDate: draft?.dueDate ?? "",
    priority: draft?.priority ?? "Средний",
    executor: draft ? draft.owner : standalone ? CURRENT_EMPLOYEE : lead.owner || "",
    coExecutors: draftMeta?.coExecutors ?? [],
    observers: draftMeta?.observers ?? [],
    sourceType: draftMeta?.source?.type ?? "",
    sourceId: draftMeta?.source?.id ?? NO_SOURCE,
  }))
  const [files, setFiles] = useState<StoredFile[]>(() => draftMeta?.attachments ?? [])
  const [linkedIds, setLinkedIds] = useState<number[]>(() => draftMeta?.linkedTaskIds ?? [])
  const [relatedOpen, setRelatedOpen] = useState(false)
  const [error, setError] = useState("")
  const [pending, setPending] = useState(false)
  const [sourceQuery, setSourceQuery] = useState("")
  const [recurrenceOpen, setRecurrenceOpen] = useState(false)
  const [recurrenceEnabled, setRecurrenceEnabled] = useState(() => Boolean(draftMeta?.recurrence))
  const [recurrence, setRecurrence] = useState<TaskRecurrence | null>(() => draftMeta?.recurrence ?? null)
  const [recurrenceFrequency, setRecurrenceFrequency] = useState<Frequency>("weekly")
  const [recurrenceWeekdays, setRecurrenceWeekdays] = useState<number[]>([1])
  const [recurrenceStart, setRecurrenceStart] = useState(today())
  const [recurrenceEnd, setRecurrenceEnd] = useState("")

  const { mutate: mutateCache } = useSWRConfig()
  const { data: allLeads, isLoading: leadsLoading, error: leadsError } = useSWR(form.context === "lead" ? "task-dialog-leads" : null, () => getLeads())
  const selectedHost = standalone && form.context === "lead" && form.leadId ? allLeads?.find((item) => item.id === form.leadId) : undefined
  const activeLead = overrideLead ?? selectedHost ?? lead
  const { data: allTasks = [], isLoading: tasksLoading } = useSWR(
    activeLead.id.startsWith("INT-") ? null : ["lead-tasks", activeLead.id],
    ([, leadId]) => getLeadTasks(leadId).catch(() => [] as LeadTaskRow[]),
  )
  const leadOptions = useMemo(
    () => (allLeads ?? []).map((item) => ({ id: item.id, company: item.company, objectName: item.objectName, service: item.request })),
    [allLeads],
  )
  const dealOptions = useMemo(() => deals.map((item) => ({ id: item.id, company: item.company, objectName: item.objectName, service: item.service })), [])
  const [entityKind, setEntityKind] = useState<"lead" | "deal">(form.context === "deal" ? "deal" : "lead")
  const entityOpen = form.context === "lead" || form.context === "deal"
  const tasks = useMemo(() => allTasks.filter((item) => item.id !== draft?.id), [allTasks, draft?.id])
  const taskMeta = activeLead.details?.taskMeta ?? {}
  const communications = activeLead.details?.communications ?? []
  const unavailable = useMemo(() => new Set([form.executor, ...form.coExecutors, ...form.observers].filter(Boolean)), [form.executor, form.coExecutors, form.observers])
  const sourceItems = form.sourceType === "communication"
    ? communications.map((item) => ({ id: item.id, title: item.subject, subtitle: `${item.type} · ${formatDateTime(item.at)}` }))
    : tasks.map((item) => ({ id: String(item.id), title: item.title || "Без названия", subtitle: `${item.dueDate ? formatDateTime(item.dueDate) : "Без срока"} · ${taskMeta[String(item.id)]?.status ?? "Новая"}` }))
    .filter((item) => item.title.toLocaleLowerCase("ru-RU").includes(sourceQuery.trim().toLocaleLowerCase("ru-RU")))
  const linkedTasks = linkedIds.map((id) => tasks.find((item) => item.id === id) ?? { id, title: `Задача №${id}` })

  const handleLeadUpdated = (updated: Lead) => {
    setOverrideLead(updated)
    onLeadUpdated?.(updated)
  }

  const toggleLinked = (id: number) => setLinkedIds((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]))

  const updateForm = (patch: Partial<TaskFormState>) => setForm((current) => ({ ...current, ...patch }))

  const selectContext = (context: TaskContext) => {
    if (context === form.context) return
    if (context === "lead" || context === "deal") setEntityKind(context)
    updateForm({ context, leadId: "", dealId: "" })
    if (standalone) resetHostLinks()
  }

  // The storage lead changed, so the communication, base task and related tasks of the previous one no longer apply.
  const resetHostLinks = () => {
    setForm((current) => ({ ...current, sourceType: "", sourceId: NO_SOURCE }))
    setLinkedIds([])
    setSourceQuery("")
  }

  const selectSourceType = (sourceType: Exclude<TaskFormState["sourceType"], "">) => {
    setForm((current) => {
      const nextType = current.sourceType === sourceType ? "" : sourceType
      return { ...current, sourceType: nextType, sourceId: nextType === "communication" && initialCommunicationId ? initialCommunicationId : NO_SOURCE }
    })
    setSourceQuery("")
  }

  const toggleEmployee = (role: "coExecutors" | "observers", name: string) => {
    setForm((current) => ({ ...current, [role]: current[role].includes(name) ? current[role].filter((item) => item !== name) : [...current[role], name] }))
  }

  const openRecurrence = (current = recurrence ?? newRecurrence()) => {
    setRecurrenceFrequency(current.frequency)
    setRecurrenceWeekdays(current.weekdays)
    setRecurrenceStart(current.startDate)
    setRecurrenceEnd(current.endDate)
    setRecurrenceOpen(true)
  }

  const toggleWeekday = (index: number) => {
    const next = recurrenceWeekdays.includes(index) ? recurrenceWeekdays.filter((item) => item !== index) : [...recurrenceWeekdays, index].sort()
    setRecurrenceWeekdays(next)
    if (next.length > 0) setRecurrenceStart((current) => nearestWeekdayDate(current, next))
  }

  const selectFrequency = (frequency: Frequency) => {
    setRecurrenceFrequency(frequency)
    if (frequency === "weekly" && recurrenceWeekdays.length > 0) setRecurrenceStart((current) => nearestWeekdayDate(current, recurrenceWeekdays))
  }

  const buildRecurrence = (): TaskRecurrence | string => {
    if (!recurrenceStart) return "Укажите дату начала повторения"
    if (recurrenceFrequency === "weekly" && recurrenceWeekdays.length === 0) return "Выберите хотя бы один день недели"
    const startDate = recurrenceFrequency === "weekly" ? nearestWeekdayDate(recurrenceStart, recurrenceWeekdays) : recurrenceStart
    if (recurrenceEnd && recurrenceEnd < startDate) return "Дата окончания не может быть раньше даты начала"
    const dueError = dueBeforeRecurrenceError(form.dueDate, startDate)
    if (dueError) return dueError
    return { enabled: true, frequency: recurrenceFrequency, interval: 1, weekdays: recurrenceFrequency === "weekly" ? recurrenceWeekdays : [], startDate, endDate: recurrenceEnd }
  }

  const saveRecurrence = () => {
    const built = buildRecurrence()
    if (typeof built === "string") {
      setError(built)
      return
    }
    setRecurrence(built)
    setRecurrenceStart(built.startDate)
    setRecurrenceEnabled(true)
    setRecurrenceOpen(false)
    setError("")
  }

  const cancelRecurrence = () => {
    setRecurrenceOpen(false)
    if (!recurrence) setRecurrenceEnabled(false)
    setError("")
  }

  const toggleRecurrence = () => {
    if (recurrenceEnabled) {
      setRecurrence(null)
      setRecurrenceEnabled(false)
      setRecurrenceOpen(false)
      return
    }
    setRecurrenceEnabled(true)
    openRecurrence(newRecurrence(form.dueDate))
  }

  const persist = async (asDraft: boolean) => {
    if (!asDraft) {
      if (!form.title.trim()) return setError("Укажите название задачи")
      if (!form.executor) return setError("Выберите исполнителя")
    }
    let activeRecurrence = recurrence
    if (recurrenceOpen) {
      const built = buildRecurrence()
      if (typeof built === "string") return setError(built)
      activeRecurrence = built
      setRecurrence(built)
      setRecurrenceStart(built.startDate)
      setRecurrenceEnabled(true)
      setRecurrenceOpen(false)
    } else if (activeRecurrence) {
      const dueError = dueBeforeRecurrenceError(form.dueDate, activeRecurrence.startDate)
      if (dueError) return setError(dueError)
    }
    setError("")
    setPending(true)
    try {
      const values = { leadId: activeLead.id, title: form.title, description: form.description, dueDate: form.dueDate, owner: form.executor, priority: form.priority }
      const { id } = asDraft
        ? await saveLeadTaskDraft({ ...values, id: draft?.id })
        : draft ? await publishLeadTaskDraft(draft.id, values) : await createLeadTask(values)
      const source: TaskSource | undefined = form.sourceType && form.sourceId !== NO_SOURCE
        ? { type: form.sourceType, id: form.sourceId }
        : undefined
      const nextMeta: TaskMeta = {
        status: asDraft ? DRAFT_STATUS : "Новая",
        creatorId: PROTOTYPE_CREATOR_ID,
        executorId: form.executor,
        coExecutors: form.coExecutors,
        observers: form.observers,
        attachments: files,
        context: form.context,
        ...(form.context === "lead" && form.leadId ? { leadId: form.leadId } : {}),
        ...(form.context === "deal" && form.dealId ? { dealId: form.dealId } : {}),
        linkedTaskIds: linkedIds,
        ...(source?.type === "communication" ? { communicationId: source.id } : {}),
        ...(source ? { source } : {}),
        ...(activeRecurrence ? { recurrence: activeRecurrence } : {}),
      }
      const nextCommunications = !asDraft && source?.type === "communication"
        ? [{ id: source.id, taskIds: [id] } as Communication]
        : undefined
      let metaSaved = true
      try {
        const updated = await updateLeadDetails(activeLead.id, {
          notes: [asDraft ? `Сохранён черновик задачи: ${form.title.trim() || "без названия"}` : `Создана задача: ${form.title.trim()}`],
          details: {
            taskMeta: { [id]: nextMeta },
            ...(nextCommunications ? { communications: nextCommunications } : {}),
          },
        })
        handleLeadUpdated(updated)
      } catch {
        metaSaved = false
      }
      await mutateCache(["lead-tasks", activeLead.id])
      if (!metaSaved) {
        toast.warning("Задача создана, но соисполнители, повтор и вложения не сохранились. Откройте задачу и укажите их заново.")
        onCreated(id)
        onOpenChange(false)
        return
      }
      toast.success(asDraft ? "Черновик сохранён" : "Задача создана")
      onCreated(id)
      onOpenChange(false)
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : ""
      const masked = !message || message.startsWith("An error occurred in the Server Components render")
      setError(masked ? (asDraft ? "Не удалось сохранить черновик. Попробуйте ещё раз." : "Не удалось создать задачу. Попробуйте ещё раз.") : message)
    } finally {
      setPending(false)
    }
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    void persist(false)
  }

  const selectedSource = sourceItems.find((item) => item.id === form.sourceId)
  const selectionButton = (label: string, values: string[], role: "coExecutors" | "observers") => (
    <div className="task-create-select-field">
      <span className="task-create-label">{label}</span>
      <div className="task-create-select-box">
        <UserRound aria-hidden="true" />
        <div className="task-create-chips">
          {values.map((name) => (
            <Badge key={name} variant="secondary" className="task-create-person-chip">
              {name}
              <button type="button" aria-label={`Убрать ${name} из поля «${label}»`} onClick={() => toggleEmployee(role, name)}><X /></button>
            </Badge>
          ))}
          <EmployeePicker multiple exclude={[...unavailable].filter((item) => !values.includes(item))} onSelect={(name) => toggleEmployee(role, name)}>
            <button type="button" className="task-create-picker-trigger" aria-label={`Выбрать: ${label}`}>
              {values.length ? <span>Добавить</span> : <span>Выберите сотрудника</span>}
              <ChevronDown />
            </button>
          </EmployeePicker>
        </div>
      </div>
    </div>
  )

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="task-create-dialog" showCloseButton={false} onOpenAutoFocus={(event) => { event.preventDefault(); titleRef.current?.focus() }}>
        <DialogClose asChild><Button type="button" variant="ghost" size="icon" className="absolute top-4 right-4" aria-label="Закрыть"><X aria-hidden="true" /></Button></DialogClose>
        <DialogHeader className="task-create-header">
          <DialogTitle ref={titleRef} tabIndex={-1}>{draft ? "Черновик задачи" : "Создать задачу"}</DialogTitle>
          <fieldset className="task-create-context">
            <legend>Контекст:</legend>
            {taskContexts.map((item) => (
              <label key={item.id}>
                <input type="checkbox" checked={form.context === item.id} onChange={() => selectContext(item.id)} />
                {item.label}
              </label>
            ))}
          </fieldset>
          <div className="task-create-entity" data-open={entityOpen} inert={!entityOpen}>
            <div className="task-create-entity-inner">
              {entityKind === "lead" ? (
                <TaskEntitySearch
                  key="lead"
                  label="Выбрать лид"
                  placeholder="Выбрать лид"
                  emptyText="Лиды не найдены"
                  options={leadOptions}
                  value={form.leadId}
                  loading={leadsLoading}
                  failed={Boolean(leadsError)}
                  fallbackLabel={(id) => `Лид ${id}`}
                  onChange={(leadId) => { updateForm({ leadId }); if (standalone) resetHostLinks() }}
                />
              ) : (
                <TaskEntitySearch
                  key="deal"
                  label="Выбрать сделку"
                  placeholder="Выбрать сделку"
                  emptyText="Сделки не найдены"
                  options={dealOptions}
                  value={form.dealId}
                  fallbackLabel={(id) => `Сделка ${id}`}
                  onChange={(dealId) => updateForm({ dealId })}
                />
              )}
            </div>
          </div>
        </DialogHeader>
        <form onSubmit={submit} className="task-create-form">
          <div className="task-create-grid task-create-three-col">
            <label className="task-create-field">
              <span className="task-create-label">Крайний срок</span>
              <span className="task-create-input-icon"><CalendarDays aria-hidden="true" /><Input type="datetime-local" value={form.dueDate} onChange={(event) => updateForm({ dueDate: event.target.value })} aria-label="Крайний срок" /></span>
            </label>
            <label className="task-create-field">
              <span className="task-create-label">Приоритет <CircleAlert className="task-create-priority-icon" aria-hidden="true" /></span>
              <Select value={form.priority} onValueChange={(priority) => updateForm({ priority })}>
                <SelectTrigger aria-label="Приоритет"><SelectValue /></SelectTrigger>
                <SelectContent><SelectGroup>{taskPriorities.map((priority) => <SelectItem key={priority} value={priority}>{priority}</SelectItem>)}</SelectGroup></SelectContent>
              </Select>
            </label>
            <label className="task-create-field">
              <span className="task-create-label">Постановщик</span>
              <span className="task-create-input-icon task-create-readonly"><UserRound aria-hidden="true" /><Input value="Вы" readOnly aria-label="Постановщик" /></span>
            </label>
          </div>

          <div className="task-create-grid task-create-three-col">
            <label className="task-create-field">
              <span className="task-create-label">Исполнитель <span aria-hidden="true">*</span></span>
              <EmployeePicker exclude={[...unavailable].filter((name) => name !== form.executor)} current={form.executor} onSelect={(executor) => updateForm({ executor })}>
                <button type="button" className="task-create-employee-trigger" aria-label="Выбрать исполнителя" aria-invalid={error === "Выберите исполнителя"}>
                  <UserRound aria-hidden="true" />
                  {form.executor ? <span className="task-create-person-pill"><span className="task-create-avatar">{initials(form.executor)}</span>{form.executor}<span className="task-create-remove-hint">×</span></span> : <span>Выберите сотрудника</span>}
                  <ChevronDown aria-hidden="true" />
                </button>
              </EmployeePicker>
            </label>
            {selectionButton("Соисполнитель", form.coExecutors, "coExecutors")}
            {selectionButton("Наблюдатели", form.observers, "observers")}
          </div>

          <label className="task-create-field">
            <span className="task-create-label">Название задачи <span aria-hidden="true">*</span></span>
            <Input value={form.title} maxLength={200} onChange={(event) => updateForm({ title: event.target.value })} aria-invalid={Boolean(error && !form.title.trim())} />
          </label>

          <label className="task-create-field">
            <span className="task-create-label">Описание</span>
            <Textarea className="task-create-description" value={form.description} maxLength={2000} rows={4} placeholder="Опишите задачу подробнее" onChange={(event) => updateForm({ description: event.target.value })} />
          </label>

          <section className="task-create-attachments" aria-label="Вложения и связи">
            <div className="task-create-attachment-heading">
              <span className="task-create-attachment-action"><AttachButton onFiles={(selected) => setFiles((current) => [...current, ...selected])}>Прикрепить файлы</AttachButton></span>
              <button type="button" className="task-create-link-action" onClick={() => setRelatedOpen(true)}><Link2 aria-hidden="true" />Связать с другой задачей</button>
            </div>
            {files.length > 0 && <FileList files={files} empty="" onRemove={(file) => setFiles((current) => current.filter((item) => item.id !== file.id))} />}
            {linkedTasks.length > 0 && (
              <ul className="task-create-linked" aria-label="Связанные задачи">
                {linkedTasks.map((item) => (
                  <li key={item.id}>
                    <Badge variant="secondary" className="task-create-person-chip">
                      <Link2 aria-hidden="true" />
                      {item.title || "Без названия"}
                      <button type="button" aria-label={`Убрать связь с задачей «${item.title || "Без названия"}»`} onClick={() => toggleLinked(item.id)}><X /></button>
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="task-create-recurrence" aria-label="Повторение задачи">
            <div className="task-create-recurrence-heading">
              <button type="button" className="task-create-recurrence-toggle" aria-expanded={recurrenceOpen} onClick={() => recurrenceOpen ? cancelRecurrence() : openRecurrence()}><Repeat2 aria-hidden="true" />Повторять</button>
              <button type="button" role="switch" aria-checked={recurrenceEnabled} aria-label="Повторять задачу" className={`task-create-switch${recurrenceEnabled ? " is-on" : ""}`} onClick={toggleRecurrence}><span /></button>
            </div>
            {recurrenceOpen && (
              <div className="task-create-recurrence-panel">
                <label className="task-create-field task-create-frequency"><span className="task-create-label">Повторять</span>
                  <Select value={recurrenceFrequency} onValueChange={(value) => selectFrequency(value as Frequency)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent><SelectGroup>
                      <SelectItem value="daily">Каждый день</SelectItem><SelectItem value="weekly">Каждую неделю</SelectItem><SelectItem value="monthly">Каждый месяц</SelectItem><SelectItem value="yearly">Каждый год</SelectItem>
                    </SelectGroup></SelectContent>
                  </Select>
                </label>
                {recurrenceFrequency === "weekly" && <fieldset className="task-create-weekdays"><legend className="task-create-label">Дни недели</legend><div>{weekdays.map((day, index) => <button key={day} type="button" aria-pressed={recurrenceWeekdays.includes(index)} onClick={() => toggleWeekday(index)}>{day}</button>)}</div></fieldset>}
                <label className="task-create-field"><span className="task-create-label">Дата начала</span><span className="task-create-input-icon"><CalendarDays aria-hidden="true" /><Input type="date" value={recurrenceStart} onChange={(event) => setRecurrenceStart(event.target.value)} /></span></label>
                <label className="task-create-field"><span className="task-create-label">Дата окончания</span><span className="task-create-input-icon"><CalendarDays aria-hidden="true" /><Input type="date" value={recurrenceEnd} onChange={(event) => setRecurrenceEnd(event.target.value)} /></span><span className="task-create-never"><input type="checkbox" checked={!recurrenceEnd} onChange={(event) => setRecurrenceEnd(event.target.checked ? "" : recurrenceStart)} />Никогда</span></label>
                <div className="task-create-recurrence-actions"><Button type="button" variant="outline" size="sm" onClick={cancelRecurrence}>Отмена</Button><Button type="button" size="sm" onClick={saveRecurrence}>Сохранить</Button></div>
              </div>
            )}
            {recurrence && !recurrenceOpen && <p className="task-create-recurrence-summary">{recurrence.frequency === "daily" ? "Каждый день" : recurrence.frequency === "weekly" ? "Каждую неделю" : recurrence.frequency === "monthly" ? "Каждый месяц" : "Каждый год"} · с {recurrence.startDate} · {recurrence.endDate || "Никогда"}</p>}
          </section>

          <section className="task-create-source" aria-labelledby="task-create-source-heading">
            <h3 id="task-create-source-heading">Основание</h3>
            <p className="task-create-source-description">Вы можете выбрать коммуникацию или другую задачу как основание для новой. Это поможет видеть связи.</p>
            <fieldset className="task-create-source-types">
              <legend className="sr-only">Тип основания</legend>
              <label><input type="checkbox" checked={form.sourceType === "communication"} onChange={() => selectSourceType("communication")} />Коммуникация</label>
              <label><input type="checkbox" checked={form.sourceType === "task"} onChange={() => selectSourceType("task")} />Другая задача</label>
            </fieldset>
            {form.sourceType && (
              <div className="task-create-source-picker">
                <label className="task-create-source-search"><Search aria-hidden="true" /><Input value={sourceQuery} onChange={(event) => setSourceQuery(event.target.value)} placeholder="Поиск по названию..." aria-label="Поиск по названию" /><ChevronDown aria-hidden="true" /></label>
                {selectedSource ? (
                  <div className="task-create-source-selected"><span><strong>{selectedSource.title}</strong><small>{selectedSource.subtitle}</small></span><button type="button" aria-label="Убрать основание" onClick={() => updateForm({ sourceId: NO_SOURCE })}><X /></button></div>
                ) : sourceItems.length ? (
                  <ul className="task-create-source-results">{sourceItems.map((item) => <li key={item.id}><button type="button" onClick={() => updateForm({ sourceId: item.id })}><span><strong>{item.title}</strong><small>{item.subtitle}</small></span><Check aria-hidden="true" /></button></li>)}</ul>
                ) : <p className="task-create-source-empty">{sourceQuery ? "Ничего не найдено" : "Нет доступных записей"}</p>}
              </div>
            )}
          </section>

          {error && <p role="alert" className="task-create-error">{error}</p>}
          <DialogFooter className="task-create-footer">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>Отмена</Button>
            <Button type="button" variant="secondary" onClick={() => void persist(true)} disabled={pending}>Сохранить черновик</Button>
            <Button type="submit" disabled={pending}>{pending ? "Сохранение…" : "Создать задачу"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
      <RelatedTasksDialog
        open={relatedOpen}
        onOpenChange={setRelatedOpen}
        tasks={tasks}
        taskMeta={taskMeta}
        loading={tasksLoading}
        selectedIds={linkedIds}
        onToggle={toggleLinked}
        renderCreateDialog={({ onClose, onCreated: onNestedCreated }) => (
          <TaskCreateDialog
            lead={activeLead}
            open
            onOpenChange={(next) => !next && onClose()}
            onLeadUpdated={handleLeadUpdated}
            onCreated={onNestedCreated}
          />
        )}
      />
    </Dialog>
  )
}

