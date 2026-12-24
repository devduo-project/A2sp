"use client"

import { CornerDownRight, Link2, UserCheck } from "lucide-react"
import { actualMin, fmtShort } from "@/lib/planning/calc"
import { categoryMeta } from "@/lib/planning/categories"
import type { PlanEntry } from "@/lib/planning/types"
import { cn } from "@/lib/utils"
import { CategoryChip, StatusMark } from "./plan-ui"

interface Props {
  entry: PlanEntry
  draggable: boolean
  dragging: boolean
  onOpen: () => void
  onDragStart: () => void
  onDragEnd: () => void
}

export function EntryCard({ entry, draggable, dragging, onOpen, onDragStart, onDragEnd }: Props) {
  const actual = actualMin(entry)
  const meta = categoryMeta[entry.category]
  const Icon = meta.icon
  const over = actual > entry.plannedMin

  return (
    <div
      role="button"
      tabIndex={0}
      draggable={draggable}
      aria-label={`${entry.title}. Открыть запись`}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault()
          onOpen()
        }
      }}
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = "move"
        e.dataTransfer.setData("text/plain", entry.id)
        onDragStart()
      }}
      onDragEnd={onDragEnd}
      className={cn(
        "group relative flex cursor-pointer flex-col gap-2 rounded-xl border border-plan-line bg-plan-card p-2.5 text-left shadow-sm outline-none transition",
        "hover:border-plan-primary/40 hover:shadow-md focus-visible:ring-2 focus-visible:ring-plan-primary/50",
        draggable && "active:cursor-grabbing",
        dragging && "opacity-40",
        entry.status === "carried" && "bg-plan-soft",
      )}
    >
      <div className="flex items-start gap-2">
        <span className={cn("mt-0.5 grid size-6 shrink-0 place-items-center rounded-md", meta.chip)}>
          <Icon className="size-3.5" aria-hidden="true" />
        </span>
        <p className={cn("min-w-0 flex-1 text-[13px] font-semibold leading-snug text-plan-ink text-pretty", entry.status === "carried" && "text-plan-muted")}>{entry.title}</p>
        <StatusMark status={entry.status} />
      </div>

      {entry.leadName && (
        <p className="flex items-center gap-1 text-xs text-plan-muted">
          <Link2 className="size-3 shrink-0" aria-hidden="true" />
          <span className="truncate">{entry.leadName}</span>
        </p>
      )}

      <div className="flex flex-wrap items-center gap-1">
        <CategoryChip category={entry.category} />
        {entry.source === "crm" && (
          <span className="inline-flex items-center gap-1 rounded-md bg-plan-primary-soft px-1.5 py-0.5 text-xs font-medium text-plan-primary">
            <UserCheck className="size-3" aria-hidden="true" />
            Назначено руководителем
          </span>
        )}
      </div>

      {entry.carriedFromId && (
        <p className="flex items-center gap-1 text-xs text-plan-muted">
          <CornerDownRight className="size-3 shrink-0" aria-hidden="true" />
          Перенесено{entry.priorActualMin > 0 ? ` · ранее ${fmtShort(entry.priorActualMin)}` : ""}
        </p>
      )}

      <div className="flex items-center justify-between gap-2 border-t border-plan-line pt-1.5 text-xs tabular-nums text-plan-muted">
        <span>План: {fmtShort(entry.plannedMin)}</span>
        <span className={cn(over && "font-semibold text-plan-warn")}>Факт: {fmtShort(actual)}</span>
      </div>
    </div>
  )
}
