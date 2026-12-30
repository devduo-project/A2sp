"use client"

import { useMemo, useState } from "react"
import { CalendarDays, ChevronDown, Clock, MapPin, Pencil, Trash2, Users } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Textarea } from "@/components/ui/textarea"
import { employees } from "@/lib/employees"
import { formatFullDay, minutesOf, type Meeting } from "@/lib/calendar"
import { parseDay } from "@/lib/task-list"

export type MeetingDraft = { id?: string; title: string; date: string; start: string; end: string; participants: string[]; location: string; description: string }

export function MeetingFormDialog({ draft, onClose, onSave }: { draft: MeetingDraft; onClose: () => void; onSave: (draft: MeetingDraft) => void }) {
  const [form, setForm] = useState<MeetingDraft>(draft)
  const [touched, setTouched] = useState(false)
  const editing = Boolean(draft.id)
  const participantOptions = useMemo(() => [...new Set<string>([...employees, ...draft.participants])], [draft.participants])
  const patch = (value: Partial<MeetingDraft>) => setForm((current) => ({ ...current, ...value }))

  const titleError = form.title.trim() ? "" : "Укажите название встречи"
  const timeError = !form.date ? "Укажите дату" : minutesOf(form.end) <= minutesOf(form.start) ? "Окончание должно быть позже начала" : ""
  const toggleParticipant = (name: string) => patch({ participants: form.participants.includes(name) ? form.participants.filter((item) => item !== name) : [...form.participants, name] })

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    setTouched(true)
    if (titleError || timeError) return
    onSave({ ...form, title: form.title.trim(), location: form.location.trim(), description: form.description.trim() })
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent className="cal-dialog">
        <form onSubmit={submit} className="cal-form" noValidate>
          <DialogHeader>
            <DialogTitle>{editing ? "Изменить встречу" : "Новая встреча"}</DialogTitle>
            <DialogDescription>Встреча появится в календаре сразу после сохранения.</DialogDescription>
          </DialogHeader>

          <div className="cal-field">
            <label htmlFor="meeting-title">Название встречи <span aria-hidden="true">*</span></label>
            <Input id="meeting-title" autoFocus value={form.title} onChange={(event) => patch({ title: event.target.value })} placeholder="Например, созвон с клиентом" aria-invalid={touched && Boolean(titleError)} aria-describedby={touched && titleError ? "meeting-title-error" : undefined} />
            {touched && titleError && <p id="meeting-title-error" className="cal-error" role="alert">{titleError}</p>}
          </div>

          <div className="cal-field-row">
            <div className="cal-field">
              <label htmlFor="meeting-date">Дата</label>
              <Input id="meeting-date" type="date" value={form.date} onChange={(event) => patch({ date: event.target.value })} />
            </div>
            <div className="cal-field">
              <label htmlFor="meeting-start">Начало</label>
              <Input id="meeting-start" type="time" value={form.start} onChange={(event) => patch({ start: event.target.value })} />
            </div>
            <div className="cal-field">
              <label htmlFor="meeting-end">Окончание</label>
              <Input id="meeting-end" type="time" value={form.end} onChange={(event) => patch({ end: event.target.value })} />
            </div>
          </div>
          {touched && timeError && <p className="cal-error" role="alert">{timeError}</p>}

          <div className="cal-field">
            <label>Участники</label>
            <Popover>
              <PopoverTrigger asChild>
                <button type="button" className="cal-select-trigger">
                  <span className={form.participants.length ? undefined : "is-placeholder"}>{form.participants.length ? form.participants.join(", ") : "Выберите участников"}</span>
                  <ChevronDown aria-hidden="true" />
                </button>
              </PopoverTrigger>
              <PopoverContent align="start" className="cal-participants-popover">
                {participantOptions.map((name) => (
                  <label key={name} className="cal-check-row">
                    <Checkbox checked={form.participants.includes(name)} onCheckedChange={() => toggleParticipant(name)} />
                    <span>{name}</span>
                  </label>
                ))}
              </PopoverContent>
            </Popover>
          </div>

          <div className="cal-field">
            <label htmlFor="meeting-location">Место проведения или ссылка</label>
            <Input id="meeting-location" value={form.location} onChange={(event) => patch({ location: event.target.value })} placeholder="Переговорная или https://…" />
          </div>

          <div className="cal-field">
            <label htmlFor="meeting-description">Описание</label>
            <Textarea id="meeting-description" rows={3} value={form.description} onChange={(event) => patch({ description: event.target.value })} placeholder="О чём встреча" />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Отмена</Button>
            <Button type="submit">{editing ? "Сохранить" : "Создать встречу"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function MeetingDetailsDialog({ meeting, onClose, onEdit, onDelete }: { meeting: Meeting; onClose: () => void; onEdit: () => void; onDelete: () => void }) {
  const [confirming, setConfirming] = useState(false)
  const day = parseDay(meeting.date)
  const isLink = /^https?:\/\//.test(meeting.location)

  return (
    <>
      <Dialog open onOpenChange={(open) => { if (!open && !confirming) onClose() }}>
        <DialogContent className="cal-dialog">
          <DialogHeader>
            <DialogTitle className="cal-details-title"><span className="cal-dot" aria-hidden="true" />{meeting.title}</DialogTitle>
            <DialogDescription className="sr-only">Сведения о встрече</DialogDescription>
          </DialogHeader>
          <dl className="cal-details">
            <div><dt><CalendarDays aria-label="Дата" /></dt><dd>{day ? formatFullDay(day) : meeting.date}</dd></div>
            <div><dt><Clock aria-label="Время" /></dt><dd>{meeting.start} – {meeting.end}</dd></div>
            {meeting.location && <div><dt><MapPin aria-label="Место" /></dt><dd>{isLink ? <a href={meeting.location} target="_blank" rel="noreferrer">{meeting.location}</a> : meeting.location}</dd></div>}
            <div><dt><Users aria-label="Участники" /></dt><dd>{meeting.participants.length ? meeting.participants.join(", ") : "Без участников"}</dd></div>
          </dl>
          {meeting.description && <p className="cal-details-text">{meeting.description}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setConfirming(true)}><Trash2 data-icon="inline-start" />Удалить</Button>
            <Button type="button" onClick={onEdit}><Pencil data-icon="inline-start" />Изменить</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Удалить встречу?</AlertDialogTitle>
            <AlertDialogDescription>Встреча «{meeting.title}» будет удалена из календаря.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Отмена</AlertDialogCancel>
            <AlertDialogAction onClick={onDelete}>Удалить</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
