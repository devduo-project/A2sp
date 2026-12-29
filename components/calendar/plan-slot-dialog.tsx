"use client"

import { CalendarDays, Clock, Link2, Tag } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { formatFullDay } from "@/lib/calendar"
import { categoryMeta } from "@/lib/planning/categories"
import type { PlanSlot } from "@/lib/planning/calendar-sync"
import { parseDay } from "@/lib/task-list"

export function PlanSlotDialog({ slot, onClose }: { slot: PlanSlot; onClose: () => void }) {
  const day = parseDay(slot.date)
  const hours = Math.floor(slot.plannedMin / 60)
  const minutes = slot.plannedMin % 60
  const duration = [hours ? `${hours} ч` : "", minutes ? `${minutes} мин` : ""].filter(Boolean).join(" ")

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent className="cal-dialog">
        <DialogHeader>
          <DialogTitle className="cal-details-title"><span className="cal-dot cal-dot-plan" aria-hidden="true" />{slot.title}</DialogTitle>
          <DialogDescription>
            Слот забронирован автоматически из раздела «Планирование»{slot.draft ? " (план недели ещё не утверждён)" : ""}. Изменить его можно в плане.
          </DialogDescription>
        </DialogHeader>
        <dl className="cal-details">
          <div><dt><CalendarDays aria-label="Дата" /></dt><dd>{day ? formatFullDay(day) : slot.date}</dd></div>
          <div><dt><Clock aria-label="Время" /></dt><dd>{slot.start} – {slot.end} ({duration})</dd></div>
          <div><dt><Tag aria-label="Категория" /></dt><dd>{categoryMeta[slot.category].label}</dd></div>
          {slot.leadName && <div><dt><Link2 aria-label="Связано с" /></dt><dd>{slot.leadName}</dd></div>}
        </dl>
      </DialogContent>
    </Dialog>
  )
}
