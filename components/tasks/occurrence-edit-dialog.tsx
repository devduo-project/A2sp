"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import type { TaskRecurrence } from "@/lib/lead-details"
import { employeesBySurname, formatDay } from "@/lib/task-list"
import type { EditFields, EditScope } from "@/lib/task-occurrence-store"
import type { Occurrence } from "@/lib/task-occurrences"
import { cn } from "@/lib/utils"

const weekdayNames = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"]
const scopes: { id: EditScope; title: string; hint: string }[] = [
  { id: "this", title: "Только это выполнение", hint: "Изменится только выбранное повторение." },
  { id: "following", title: "Это и все последующие", hint: "Прошлые выполнения и их результаты не изменятся." },
  { id: "all", title: "Вся серия", hint: "Завершённые выполнения сохранят результаты и вложения." },
]

export function OccurrenceEditDialog({
  occurrence,
  recurrence,
  onClose,
  onSave,
}: {
  occurrence: Occurrence
  recurrence: TaskRecurrence
  onClose: () => void
  onSave: (scope: EditScope, fields: EditFields) => void
}) {
  const [scope, setScope] = useState<EditScope>("this")
  const [description, setDescription] = useState(occurrence.description)
  const [executor, setExecutor] = useState(occurrence.executor)
  const [time, setTime] = useState(occurrence.time)
  const [frequency, setFrequency] = useState(recurrence.frequency)
  const [interval, setIntervalValue] = useState(String(Math.max(1, recurrence.interval || 1)))
  const [weekdays, setWeekdays] = useState<number[]>(recurrence.weekdays)

  const scheduleLocked = scope === "this"
  const intervalNumber = Math.max(1, Math.min(52, Math.floor(Number(interval)) || 1))
  const timeValid = /^\d{2}:\d{2}$/.test(time)
  const scheduleChanged = frequency !== recurrence.frequency || intervalNumber !== Math.max(1, recurrence.interval || 1) || [...weekdays].sort().join() !== [...recurrence.weekdays].sort().join()
  const weeklyNeedsDay = frequency === "weekly" && weekdays.length === 0 && !scheduleLocked && scheduleChanged

  const toggleDay = (index: number) => setWeekdays((current) => (current.includes(index) ? current.filter((day) => day !== index) : [...current, index]))
  const save = () =>
    onSave(scope, {
      description: description.trim(),
      executor,
      time,
      recurrence: !scheduleLocked && scheduleChanged ? { frequency, interval: intervalNumber, weekdays: frequency === "weekly" ? weekdays : [] } : undefined,
    })

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent className="occ-edit">
        <DialogHeader>
          <DialogTitle>Редактирование повторяющейся задачи</DialogTitle>
          <DialogDescription>Выполнение: {formatDay(occurrence.date)}, {occurrence.time}</DialogDescription>
        </DialogHeader>

        <fieldset className="occ-edit-group">
          <legend className="tw-label">Что изменить</legend>
          <RadioGroup value={scope} onValueChange={(value) => setScope(value as EditScope)} className="occ-scope">
            {scopes.map((item) => (
              <label key={item.id} className={cn("occ-scope-item", scope === item.id && "is-active")}>
                <RadioGroupItem value={item.id} />
                <span><strong>{item.title}</strong><small>{item.hint}</small></span>
              </label>
            ))}
          </RadioGroup>
        </fieldset>

        <div className="occ-edit-group">
          <label className="tw-label" htmlFor="occ-edit-description">Описание</label>
          <Textarea id="occ-edit-description" value={description} onChange={(event) => setDescription(event.target.value)} rows={3} className="tw-textarea" />
        </div>

        <div className="occ-edit-row">
          <div className="occ-edit-group">
            <span className="tw-label" id="occ-edit-executor">Исполнитель</span>
            <Select value={executor} onValueChange={setExecutor}>
              <SelectTrigger aria-labelledby="occ-edit-executor" className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>{employeesBySurname().map((name) => <SelectItem key={name} value={name}>{name}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="occ-edit-group">
            <label className="tw-label" htmlFor="occ-edit-time">Время</label>
            <Input id="occ-edit-time" type="time" value={time} onChange={(event) => setTime(event.target.value)} aria-invalid={!timeValid} />
          </div>
        </div>

        <fieldset className="occ-edit-group" disabled={scheduleLocked}>
          <legend className="tw-label">Периодичность</legend>
          <div className="occ-edit-row">
            <Select value={frequency} onValueChange={(value) => setFrequency(value as TaskRecurrence["frequency"])} disabled={scheduleLocked}>
              <SelectTrigger aria-label="Периодичность" className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="daily">Каждый день</SelectItem>
                <SelectItem value="weekly">Каждую неделю</SelectItem>
                <SelectItem value="monthly">Каждый месяц</SelectItem>
                <SelectItem value="yearly">Каждый год</SelectItem>
              </SelectContent>
            </Select>
            <Input type="number" min={1} max={52} value={interval} onChange={(event) => setIntervalValue(event.target.value)} aria-label="Интервал повторения" disabled={scheduleLocked} />
          </div>
          {frequency === "weekly" && (
            <div className="occ-weekdays" role="group" aria-label="Дни недели">
              {weekdayNames.map((name, index) => (
                <button key={name} type="button" disabled={scheduleLocked} className={cn("occ-weekday", weekdays.includes(index) && "is-on")} aria-pressed={weekdays.includes(index)} onClick={() => toggleDay(index)}>{name}</button>
              ))}
            </div>
          )}
          {scheduleLocked && <p className="tw-hint">Расписание меняется для последующих выполнений или всей серии. Новое расписание действует начиная с текущего выполнения.</p>}
        </fieldset>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>Отмена</Button>
          <Button type="button" disabled={!timeValid || weeklyNeedsDay} onClick={save}>Сохранить</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
