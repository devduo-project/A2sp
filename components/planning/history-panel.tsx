"use client"

import { useMemo, useState } from "react"
import { ChevronRight } from "lucide-react"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { fmtDuration, weekTotals } from "@/lib/planning/calc"
import { MONTHS_NOM, formatWeekRange, parseKey, weekOverlapsMonth, weekRelation } from "@/lib/planning/dates"
import { cn } from "@/lib/utils"
import type { PlanningStore } from "./use-planning-store"

interface Props {
  open: boolean
  store: PlanningStore
  activeWeek: string
  onClose: () => void
  onPick: (weekKey: string) => void
}

export function HistoryPanel({ open, store, activeWeek, onClose, onPick }: Props) {
  const [month, setMonth] = useState("all")
  const [year, setYear] = useState("all")

  const weeks = useMemo(() => {
    const keys = new Set<string>([store.todayKey, ...Object.keys(store.weekMeta), ...store.entries.map((e) => e.weekKey)])
    return [...keys].sort().reverse().map((key) => {
      const entries = store.entries.filter((e) => e.weekKey === key)
      const unplanned = store.unplanned.filter((u) => u.weekKey === key)
      const meta = store.metaOf(key)
      const relation = weekRelation(key, store.todayKey)
      const status = meta.closed ? "Закрыта" : relation === "current" ? "Текущая" : relation === "future" ? (meta.state === "draft" ? "Черновик" : "Согласован") : "Ожидает закрытия"
      return { key, totals: weekTotals(entries, unplanned), status, relation, closed: meta.closed }
    })
  }, [store])

  const years = useMemo(() => [...new Set(weeks.map((w) => parseKey(w.key).getFullYear()))].sort((a, b) => b - a), [weeks])
  const filtered = weeks.filter((w) => {
    if (year === "all" && month === "all") return true
    const y = year === "all" ? parseKey(w.key).getFullYear() : Number(year)
    if (year !== "all" && !weekOverlapsMonth(w.key, y, month === "all" ? null : Number(month))) return false
    if (year === "all" && month !== "all") return years.some((yy) => weekOverlapsMonth(w.key, yy, Number(month)) && parseKey(w.key).getFullYear() === yy)
    return true
  })

  return (
    <Sheet open={open} onOpenChange={(value) => !value && onClose()}>
      <SheetContent className="w-full gap-0 border-plan-line bg-plan-card p-0 text-plan-ink sm:max-w-[460px]">
        <SheetHeader className="gap-1 border-b border-plan-line p-5 pr-12">
          <SheetTitle className="text-lg font-bold">История недель</SheetTitle>
          <SheetDescription className="text-sm text-plan-muted">Выберите неделю, чтобы открыть её доску</SheetDescription>
        </SheetHeader>
        <div className="grid grid-cols-2 gap-2 border-b border-plan-line p-4">
          <Select value={month} onValueChange={setMonth}>
            <SelectTrigger aria-label="Месяц" className="w-full border-plan-line bg-plan-card shadow-none">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Все месяцы</SelectItem>
              {MONTHS_NOM.map((name, i) => (
                <SelectItem key={name} value={String(i)}>
                  {name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={year} onValueChange={setYear}>
            <SelectTrigger aria-label="Год" className="w-full border-plan-line bg-plan-card shadow-none">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Все годы</SelectItem>
              {years.map((y) => (
                <SelectItem key={y} value={String(y)}>
                  {y}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <ul className="flex-1 space-y-2 overflow-y-auto p-4">
          {filtered.map((w) => (
            <li key={w.key}>
              <button
                type="button"
                onClick={() => onPick(w.key)}
                className={cn("flex w-full items-center gap-3 rounded-xl border p-3 text-left transition hover:bg-plan-soft focus-visible:ring-2 focus-visible:ring-plan-primary/50 focus-visible:outline-none", w.key === activeWeek ? "border-plan-primary bg-plan-primary-soft/50" : "border-plan-line")}
              >
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold tabular-nums">{formatWeekRange(w.key)}</span>
                    <span className={cn("rounded-md px-1.5 py-0.5 text-xs font-medium", w.closed ? "bg-plan-success-soft text-plan-success" : w.relation === "current" ? "bg-plan-primary-soft text-plan-primary" : "bg-plan-warn-soft text-plan-unplanned-fg")}>{w.status}</span>
                  </span>
                  <span className="mt-1.5 grid grid-cols-3 gap-2 text-xs text-plan-muted">
                    <span>
                      План
                      <span className="block text-sm font-semibold tabular-nums text-plan-ink">{fmtDuration(w.totals.planned)}</span>
                    </span>
                    <span>
                      Факт
                      <span className="block text-sm font-semibold tabular-nums text-plan-ink">{fmtDuration(w.totals.actual)}</span>
                    </span>
                    <span>
                      Выполнено
                      <span className="block text-sm font-semibold tabular-nums text-plan-ink">
                        {w.totals.done} из {w.totals.total}
                      </span>
                    </span>
                  </span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-plan-muted" aria-hidden="true" />
              </button>
            </li>
          ))}
          {filtered.length === 0 && <li className="rounded-xl border border-dashed border-plan-line p-6 text-center text-sm text-plan-muted">За выбранный период недель нет</li>}
        </ul>
      </SheetContent>
    </Sheet>
  )
}
