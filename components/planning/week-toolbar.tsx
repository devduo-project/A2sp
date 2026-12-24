"use client"

import { useState } from "react"
import { addDays } from "date-fns"
import { ru } from "date-fns/locale"
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, History, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { formatWeekRange, parseKey, weekKeyOf } from "@/lib/planning/dates"
import type { WeekRelation } from "@/lib/planning/types"
import { cn } from "@/lib/utils"

interface Props {
  weekKey: string
  relation: WeekRelation
  canAdd: boolean
  emptyFuture: boolean
  onSelectWeek: (key: string) => void
  onPrev: () => void
  onNext: () => void
  onCurrent: () => void
  onHistory: () => void
  onAdd: () => void
}


export function WeekToolbar({ weekKey, relation, canAdd, emptyFuture, onSelectWeek, onPrev, onNext, onCurrent, onHistory, onAdd }: Props) {
  const [calendarOpen, setCalendarOpen] = useState(false)
  const start = parseKey(weekKey)
  const end = addDays(start, 6)
  const ghost = "h-10 rounded-xl border border-plan-line bg-plan-card text-plan-ink shadow-none hover:bg-plan-soft"

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="ghost" size="icon" className={cn(ghost, "size-10")} onClick={onPrev} aria-label="Предыдущая неделя">
        <ChevronLeft className="size-4" />
      </Button>
      <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
        <PopoverTrigger asChild>
          <Button variant="ghost" className={cn(ghost, "gap-2 px-3 font-semibold")} aria-label={`Выбрать неделю: ${formatWeekRange(weekKey)}`}>
            <CalendarDays className="size-4 text-plan-primary" />
            <span className="tabular-nums">{formatWeekRange(weekKey)}</span>
            <ChevronDown className="size-4 text-plan-muted" />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-auto rounded-2xl border-plan-line bg-plan-card p-0 shadow-lg">
          <Calendar
            mode="single"
            locale={ru}
            weekStartsOn={1}
            defaultMonth={start}
            selected={start}
            onSelect={(date) => {
              if (!date) return
              onSelectWeek(weekKeyOf(date))
              setCalendarOpen(false)
            }}
            modifiers={{ inWeek: { from: start, to: end } }}
            modifiersClassNames={{ inWeek: "bg-plan-primary-soft rounded-md text-plan-ink" }}
          />
          <p className="border-t border-plan-line px-4 py-2.5 text-xs text-plan-muted">Выберите любую дату — откроется её неделя</p>
        </PopoverContent>
      </Popover>
      <Button variant="ghost" size="icon" className={cn(ghost, "size-10")} onClick={onNext} aria-label="Следующая неделя">
        <ChevronRight className="size-4" />
      </Button>
      <Button
        variant="ghost"
        className={cn(ghost, "px-3 font-semibold", relation === "current" ? "border-transparent bg-plan-primary-soft text-plan-primary hover:bg-plan-primary-soft" : "")}
        onClick={onCurrent}
        aria-current={relation === "current" ? "true" : undefined}
      >
        Текущая неделя
      </Button>
      <Button variant="ghost" className={cn(ghost, "gap-2 px-3")} onClick={onHistory}>
        <History className="size-4 text-plan-muted" />
        История недель
      </Button>
          <div className="ml-auto">
        {canAdd && (
          <Button
            onClick={onAdd}
            className={cn("gap-2 rounded-xl bg-plan-primary font-semibold text-plan-primary-fg shadow-sm hover:bg-plan-primary/90", emptyFuture ? "h-11 px-5 text-base shadow-md" : "h-10 px-4")}
          >
            <Plus className="size-4" />
            {emptyFuture ? "Сформировать план" : "Добавить в план"}
          </Button>
        )}
      </div>
    </div>
  )
}
