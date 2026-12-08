"use client"

import { ChevronLeft, ChevronRight, PanelLeftClose, PanelLeftOpen } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { calendarViewOptions, type CalendarView } from "@/lib/calendar"

export function CalendarToolbar({
  title,
  view,
  sidebarOpen,
  onToggleSidebar,
  onToday,
  onPrevious,
  onNext,
  onViewChange,
}: {
  title: string
  view: CalendarView
  sidebarOpen: boolean
  onToggleSidebar: () => void
  onToday: () => void
  onPrevious: () => void
  onNext: () => void
  onViewChange: (view: CalendarView) => void
}) {
  const unit = view === "month" ? "месяц" : view === "week" ? "неделю" : view === "3days" ? "3 дня" : "день"
  return (
    <header className="cal-toolbar">
      <div className="cal-toolbar-left">
        <Tooltip>
          <TooltipTrigger asChild>
            <button type="button" className="cal-icon-btn" aria-label={sidebarOpen ? "Свернуть панель" : "Развернуть панель"} aria-expanded={sidebarOpen} onClick={onToggleSidebar}>
              {sidebarOpen ? <PanelLeftClose /> : <PanelLeftOpen />}
            </button>
          </TooltipTrigger>
          <TooltipContent>{sidebarOpen ? "Свернуть панель" : "Развернуть панель"}</TooltipContent>
        </Tooltip>
        <Button type="button" variant="outline" onClick={onToday}>Сегодня</Button>
        <div className="cal-toolbar-arrows">
          <Tooltip>
            <TooltipTrigger asChild><button type="button" className="cal-icon-btn" aria-label={`Назад на ${unit}`} onClick={onPrevious}><ChevronLeft /></button></TooltipTrigger>
            <TooltipContent>Назад</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild><button type="button" className="cal-icon-btn" aria-label={`Вперёд на ${unit}`} onClick={onNext}><ChevronRight /></button></TooltipTrigger>
            <TooltipContent>Вперёд</TooltipContent>
          </Tooltip>
        </div>
        <h1 className="cal-title" aria-live="polite">{title}</h1>
      </div>
      <Select value={view} onValueChange={(value) => onViewChange(value as CalendarView)}>
        <SelectTrigger aria-label="Режим календаря" className="cal-view-select"><SelectValue /></SelectTrigger>
        <SelectContent align="end">
          <SelectGroup>{calendarViewOptions.map((option) => <SelectItem key={option.id} value={option.id}>{option.label}</SelectItem>)}</SelectGroup>
        </SelectContent>
      </Select>
    </header>
  )
}
