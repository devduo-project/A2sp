"use client"

import { useMemo } from "react"
import { Check, CornerUpRight } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { categoryMeta } from "@/lib/planning/categories"
import { fmtClock, statusLabels } from "@/lib/planning/calc"
import { WEEKDAYS, dayShortDate } from "@/lib/planning/dates"
import type { Category, EntryStatus } from "@/lib/planning/types"
import { cn } from "@/lib/utils"

export const fieldClass = "border-plan-line bg-plan-card text-plan-ink shadow-none"

export function CategoryChip({ category, className }: { category: Category; className?: string }) {
  const meta = categoryMeta[category]
  const Icon = meta.icon
  return (
    <span className={cn("inline-flex max-w-full items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium", meta.chip, className)}>
      <Icon className="size-3 shrink-0" aria-hidden="true" />
      <span className="truncate">{meta.label}</span>
    </span>
  )
}

export function StatusMark({ status, className }: { status: EntryStatus; className?: string }) {
  const label = statusLabels[status]
  const base = "grid size-5 shrink-0 place-items-center rounded-full"
  if (status === "done")
    return (
      <span title={label} className={cn(base, "bg-plan-success text-plan-primary-fg", className)}>
        <Check className="size-3" aria-hidden="true" />
        <span className="sr-only">{label}</span>
      </span>
    )
  if (status === "partial")
    return (
      <span title={label} className={cn(base, "border-2 border-plan-warn bg-[conic-gradient(var(--plan-warn)_0_50%,transparent_0)]", className)}>
        <span className="sr-only">{label}</span>
      </span>
    )
  if (status === "carried")
    return (
      <span title={label} className={cn(base, "bg-plan-primary-soft text-plan-primary", className)}>
        <CornerUpRight className="size-3" aria-hidden="true" />
        <span className="sr-only">{label}</span>
      </span>
    )
  return (
    <span title={label} className={cn(base, "border-2 border-plan-line", className)}>
      <span className="sr-only">{label}</span>
    </span>
  )
}

export function LoadBar({ value, max, className }: { value: number; max: number; className?: string }) {
  const ratio = max > 0 ? Math.min(value / max, 1) : 0
  const over = value > max
  return (
    <div className={cn("h-1.5 overflow-hidden rounded-full bg-plan-primary-soft", className)} role="presentation">
      <div className={cn("h-full rounded-full transition-[width]", over ? "bg-plan-warn" : "bg-plan-primary")} style={{ width: `${ratio * 100}%` }} />
    </div>
  )
}

const SLOT_STEP = 30
const FIRST_SLOT = 6 * 60
const LAST_SLOT = 24 * 60

const withValue = (list: number[], value: number) => (list.includes(value) ? list : [...list, value].sort((a, b) => a - b))

export function IntervalSelect({
  startMin,
  plannedMin,
  onChange,
  disabled,
  id,
  compact,
}: {
  startMin: number
  plannedMin: number
  onChange: (startMin: number, plannedMin: number) => void
  disabled?: boolean
  id?: string
  compact?: boolean
}) {
  const endMin = startMin + plannedMin
  const starts = useMemo(() => withValue(Array.from({ length: (LAST_SLOT - FIRST_SLOT) / SLOT_STEP }, (_, i) => FIRST_SLOT + i * SLOT_STEP), startMin), [startMin])
  const ends = useMemo(() => {
    const list: number[] = []
    for (let m = startMin + SLOT_STEP; m <= LAST_SLOT; m += SLOT_STEP) list.push(m)
    return withValue(list, endMin)
  }, [startMin, endMin])

  const changeStart = (value: string) => {
    const nextStart = Number(value)
    const nextEnd = Math.min(nextStart + plannedMin, LAST_SLOT)
    onChange(nextStart, Math.max(nextEnd - nextStart, SLOT_STEP))
  }
  const triggerClass = compact ? "h-7 px-2 text-xs border-plan-line bg-plan-card text-plan-ink shadow-none" : cn("w-full", fieldClass)

  return (
    <div className={cn("flex items-center", compact ? "gap-1" : "gap-2")} role="group" aria-label="Плановое время">
      <Select value={String(startMin)} onValueChange={changeStart} disabled={disabled}>
        <SelectTrigger id={id} size={compact ? "sm" : undefined} className={triggerClass} aria-label="Начало интервала">
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="max-h-64">
          {starts.map((m) => (
            <SelectItem key={m} value={String(m)}>
              {fmtClock(m)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <span className="text-plan-muted" aria-hidden="true">
        –
      </span>
      <Select value={String(endMin)} onValueChange={(v) => onChange(startMin, Number(v) - startMin)} disabled={disabled}>
        <SelectTrigger size={compact ? "sm" : undefined} className={triggerClass} aria-label="Конец интервала">
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="max-h-64">
          {ends.map((m) => (
            <SelectItem key={m} value={String(m)}>
              {fmtClock(m)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}

export function DaySelect({ weekKey, value, onChange, disabled, id }: { weekKey: string; value: number | null; onChange: (day: number) => void; disabled?: boolean; id?: string }) {
  return (
    <Select value={value === null ? "" : String(value)} onValueChange={(v) => onChange(Number(v))} disabled={disabled}>
      <SelectTrigger id={id} className={cn("w-full", fieldClass)} aria-label="День выполнения">
        <SelectValue placeholder="Выберите день" />
      </SelectTrigger>
      <SelectContent>
        {WEEKDAYS.map((name, day) => (
          <SelectItem key={name} value={String(day)}>
            {name}, {dayShortDate(weekKey, day)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

export function DurationInput({ minutes, onChange, disabled, label }: { minutes: number; onChange: (minutes: number) => void; disabled?: boolean; label: string }) {
  const hours = Math.floor(minutes / 60)
  const mins = minutes % 60
  const clamp = (value: string, max: number) => Math.min(Math.max(Number(value) || 0, 0), max)
  return (
    <div className="flex items-center gap-1.5" role="group" aria-label={label}>
      <Input type="number" inputMode="numeric" min={0} max={24} value={hours} disabled={disabled} aria-label={`${label}: часы`} onChange={(e) => onChange(clamp(e.target.value, 24) * 60 + mins)} className={cn("h-9 w-14 px-2 text-center", fieldClass)} />
      <span className="text-sm text-plan-muted">ч</span>
      <Input type="number" inputMode="numeric" min={0} max={59} step={5} value={mins} disabled={disabled} aria-label={`${label}: минуты`} onChange={(e) => onChange(hours * 60 + clamp(e.target.value, 59))} className={cn("h-9 w-14 px-2 text-center", fieldClass)} />
      <span className="text-sm text-plan-muted">мин</span>
    </div>
  )
}

export function FieldLabel({ htmlFor, children, required }: { htmlFor?: string; children: React.ReactNode; required?: boolean }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-semibold text-plan-ink">
      {children}
      {required && <span className="ml-0.5 text-plan-primary">*</span>}
    </label>
  )
}
