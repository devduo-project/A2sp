"use client"

import { useMemo, useState } from "react"
import { CheckCircle2, ChevronRight } from "lucide-react"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { cn } from "@/lib/utils"
import { weekEntries, weekTotals } from "@/lib/planning/model"
import type { PlanEntry, WeekMeta } from "@/lib/planning/types"
import { formatMinutes, fromKey, MONTHS_NOM, weekPhase, weeksOfMonth, weekRangeLabel } from "@/lib/planning/week"

function statusOf(weekKey: string, currentWeekKey: string, meta: WeekMeta | undefined, count: number) {
  if (meta?.closed) return { label: "Закрыта", tone: "closed" }
  const phase = weekPhase(weekKey, currentWeekKey)
  if (phase === "current") return { label: "Текущая", tone: "current" }
  if (count === 0) return { label: phase === "future" ? "План не сформирован" : "Нет плана", tone: "empty" }
  if (phase === "future") return { label: meta?.draft ? "Черновик" : "Запланирована", tone: "draft" }
  return { label: "Завершена", tone: "past" }
}

export function HistorySheet({
  open,
  onOpenChange,
  entries,
  weekMeta,
  currentWeekKey,
  selectedWeekKey,
  onSelect,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  entries: PlanEntry[]
  weekMeta: Record<string, WeekMeta>
  currentWeekKey: string
  selectedWeekKey: string
  onSelect: (weekKey: string) => void
}) {
  const current = fromKey(currentWeekKey)
  const [year, setYear] = useState(current.getFullYear())
  const [month, setMonth] = useState<number | "all">(current.getMonth())

  const rows = useMemo(() => {
    return weeksOfMonth(year, month)
      .map((weekKey) => {
        const list = weekEntries(entries, weekKey)
        return { weekKey, list, totals: weekTotals(list), status: statusOf(weekKey, currentWeekKey, weekMeta[weekKey], list.length) }
      })
      .filter((row) => row.list.length > 0 || row.weekKey <= currentWeekKey)
      .sort((a, b) => (a.weekKey < b.weekKey ? 1 : -1))
  }, [entries, weekMeta, currentWeekKey, year, month])

  const years = [current.getFullYear() - 1, current.getFullYear(), current.getFullYear() + 1]

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="pl-sheet" aria-describedby="pl-history-desc">
        <SheetHeader className="pl-sheet-head">
          <SheetTitle>История недель</SheetTitle>
          <SheetDescription id="pl-history-desc">Выберите период, чтобы открыть недельную доску.</SheetDescription>
        </SheetHeader>
        <div className="pl-sheet-body">
          <div className="pl-history-filters">
            <Select value={String(month)} onValueChange={(value) => setMonth(value === "all" ? "all" : Number(value))}>
              <SelectTrigger aria-label="Месяц" size="sm"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Весь год</SelectItem>
                {MONTHS_NOM.map((name, index) => <SelectItem key={name} value={String(index)}>{name}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={String(year)} onValueChange={(value) => setYear(Number(value))}>
              <SelectTrigger aria-label="Год" size="sm"><SelectValue /></SelectTrigger>
              <SelectContent>{years.map((item) => <SelectItem key={item} value={String(item)}>{item}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <ul className="pl-history-list">
            {rows.map(({ weekKey, totals, status }) => (
              <li key={weekKey}>
                <button type="button" className={cn("pl-history-item", weekKey === selectedWeekKey && "is-selected")} onClick={() => { onSelect(weekKey); onOpenChange(false) }}>
                  <span className="pl-history-top">
                    <strong>{weekRangeLabel(weekKey)}</strong>
                    <span className={cn("pl-badge", `tone-${status.tone}`)}>{status.label}</span>
                  </span>
                  <span className="pl-history-stats">
                    <span>План <b>{formatMinutes(totals.plannedMinutes)}</b></span>
                    <span>Факт <b>{formatMinutes(totals.actualMinutes)}</b></span>
                    <span><CheckCircle2 aria-hidden /><b>{totals.doneCount}</b> из {totals.plannedCount}</span>
                  </span>
                  <ChevronRight className="pl-history-arrow" aria-hidden />
                </button>
              </li>
            ))}
            {rows.length === 0 && <li className="pl-history-empty">За выбранный период недель нет.</li>}
          </ul>
        </div>
      </SheetContent>
    </Sheet>
  )
}
