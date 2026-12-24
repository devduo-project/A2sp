"use client"

import { CheckCircle2, Clock3, Coffee, ListChecks } from "lucide-react"
import { formatMinutes } from "@/lib/planning/week"
import type { weekTotals } from "@/lib/planning/model"

type Totals = ReturnType<typeof weekTotals>

export function WeekSummary({ totals }: { totals: Totals }) {
  const cards = [
    { key: "plan", icon: Clock3, label: "Запланировано", value: formatMinutes(totals.plannedMinutes), tone: "blue" },
    { key: "fact", icon: CheckCircle2, label: "Фактически", value: formatMinutes(totals.actualMinutes), tone: "green", badge: totals.plannedMinutes ? `${totals.percent}%` : undefined },
    { key: "free", icon: Coffee, label: "Свободно", value: formatMinutes(totals.freeMinutes), tone: "violet" },
    { key: "done", icon: ListChecks, label: "Выполнено", value: `${totals.doneCount} из ${totals.plannedCount}`, tone: "sky" },
  ]
  return (
    <section className="pl-summary" aria-label="Сводные показатели недели">
      {cards.map(({ key, icon: Icon, label, value, tone, badge }) => (
        <div key={key} className="pl-summary-card">
          <span className={`pl-summary-icon tone-${tone}`}><Icon aria-hidden /></span>
          <div>
            <p>{label}</p>
            <strong>{value}{badge && <em>{badge}</em>}</strong>
          </div>
        </div>
      ))}
    </section>
  )
}
