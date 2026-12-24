"use client"

import { CheckCircle2, Clock, Coffee, ListChecks } from "lucide-react"
import { WEEK_NORM_MIN, fmtDuration } from "@/lib/planning/calc"
import { cn } from "@/lib/utils"

interface Totals {
  planned: number
  actual: number
  actualUnplanned: number
  free: number
  done: number
  total: number
}

function Card({ icon: Icon, tone, label, value, hint, badge }: { icon: React.ElementType; tone: string; label: string; value: string; hint?: string; badge?: string }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-plan-line bg-plan-card px-4 py-3.5 shadow-sm">
      <span className={cn("grid size-11 shrink-0 place-items-center rounded-xl", tone)}>
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="text-sm text-plan-muted">{label}</p>
        <div className="flex flex-wrap items-center gap-x-2">
          <p className="text-xl font-bold tabular-nums text-plan-ink">{value}</p>
          {badge && <span className="rounded-md bg-plan-success-soft px-1.5 py-0.5 text-xs font-semibold text-plan-success">{badge}</span>}
        </div>
        {hint && <p className="truncate text-xs text-plan-muted">{hint}</p>}
      </div>
    </div>
  )
}

export function SummaryCards({ totals }: { totals: Totals }) {
  const percent = totals.planned > 0 ? Math.round((totals.actual / totals.planned) * 100) : null
  return (
    <section aria-label="Сводные показатели недели" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      <Card icon={Clock} tone="bg-plan-primary-soft text-plan-primary" label="Запланировано" value={fmtDuration(totals.planned)} hint={`норма недели ${fmtDuration(WEEK_NORM_MIN)}`} />
      <Card
        icon={CheckCircle2}
        tone="bg-plan-success-soft text-plan-success"
        label="Фактически"
        value={fmtDuration(totals.actual)}
        badge={percent !== null ? `${percent}%` : undefined}
        hint={totals.actualUnplanned > 0 ? `в т. ч. незапланированная ${fmtDuration(totals.actualUnplanned)}` : undefined}
      />
      <Card icon={Coffee} tone="bg-plan-learning text-plan-learning-fg" label="Свободно" value={fmtDuration(totals.free)} hint="с учётом рабочего графика" />
      <Card icon={ListChecks} tone="bg-plan-leads text-plan-leads-fg" label="Выполнено" value={`${totals.done} из ${totals.total}`} hint="записей недели" />
    </section>
  )
}
