"use client"

import { useState, type ComponentProps } from "react"
import { CalendarEmployeesPicker } from "@/components/calendar/calendar-employees-picker"
import { CalendarCheck, ClipboardList, ChevronLeft, ChevronRight, ListTodo, Plus, Users } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { addDays, isSameDay, monthNames, PROTOTYPE_TODAY, startOfWeek, weekdayShortNames } from "@/lib/calendar"
import { cn } from "@/lib/utils"

function MiniCalendar({ month, selected, onMonthChange, onSelect }: { month: Date; selected: Date; onMonthChange: (month: Date) => void; onSelect: (date: Date) => void }) {
  const [picking, setPicking] = useState(false)
  const [pickerYear, setPickerYear] = useState(month.getFullYear())
  const first = new Date(month.getFullYear(), month.getMonth(), 1)
  const start = startOfWeek(first)
  const weeks = Math.ceil(((startOfWeek(new Date(month.getFullYear(), month.getMonth() + 1, 0)).getTime() - start.getTime()) / 86_400_000 + 7) / 7)
  const days = Array.from({ length: weeks * 7 }, (_, index) => addDays(start, index))
  const step = (delta: number) => onMonthChange(new Date(month.getFullYear(), month.getMonth() + delta, 1))

  return (
    <div className="cal-mini" aria-label="Мини-календарь">
      <div className="cal-mini-head">
        <button type="button" className="cal-mini-title" aria-expanded={picking} onClick={() => { setPickerYear(month.getFullYear()); setPicking((value) => !value) }}>
          {monthNames[month.getMonth()]} {month.getFullYear()}
        </button>
        <div className="cal-mini-nav">
          {picking ? (
            <>
              <button type="button" aria-label="Предыдущий год" onClick={() => setPickerYear((year) => year - 1)}><ChevronLeft /></button>
              <button type="button" aria-label="Следующий год" onClick={() => setPickerYear((year) => year + 1)}><ChevronRight /></button>
            </>
          ) : (
            <>
              <button type="button" aria-label="Предыдущий месяц" onClick={() => step(-1)}><ChevronLeft /></button>
              <button type="button" aria-label="Следующий месяц" onClick={() => step(1)}><ChevronRight /></button>
            </>
          )}
        </div>
      </div>

      {picking ? (
        <div className="cal-mini-picker">
          <p>{pickerYear}</p>
          <div>
            {monthNames.map((name, index) => (
              <button
                key={name}
                type="button"
                className={cn(pickerYear === month.getFullYear() && index === month.getMonth() && "is-current")}
                onClick={() => { onMonthChange(new Date(pickerYear, index, 1)); setPicking(false) }}
              >
                {name.slice(0, 3)}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="cal-mini-grid" role="grid">
          {weekdayShortNames.map((name) => <span key={name} className="cal-mini-weekday" role="columnheader">{name}</span>)}
          {days.map((day) => (
            <button
              key={day.toISOString()}
              type="button"
              role="gridcell"
              aria-label={day.toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" })}
              aria-selected={isSameDay(day, selected)}
              className={cn("cal-mini-day", day.getMonth() !== month.getMonth() && "is-outside", isSameDay(day, PROTOTYPE_TODAY) && "is-today", isSameDay(day, selected) && "is-selected")}
              onClick={() => onSelect(day)}
            >
              {day.getDate()}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export function CalendarSidebar({
  month,
  selected,
  showTasks,
  showMeetings,
  showPlans,
  canCreateTask,
  onMonthChange,
  onSelect,
  onShowTasks,
  onShowMeetings,
  onShowPlans,
  onCreateTask,
  onCreateMeeting,
  people,
}: {
  people: ComponentProps<typeof CalendarEmployeesPicker>
  month: Date
  selected: Date
  showTasks: boolean
  showMeetings: boolean
  showPlans: boolean
  canCreateTask: boolean
  onMonthChange: (month: Date) => void
  onSelect: (date: Date) => void
  onShowTasks: (value: boolean) => void
  onShowMeetings: (value: boolean) => void
  onShowPlans: (value: boolean) => void
  onCreateTask: () => void
  onCreateMeeting: () => void
}) {
  return (
    <aside className="cal-sidebar" aria-label="Навигация по календарю">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" className="cal-create"><Plus data-icon="inline-start" />Создать</Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="cal-create-menu">
          <DropdownMenuItem disabled={!canCreateTask} onSelect={onCreateTask}><ListTodo />Задача</DropdownMenuItem>
          <DropdownMenuItem onSelect={onCreateMeeting}><Users />Встреча</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <MiniCalendar month={month} selected={selected} onMonthChange={onMonthChange} onSelect={onSelect} />

      <fieldset className="cal-filters">
        <legend>Отображать</legend>
        <label className="cal-filter cal-filter-task">
          <Checkbox checked={showTasks} onCheckedChange={(value) => onShowTasks(value === true)} />
          <ListTodo aria-hidden="true" />
          <span>Задачи</span>
        </label>
        <label className="cal-filter cal-filter-meeting">
          <Checkbox checked={showMeetings} onCheckedChange={(value) => onShowMeetings(value === true)} />
          <CalendarCheck aria-hidden="true" />
          <span>Встречи</span>
        </label>
        <label className="cal-filter cal-filter-plan">
          <Checkbox checked={showPlans} onCheckedChange={(value) => onShowPlans(value === true)} />
          <ClipboardList aria-hidden="true" />
          <span>Планирование</span>
        </label>
      </fieldset>

      <CalendarEmployeesPicker {...people} />
    </aside>
  )
}
