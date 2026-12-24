"use client"

import { useState } from "react"
import { BarChart3, ChevronDown } from "lucide-react"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { Input } from "@/components/ui/input"
import { employee, statDefsByPosition } from "@/lib/planning/demo"
import { shiftWeek } from "@/lib/planning/dates"
import type { StatCell } from "@/lib/planning/types"
import { cn } from "@/lib/utils"

interface Props {
  weekKey: string
  stats: Record<string, Record<string, StatCell>>
  canEditPlan: boolean
  canEditFact: boolean
  open: boolean
  onOpenChange: (open: boolean) => void
  onChange: (key: string, patch: Partial<StatCell>) => void
}

const nf = new Intl.NumberFormat("ru-RU")
const fmt = (value: number | null) => (value === null ? "—" : nf.format(value))

function EditableCell({ value, disabled, label, numeric, onCommit }: { value: string; disabled: boolean; label: string; numeric: boolean; onCommit: (raw: string) => void }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState("")
  if (disabled)
    return <span className={cn("block px-2 py-1", value === "—" && "text-plan-muted")}>{value}</span>
  if (editing)
    return (
      <Input
        autoFocus
        inputMode={numeric ? "numeric" : "text"}
        value={draft}
        aria-label={label}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => {
          setEditing(false)
          onCommit(draft)
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur()
          if (e.key === "Escape") setEditing(false)
        }}
        className="h-8 w-full min-w-24 border-plan-primary bg-plan-card px-2 text-sm shadow-none"
      />
    )
  return (
    <button
      type="button"
      aria-label={`${label}: изменить, сейчас ${value}`}
      onClick={() => {
        setDraft(value === "—" ? "" : numeric ? value.replace(/\s|\u00a0/g, "") : value)
        setEditing(true)
      }}
      className={cn("block w-full rounded-md px-2 py-1 text-left hover:bg-plan-primary-soft/70 focus-visible:ring-2 focus-visible:ring-plan-primary/50 focus-visible:outline-none", value === "—" && "text-plan-muted")}
    >
      {value}
    </button>
  )
}

export function StatsBlock({ weekKey, stats, canEditPlan, canEditFact, open, onOpenChange, onChange }: Props) {
  const defs = statDefsByPosition[employee.position] ?? []
  const prevWeek = stats[shiftWeek(weekKey, -1)] ?? {}
  const current = stats[weekKey] ?? {}
  const parse = (raw: string) => {
    const cleaned = raw.replace(/\s|\u00a0/g, "").replace(",", ".")
    if (cleaned === "") return null
    const n = Number(cleaned)
    return Number.isFinite(n) && n >= 0 ? n : undefined
  }

  return (
    <Collapsible open={open} onOpenChange={onOpenChange} className="rounded-2xl border border-plan-line bg-plan-card shadow-sm">
      <CollapsibleTrigger className="flex w-full items-center gap-3 rounded-2xl p-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-plan-primary/50">
        <span className="grid size-9 place-items-center rounded-lg bg-plan-primary-soft text-plan-primary">
          <BarChart3 className="size-5" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-base font-bold text-plan-ink">Статистика</span>
          <span className="block text-sm text-plan-muted">Показатели для должности «{employee.position}»</span>
        </span>
        <ChevronDown className={cn("size-5 shrink-0 text-plan-muted transition-transform", open && "rotate-180")} aria-hidden="true" />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="overflow-x-auto px-4 pb-4">
          <table className="w-full min-w-[640px] border-collapse text-sm text-plan-ink">
            <thead>
              <tr className="text-left text-xs font-medium text-plan-muted">
                {["Показатель", "Единица измерения", "Прошлая неделя", "План", "Факт", "Примечание"].map((h) => (
                  <th key={h} scope="col" className="border-b border-plan-line px-2 py-2 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {defs.map((def) => {
                const cell = current[def.key] ?? { plan: null, fact: null, note: "" }
                const prev = prevWeek[def.key]?.fact ?? null
                const delta = prev && cell.fact !== null ? Math.round(((cell.fact - prev) / prev) * 100) : null
                return (
                  <tr key={def.key} className="border-b border-plan-line last:border-0">
                    <th scope="row" className="px-2 py-2 text-left font-semibold">
                      {def.label}
                    </th>
                    <td className="px-2 py-2 text-plan-muted">{def.unit}</td>
                    <td className="px-2 py-2 tabular-nums">{fmt(prev)}</td>
                    <td className="px-0 py-1 tabular-nums">
                      <EditableCell numeric label={`${def.label}, план`} value={fmt(cell.plan)} disabled={!canEditPlan} onCommit={(raw) => { const v = parse(raw); if (v !== undefined) onChange(def.key, { plan: v }) }} />
                    </td>
                    <td className="px-0 py-1 tabular-nums">
                      <EditableCell numeric label={`${def.label}, факт`} value={fmt(cell.fact)} disabled={!canEditFact} onCommit={(raw) => { const v = parse(raw); if (v !== undefined) onChange(def.key, { fact: v }) }} />
                      {delta !== null && (
                        <span className={cn("px-2 text-xs", delta >= 0 ? "text-plan-success" : "text-plan-unplanned-fg")}>
                          {delta >= 0 ? "+" : ""}
                          {delta}% к прошлой неделе
                        </span>
                      )}
                    </td>
                    <td className="px-0 py-1">
                      <EditableCell numeric={false} label={`${def.label}, примечание`} value={cell.note || "—"} disabled={!canEditPlan && !canEditFact} onCommit={(raw) => onChange(def.key, { note: raw.trim() })} />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </CollapsibleContent>
    </Collapsible>
  )
}
