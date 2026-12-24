"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { actualMin, fmtDuration, fmtShort, statusLabels } from "@/lib/planning/calc"
import { formatWeekRange } from "@/lib/planning/dates"
import type { PlanEntry, UnplannedEntry } from "@/lib/planning/types"

interface Props {
  open: boolean
  weekKey: string
  totals: { planned: number; actual: number; done: number; total: number; actualUnplanned: number; unfinished: PlanEntry[] }
  unplanned: UnplannedEntry[]
  onClose: () => void
  onConfirm: (carryIds: string[]) => void
}

export function WeekCloseDialog(props: Props) {
  return (
    <Dialog open={props.open} onOpenChange={(open) => !open && props.onClose()}>
      <DialogContent className="max-w-md gap-4 rounded-2xl border-plan-line bg-plan-card text-plan-ink">
        <CloseBody key={props.weekKey} {...props} />
      </DialogContent>
    </Dialog>
  )
}

function CloseBody({ weekKey, totals, unplanned, onClose, onConfirm }: Props) {
  const [selected, setSelected] = useState<string[]>(() => totals.unfinished.map((e) => e.id))
  const toggle = (id: string, value: boolean) => setSelected((prev) => (value ? [...prev, id] : prev.filter((x) => x !== id)))

  const confirm = (carry: boolean) => {
    onConfirm(carry ? selected : [])
    toast.success(carry && selected.length > 0 ? `Неделя закрыта, перенесено записей: ${selected.length}` : "Неделя закрыта")
    onClose()
  }

  const rows: [string, string][] = [
    ["Плановое время", fmtDuration(totals.planned)],
    ["Фактическое время", fmtDuration(totals.actual)],
    ["Выполнено записей", `${totals.done} из ${totals.total}`],
    ["Незавершённых записей", String(totals.unfinished.length)],
    ["Незапланированная работа", unplanned.length > 0 ? `${unplanned.length} · ${fmtDuration(totals.actualUnplanned)}` : "нет"],
  ]

  return (
    <>
      <DialogHeader>
        <DialogTitle className="text-lg font-bold">Закрытие недели</DialogTitle>
        <DialogDescription className="tabular-nums">{formatWeekRange(weekKey)}</DialogDescription>
      </DialogHeader>
      <dl className="divide-y divide-plan-line rounded-xl border border-plan-line text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-center justify-between px-3 py-2">
            <dt className="text-plan-muted">{label}</dt>
            <dd className="font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      {totals.unfinished.length > 0 && (
        <div>
          <p className="mb-2 text-sm font-semibold">Перенести на следующую неделю?</p>
          <ul className="max-h-48 space-y-1.5 overflow-y-auto">
            {totals.unfinished.map((e) => (
              <li key={e.id}>
                <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-plan-line px-3 py-2 text-sm hover:bg-plan-soft">
                  <Checkbox className="mt-0.5" checked={selected.includes(e.id)} onCheckedChange={(v) => toggle(e.id, v === true)} aria-label={e.title} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium leading-snug">{e.title}</span>
                    <span className="text-xs text-plan-muted">
                      {statusLabels[e.status]} · факт {fmtShort(actualMin(e))}
                    </span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-plan-muted text-pretty">Перенос выполняется только после вашего подтверждения. Связь с исходной записью, история недели и затраченное время сохраняются.</p>
        </div>
      )}
      <DialogFooter className="gap-2 sm:justify-between">
        <Button variant="ghost" className="rounded-lg border border-plan-line" onClick={onClose}>
          Отмена
        </Button>
        <div className="flex flex-col gap-2 sm:flex-row">
          {totals.unfinished.length > 0 && (
            <Button variant="ghost" className="rounded-lg border border-plan-line" onClick={() => confirm(false)}>
              Закрыть без переноса
            </Button>
          )}
          <Button className="rounded-lg bg-plan-primary text-plan-primary-fg hover:bg-plan-primary/90" onClick={() => confirm(true)}>
            {totals.unfinished.length > 0 ? `Перенести (${selected.length}) и закрыть` : "Закрыть неделю"}
          </Button>
        </div>
      </DialogFooter>
    </>
  )
}
