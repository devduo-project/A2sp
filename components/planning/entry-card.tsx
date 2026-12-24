"use client"

import type { DragEvent } from "react"
import { ArrowRightCircle, BarChart3, BookOpen, CheckCircle2, Circle, CircleDot, Handshake, Repeat2, UserCheck, Zap } from "lucide-react"
import { cn } from "@/lib/utils"
import { actualMinutes, CATEGORY_META, STATUS_LABEL } from "@/lib/planning/model"
import { formatHoursShort } from "@/lib/planning/week"
import type { EntryStatus, PlanCategory, PlanEntry } from "@/lib/planning/types"

const CATEGORY_ICON: Record<PlanCategory, typeof BarChart3> = {
  metrics: BarChart3,
  leads: Handshake,
  regular: Repeat2,
  learning: BookOpen,
  unplanned: Zap,
}

export function CategoryIcon({ category, className }: { category: PlanCategory; className?: string }) {
  const Icon = CATEGORY_ICON[category]
  return <Icon className={className} aria-hidden />
}

export function StatusIcon({ status, className }: { status: EntryStatus; className?: string }) {
  const label = STATUS_LABEL[status]
  if (status === "done") return <CheckCircle2 className={cn("pl-status pl-status-done", className)} aria-label={label} />
  if (status === "partial") return <CircleDot className={cn("pl-status pl-status-partial", className)} aria-label={label} />
  if (status === "moved") return <ArrowRightCircle className={cn("pl-status pl-status-moved", className)} aria-label={label} />
  return <Circle className={cn("pl-status pl-status-idle", className)} aria-label={label} />
}

export function EntryCard({
  entry,
  draggable,
  onOpen,
  onDragStart,
  dragging,
}: {
  entry: PlanEntry
  draggable: boolean
  onOpen: (id: string) => void
  onDragStart?: (event: DragEvent<HTMLElement>, id: string) => void
  dragging?: boolean
}) {
  const actual = actualMinutes(entry)
  return (
    <article
      className={cn("pl-card", `pl-tone-${entry.category}`, dragging && "is-dragging", entry.status === "moved" && "is-moved")}
      draggable={draggable}
      onDragStart={(event) => onDragStart?.(event, entry.id)}
    >
      <button type="button" className="pl-card-body" onClick={() => onOpen(entry.id)} aria-label={`Открыть запись: ${entry.title}`}>
        <span className="pl-card-top">
          <span className="pl-card-icon"><CategoryIcon category={entry.category} /></span>
          <span className="pl-card-title">{entry.title}</span>
          <StatusIcon status={entry.status} />
        </span>
        <span className="pl-card-tags">
          <span className="pl-chip">{CATEGORY_META[entry.category].label}</span>
          {entry.source === "crm" && <span className="pl-flag"><UserCheck aria-hidden />Назначено руководителем</span>}
          {entry.carriedFromId && <span className="pl-flag pl-flag-carry"><Repeat2 aria-hidden />С прошлой недели</span>}
        </span>
        {entry.leadName && <span className="pl-card-lead">{entry.leadName}</span>}
        <span className="pl-card-time">
          <span>План: <b>{formatHoursShort(entry.plannedMinutes)}</b></span>
          <span aria-hidden>·</span>
          <span>Факт: <b>{formatHoursShort(actual)}</b></span>
        </span>
      </button>
    </article>
  )
}
