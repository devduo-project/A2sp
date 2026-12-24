"use client"

import { CalendarCheck, CircleCheck, Lightbulb, Lock } from "lucide-react"
import { Button } from "@/components/ui/button"
import { DAY_NORM_MIN, actualMin, fmtDuration, fmtShort } from "@/lib/planning/calc"
import { WEEKDAYS_SHORT } from "@/lib/planning/dates"
import type { PlanEntry, UnplannedEntry, WeekMeta, WeekRelation } from "@/lib/planning/types"
import { LoadBar } from "./plan-ui"

interface Props {
  weekKey: string
  relation: WeekRelation
  meta: WeekMeta
  entries: PlanEntry[]
  unplanned: UnplannedEntry[]
  todayDay: number
  unfinishedCount: number
  carriedCount: number
  onFinishDay: () => void
  onCloseWeek: () => void
}

const shell = "flex flex-col gap-3 rounded-2xl border border-plan-line bg-plan-primary-soft/60 p-4 shadow-sm"

export function WeekSideCard({ relation, meta, entries, unplanned, todayDay, unfinishedCount, carriedCount, onFinishDay, onCloseWeek }: Props) {
  if (meta.closed) {
    return (
      <aside className={shell} aria-label="Итоги недели">
        <h2 className="flex items-center gap-2 text-sm font-bold text-plan-ink">
          <Lock className="size-4 text-plan-primary" aria-hidden="true" />
          Неделя закрыта
        </h2>
        <p className="text-sm text-plan-muted text-pretty">
          {carriedCount > 0 ? `На следующую неделю перенесено записей: ${carriedCount}. История этой недели сохранена.` : "Незавершённых записей для переноса не было."}
        </p>
      </aside>
    )
  }

  if (relation === "future") {
    const loads = [0, 1, 2, 3, 4].map((d) => ({ d, planned: entries.filter((e) => e.day === d).reduce((s, e) => s + e.plannedMin, 0) }))
    return (
      <aside className={shell} aria-label="Свободная загрузка">
        <h2 className="flex items-center gap-2 text-sm font-bold text-plan-ink">
          <CalendarCheck className="size-4 text-plan-primary" aria-hidden="true" />
          Свободная загрузка
        </h2>
        <ul className="space-y-2">
          {loads.map(({ d, planned }) => (
            <li key={d} className="flex items-center gap-3 text-sm">
              <span className="w-6 font-medium text-plan-ink">{WEEKDAYS_SHORT[d]}</span>
              <LoadBar value={planned} max={DAY_NORM_MIN} className="flex-1 bg-plan-card" />
              <span className="w-16 text-right text-xs tabular-nums text-plan-muted">{fmtShort(Math.max(0, DAY_NORM_MIN - planned))}</span>
            </li>
          ))}
        </ul>
        <p className="text-xs text-plan-muted">Свободное время по дням с учётом рабочего графика</p>
      </aside>
    )
  }

  if (relation === "past") {
    return (
      <aside className={shell} aria-label="Закрытие недели">
        <h2 className="flex items-center gap-2 text-sm font-bold text-plan-ink">
          <CalendarCheck className="size-4 text-plan-primary" aria-hidden="true" />
          Неделя завершена
        </h2>
        <p className="text-sm text-plan-muted text-pretty">
          {unfinishedCount > 0 ? `Незавершённых записей: ${unfinishedCount}. Закройте неделю и при желании перенесите их на следующую.` : "Все записи недели обработаны. Можно закрывать неделю."}
        </p>
        <Button className="h-10 rounded-xl bg-plan-primary text-plan-primary-fg hover:bg-plan-primary/90" onClick={onCloseWeek}>
          Закрыть неделю
        </Button>
      </aside>
    )
  }

  const dayDone = meta.closedDays.includes(todayDay)
  const planned = entries.filter((e) => e.day === todayDay).reduce((s, e) => s + e.plannedMin, 0)
  const actual = entries.filter((e) => e.day === todayDay).reduce((s, e) => s + actualMin(e), 0) + unplanned.filter((u) => u.day === todayDay).reduce((s, u) => s + u.minutes, 0)
  const rest = Math.max(0, planned - actual)

  return (
    <aside className={shell} aria-label="Завершение дня">
      <h2 className="flex items-center gap-2 text-sm font-bold text-plan-ink">
        <Lightbulb className="size-4 text-plan-primary" aria-hidden="true" />
        Завершите учёт дня
      </h2>
      <p className="text-sm text-plan-muted text-pretty">
        Вы запланировали {fmtDuration(planned)} на сегодня, фактически указано {fmtDuration(actual)}. {rest > 0 ? `Осталось добавить ${fmtDuration(rest)}.` : "Всё запланированное время учтено."}
      </p>
      {dayDone ? (
        <p className="flex items-center gap-1.5 rounded-xl bg-plan-card px-3 py-2 text-sm font-medium text-plan-success">
          <CircleCheck className="size-4" aria-hidden="true" />
          День завершён
        </p>
      ) : (
        <Button variant="ghost" className="h-10 rounded-xl border border-plan-line bg-plan-card text-plan-ink shadow-none hover:bg-plan-soft" onClick={onFinishDay}>
          Завершить день
        </Button>
      )}
      <Button variant="ghost" size="sm" className="h-8 self-start rounded-lg px-2 text-plan-primary hover:bg-plan-card" onClick={onCloseWeek}>
        Закрыть неделю
      </Button>
    </aside>
  )
}
