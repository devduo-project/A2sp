"use client"

import { useState } from "react"
import { dayDate, toKey } from "@/lib/planning/dates"
import { dayPlanned, matchesEntry } from "@/lib/planning/calc"
import type { PlanEntry, PlanFilters } from "@/lib/planning/types"
import { DayColumn } from "./day-column"

interface Props {
  weekKey: string
  todayDate: string
  entries: PlanEntry[]
  filters: PlanFilters
  query: string
  canEdit: boolean
  onMove: (id: string, day: number) => void
  onOpen: (id: string) => void
  onAdd: (day: number) => void
}

export function WeekBoard({ weekKey, todayDate, entries, filters, query, canEdit, onMove, onOpen, onAdd }: Props) {
  const [draggingId, setDraggingId] = useState<string | null>(null)

  return (
    <div className="grid grid-cols-5 items-start gap-3" aria-label="Недельная доска">
      {[0, 1, 2, 3, 4].map((day) => {
        const dayEntries = entries.filter((e) => e.day === day)
        const visible = dayEntries.filter((e) => matchesEntry(e, filters, query))
        return (
          <DayColumn
            key={day}
            weekKey={weekKey}
            day={day}
            isToday={toKey(dayDate(weekKey, day)) === todayDate}
            plannedMin={dayPlanned(entries, day)}
            entries={visible}
            hiddenCount={dayEntries.length - visible.length}
            canEdit={canEdit}
            draggingId={draggingId}
            onDragStartEntry={setDraggingId}
            onDragEndEntry={() => setDraggingId(null)}
            onDropEntry={(id, target) => {
              setDraggingId(null)
              onMove(id, target)
            }}
            onOpen={onOpen}
            onAdd={onAdd}
          />
        )
      })}
    </div>
  )
}
