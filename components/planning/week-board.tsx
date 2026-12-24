"use client"

import { useState, type DragEvent } from "react"
import { Plus } from "lucide-react"
import { cn } from "@/lib/utils"
import { dayPlannedMinutes } from "@/lib/planning/model"
import { dayDateLabel, DAY_SHORT, formatHoursShort, WORK_MINUTES_PER_DAY } from "@/lib/planning/week"
import type { PlanEntry } from "@/lib/planning/types"
import { EntryCard } from "./entry-card"

const WORK_DAYS = [0, 1, 2, 3, 4]

export function WeekBoard({
  weekKey,
  allEntries,
  visibleEntries,
  editable,
  filtersActive,
  onOpen,
  onMove,
  onAdd,
}: {
  weekKey: string
  allEntries: PlanEntry[]
  visibleEntries: PlanEntry[]
  editable: boolean
  filtersActive: boolean
  onOpen: (id: string) => void
  onMove: (id: string, day: number) => void
  onAdd: (day: number) => void
}) {
  const [dragId, setDragId] = useState<string | null>(null)
  const [overDay, setOverDay] = useState<number | null>(null)

  const handleDrop = (event: DragEvent<HTMLElement>, day: number) => {
    event.preventDefault()
    const id = event.dataTransfer.getData("text/plain") || dragId
    setOverDay(null)
    setDragId(null)
    if (id) onMove(id, day)
  }

  return (
    <section className="pl-board" aria-label="Недельная доска">
      {WORK_DAYS.map((day) => {
        const planned = dayPlannedMinutes(allEntries, day)
        const percent = Math.min(100, Math.round((planned / WORK_MINUTES_PER_DAY) * 100))
        const over = planned > WORK_MINUTES_PER_DAY
        const cards = visibleEntries.filter((entry) => !entry.unplanned && entry.day === day)
        return (
          <section
            key={day}
            className={cn("pl-column", overDay === day && "is-over")}
            aria-label={`${DAY_SHORT[day]}, ${dayDateLabel(weekKey, day)}`}
            onDragOver={(event) => {
              if (!editable || !dragId) return
              event.preventDefault()
              setOverDay(day)
            }}
            onDragLeave={() => setOverDay((current) => (current === day ? null : current))}
            onDrop={(event) => editable && handleDrop(event, day)}
          >
            <header className="pl-column-head">
              <div className="pl-column-title">
                <strong>{DAY_SHORT[day]}, {dayDateLabel(weekKey, day)}</strong>
                <span className={cn("pl-column-load", over && "is-over")}>{formatHoursShort(planned)} из 8 ч</span>
              </div>
              <div className="pl-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-label="Плановая загрузка дня">
                <span className={cn(over && "is-over")} style={{ width: `${percent}%` }} />
              </div>
              {over && <p className="pl-column-warning">Нагрузка выше рабочей нормы</p>}
            </header>
            <div className="pl-column-cards">
              {cards.map((entry) => (
                <EntryCard
                  key={entry.id}
                  entry={entry}
                  draggable={editable}
                  dragging={dragId === entry.id}
                  onOpen={onOpen}
                  onDragStart={(event, id) => {
                    event.dataTransfer.setData("text/plain", id)
                    event.dataTransfer.effectAllowed = "move"
                    setDragId(id)
                  }}
                />
              ))}
              {cards.length === 0 && <p className="pl-column-empty">{filtersActive ? "Нет записей по фильтру" : "Пока пусто"}</p>}
            </div>
            {editable && (
              <button type="button" className="pl-add-task" onClick={() => onAdd(day)}>
                <Plus aria-hidden />Добавить задачу
              </button>
            )}
          </section>
        )
      })}
    </section>
  )
}
