"use client"

import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, History, Plus } from "lucide-react"
import { ru } from "date-fns/locale"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { cn } from "@/lib/utils"
import { fromKey, shiftWeek, weekKeyOf, weekRangeLabel } from "@/lib/planning/week"

export function WeekToolbar({
  weekKey,
  currentWeekKey,
  badge,
  addLabel,
  canAdd,
  onWeekChange,
  onHistory,
  onAdd,
}: {
  weekKey: string
  currentWeekKey: string
  badge: { label: string; tone: "current" | "past" | "future" | "closed" | "draft" }
  addLabel: string
  canAdd: boolean
  onWeekChange: (weekKey: string) => void
  onHistory: () => void
  onAdd: () => void
}) {
  const [calendarOpen, setCalendarOpen] = useState(false)
  const isCurrent = weekKey === currentWeekKey
  return (
    <section className="pl-toolbar" aria-label="Навигация по неделям">
      <div className="pl-toolbar-nav">
        <Button type="button" variant="outline" size="icon" className="pl-icon-btn" aria-label="Предыдущая неделя" onClick={() => onWeekChange(shiftWeek(weekKey, -1))}>
          <ChevronLeft aria-hidden />
        </Button>
        <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
          <PopoverTrigger asChild>
            <Button type="button" variant="outline" className="pl-range-btn" aria-label="Выбрать неделю по дате">
              <CalendarDays aria-hidden />
              {weekRangeLabel(weekKey)}
              <ChevronDown aria-hidden />
            </Button>
          </PopoverTrigger>
          <PopoverContent align="start" className="pl-calendar-pop">
            <Calendar
              mode="single"
              locale={ru}
              weekStartsOn={1}
              defaultMonth={fromKey(weekKey)}
              selected={fromKey(weekKey)}
              modifiers={{ selectedWeek: { from: fromKey(weekKey), to: fromKey(shiftWeek(weekKey, 1)) } }}
              onSelect={(date) => {
                if (!date) return
                onWeekChange(weekKeyOf(date))
                setCalendarOpen(false)
              }}
            />
          </PopoverContent>
        </Popover>
        <Button type="button" variant="outline" size="icon" className="pl-icon-btn" aria-label="Следующая неделя" onClick={() => onWeekChange(shiftWeek(weekKey, 1))}>
          <ChevronRight aria-hidden />
        </Button>
        <Button type="button" variant="outline" className={cn("pl-current-btn", isCurrent && "is-active")} onClick={() => onWeekChange(currentWeekKey)} disabled={isCurrent}>
          Текущая неделя
        </Button>
        <Button type="button" variant="outline" className="pl-history-btn" onClick={onHistory}>
          <History aria-hidden />История недель
        </Button>
        <span className={cn("pl-badge", `tone-${badge.tone}`)}>{badge.label}</span>
      </div>
      {canAdd && (
        <Button type="button" className="pl-add-btn" onClick={onAdd}>
          <Plus aria-hidden />{addLabel}
        </Button>
      )}
    </section>
  )
}
