"use client"

import { CalendarPlus, Info, Lock } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { WEEK_NORM_MIN, fmtDuration } from "@/lib/planning/calc"
import type { WeekMeta, WeekRelation } from "@/lib/planning/types"

interface BannerProps {
  relation: WeekRelation
  meta: WeekMeta
  hasEntries: boolean
  onApprove: () => void
}

export function WeekBanner({ relation, meta, hasEntries, onApprove }: BannerProps) {
  let content: React.ReactNode = null
  let icon = <Info className="size-4 shrink-0 text-plan-primary" aria-hidden="true" />

  if (meta.closed) {
    icon = <Lock className="size-4 shrink-0 text-plan-muted" aria-hidden="true" />
    content =
      relation === "past" && !meta.editable ? (
        <>
          <span>Неделя закрыта: доступен только просмотр плана и результатов.</span>
          <Button variant="ghost" size="sm" className="ml-auto h-8 rounded-lg px-2 text-plan-primary hover:bg-plan-card" onClick={() => toast.success("Запрос на редактирование отправлен руководителю")}>
            Запросить редактирование
          </Button>
        </>
      ) : (
        <span>Неделя закрыта и доступна только для просмотра.</span>
      )
  } else if (relation === "past") {
    content = <span>Прошлая неделя. Редактирование разрешено, неделя ещё не закрыта.</span>
  } else if (relation === "future" && hasEntries) {
    content =
      meta.state === "draft" ? (
        <>
          <span>Черновик плана: согласование пока не подтверждено.</span>
          <Button variant="ghost" size="sm" className="ml-auto h-8 rounded-lg px-2 text-plan-primary hover:bg-plan-card" onClick={onApprove}>
            Отметить согласованным
          </Button>
        </>
      ) : (
        <span>План согласован с руководителем.</span>
      )
  }

  if (!content) return null
  return (
    <div role="status" className="flex flex-wrap items-center gap-2 rounded-xl border border-plan-line bg-plan-card px-3 py-2 text-sm text-plan-ink">
      {icon}
      {content}
    </div>
  )
}

export function EmptyWeek({ onCreate }: { onCreate: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-plan-line bg-plan-card px-6 py-12 text-center shadow-sm">
      <span className="grid size-12 place-items-center rounded-2xl bg-plan-primary-soft text-plan-primary">
        <CalendarPlus className="size-6" aria-hidden="true" />
      </span>
      <h2 className="text-lg font-bold text-plan-ink text-balance">План на эту неделю ещё не составлен</h2>
      <p className="max-w-md text-sm text-plan-muted text-pretty">
        Добавьте задачи из CRM и собственные записи, распределите их по дням. Свободно {fmtDuration(WEEK_NORM_MIN)} рабочего времени.
      </p>
      <Button onClick={onCreate} className="mt-1 h-11 rounded-xl bg-plan-primary px-6 text-base font-semibold text-plan-primary-fg shadow-md hover:bg-plan-primary/90">
        Сформировать план на неделю
      </Button>
    </div>
  )
}
