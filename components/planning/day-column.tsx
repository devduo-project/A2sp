"use client"

import { useState } from "react"
import { Info, Plus } from "lucide-react"
import { DAY_NORM_MIN, fmtShort } from "@/lib/planning/calc"
import { dayHeader } from "@/lib/planning/dates"
import type { PlanEntry } from "@/lib/planning/types"
import { cn } from "@/lib/utils"
import { EntryCard } from "./entry-card"
import { LoadBar } from "./plan-ui"

interface Props {
  weekKey: string
  day: number
  isToday: boolean
  plannedMin: number
  entries: PlanEntry[]
  hiddenCount: number
  canEdit: boolean
  draggingId: string | null
  onDragStartEntry: (id: string) => void
  onDragEndEntry: () => void
  onDropEntry: (id: string, day: number) => void
  onOpen: (id: string) => void
  onAdd: (day: number) => void
}

export function DayColumn({ weekKey, day, isToday, plannedMin, entries, hiddenCount, canEdit, draggingId, onDragStartEntry, onDragEndEntry, onDropEntry, onOpen, onAdd }: Props) {
  const [over, setOver] = useState(false)
  const overNorm = plannedMin > DAY_NORM_MIN
  const droppable = canEdit && draggingId !== null

  return (
    <section
      aria-label={dayHeader(weekKey, day)}
      onDragOver={(e) => {
        if (!droppable) return
        e.preventDefault()
        e.dataTransfer.dropEffect = "move"
        if (!over) setOver(true)
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false)
      }}
      onDrop={(e) => {
        if (!droppable) return
        e.preventDefault()
        setOver(false)
        const id = e.dataTransfer.getData("text/plain") || draggingId
        if (id) onDropEntry(id, day)
      }}
      className={cn(
        "flex min-w-0 flex-col gap-2.5 rounded-2xl border bg-plan-card p-2.5 shadow-sm transition",
        isToday ? "border-plan-primary/40" : "border-plan-line",
        over && "border-plan-primary bg-plan-primary-soft/50 ring-2 ring-plan-primary/20",
      )}
    >
      <header className="flex flex-col gap-1.5 px-0.5">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className={cn("flex items-center gap-1.5 text-sm font-bold text-plan-ink", isToday && "text-plan-primary")}>
            {dayHeader(weekKey, day)}
            {isToday && <span className="rounded bg-plan-primary-soft px-1 py-px text-[11px] font-semibold text-plan-primary">сегодня</span>}
          </h3>
          <span className={cn("shrink-0 text-xs font-semibold tabular-nums", overNorm ? "text-plan-warn" : "text-plan-muted")}>
            {fmtShort(plannedMin)} из {fmtShort(DAY_NORM_MIN)}
          </span>
        </div>
        <LoadBar value={plannedMin} max={DAY_NORM_MIN} />
        {overNorm && (
          <p className="flex items-center gap-1 text-xs text-plan-muted">
            <Info className="size-3 shrink-0 text-plan-warn" aria-hidden="true" />
            Выше нормы на {fmtShort(plannedMin - DAY_NORM_MIN)}
          </p>
        )}
      </header>

      <div className="flex flex-1 flex-col gap-2">
        {entries.map((entry) => (
          <EntryCard
            key={entry.id}
            entry={entry}
            draggable={canEdit}
            dragging={draggingId === entry.id}
            onOpen={() => onOpen(entry.id)}
            onDragStart={() => onDragStartEntry(entry.id)}
            onDragEnd={onDragEndEntry}
          />
        ))}
        {entries.length === 0 && hiddenCount === 0 && <p className="rounded-xl border border-dashed border-plan-line px-2 py-4 text-center text-xs text-plan-muted">Записей нет</p>}
        {hiddenCount > 0 && <p className="rounded-xl bg-plan-soft px-2 py-2 text-center text-xs text-plan-muted">Скрыто фильтрами: {hiddenCount}</p>}
      </div>

      {canEdit && (
        <button
          type="button"
          onClick={() => onAdd(day)}
          className="flex h-9 items-center justify-center gap-1.5 rounded-xl border border-dashed border-plan-line text-sm font-medium text-plan-primary transition hover:border-plan-primary/50 hover:bg-plan-primary-soft/60 focus-visible:ring-2 focus-visible:ring-plan-primary/50 focus-visible:outline-none"
        >
          <Plus className="size-4" aria-hidden="true" />
          Добавить
        </button>
      )}
    </section>
  )
}
