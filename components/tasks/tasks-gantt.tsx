"use client"

import { useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react"
import { CalendarPlus, CalendarX2, ChevronLeft, ChevronRight, Repeat } from "lucide-react"
import { Button } from "@/components/ui/button"
import { taskStatusLabel } from "@/lib/lead-details"
import { isCompleted, isOverdue, occursOn, type TaskRow } from "@/lib/task-list"
import { addDays, dayIndex, dayKey, rowSpan, startOfToday, weekdayIndex, withDueDay, type TaskSchedule } from "@/lib/task-schedule"
import { cn } from "@/lib/utils"
import "@/components/tasks/tasks-gantt.css"

const scales = [
  { id: "day", label: "Дни", width: 40 },
  { id: "week", label: "Недели", width: 20 },
  { id: "month", label: "Месяцы", width: 9 },
] as const
type ScaleId = (typeof scales)[number]["id"]

const shortDay = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "short" })
const monthName = new Intl.DateTimeFormat("ru-RU", { month: "long", year: "numeric" })
const weekdayName = new Intl.DateTimeFormat("ru-RU", { weekday: "short" })
const capitalize = (value: string) => value.charAt(0).toLocaleUpperCase("ru-RU") + value.slice(1)
const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max)

type DragMode = "move" | "start" | "end" | "create"
type Drag = {
  key: string
  mode: DragMode
  originX: number
  trackLeft: number
  startIdx: number
  endIdx: number
  start: number
  end: number
  moved: boolean
}

type Props = {
  rows: TaskRow[]
  onOpen: (row: TaskRow) => void
  onSchedule: (row: TaskRow, next: TaskSchedule) => void
  onClear: (row: TaskRow) => void
}

export function TasksGantt({ rows, onOpen, onSchedule, onClear }: Props) {
  const [scaleId, setScaleId] = useState<ScaleId>("day")
  const [drag, setDrag] = useState<Drag | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const boundsRef = useRef<{ first: number; last: number } | null>(null)
  const previousFirst = useRef<number | null>(null)
  const dw = scales.find((item) => item.id === scaleId)?.width ?? 40
  const today = useMemo(startOfToday, [])

  const spans = useMemo(() => new Map(rows.map((row) => [row.key, rowSpan(row)])), [rows])

  // The visible range only ever grows, so moving a bar never shifts the whole chart under the cursor.
  let firstDay = dayIndex(addDays(today, -14))
  let lastDay = dayIndex(addDays(today, 75))
  for (const span of spans.values()) {
    if (!span) continue
    firstDay = Math.min(firstDay, dayIndex(span.start))
    lastDay = Math.max(lastDay, dayIndex(span.end))
  }
  const mondayOffset = (index: number) => weekdayIndex(new Date(index * 86_400_000 + 12 * 3_600_000))
  const target = { first: firstDay - 7 - mondayOffset(firstDay), last: lastDay + 28 }
  const bounds = boundsRef.current
    ? { first: Math.min(boundsRef.current.first, target.first), last: Math.max(boundsRef.current.last, target.last) }
    : target
  boundsRef.current = bounds
  const totalDays = Math.ceil(Math.min(bounds.last - bounds.first + 1, 1400) / 7) * 7
  const origin = new Date(bounds.first * 86_400_000 + 12 * 3_600_000)
  const first = new Date(origin.getFullYear(), origin.getMonth(), origin.getDate())
  const firstIdx = dayIndex(first)
  const todayIdx = dayIndex(today) - firstIdx
  const trackWidth = totalDays * dw

  const days = useMemo(() => Array.from({ length: totalDays }, (_, index) => addDays(first, index)), [first.getTime(), totalDays])
  const months = useMemo(() => {
    const result: { label: string; width: number }[] = []
    for (const day of days) {
      const label = capitalize(monthName.format(day))
      const last = result.at(-1)
      if (last && last.label === label) last.width += dw
      else result.push({ label, width: dw })
    }
    return result
  }, [days, dw])
  const weekends = useMemo(() => days.flatMap((day, index) => (weekdayIndex(day) === 5 ? [index] : [])), [days])

  useLayoutEffect(() => {
    const el = scrollRef.current
    if (el && previousFirst.current !== null && previousFirst.current > firstIdx) el.scrollLeft += (previousFirst.current - firstIdx) * dw
    previousFirst.current = firstIdx
  }, [firstIdx, dw])

  const scrollToToday = (behavior: ScrollBehavior) => scrollRef.current?.scrollTo({ left: Math.max(0, todayIdx * dw - 140), behavior })
  // The scroller only exists once rows are loaded, so hasRows is a dependency; re-centre on today after load and on every zoom change.
  const hasRows = rows.length > 0
  useLayoutEffect(() => {
    scrollToToday("auto")
  }, [dw, hasRows])

  const dateAt = (index: number) => addDays(first, index)
  const commit = (row: TaskRow, start: number, end: number) =>
    onSchedule(row, { start: dayKey(dateAt(start)), due: withDueDay(row.dueDate, dayKey(dateAt(end))) })

  const resolve = (state: Drag, clientX: number): Drag => {
    const delta = Math.round((clientX - state.originX) / dw)
    const moved = state.moved || Math.abs(clientX - state.originX) > 3
    switch (state.mode) {
      case "create": {
        const current = clamp(Math.floor((clientX - state.trackLeft) / dw), 0, totalDays - 1)
        return { ...state, moved, start: Math.min(state.startIdx, current), end: Math.max(state.startIdx, current) }
      }
      case "move": {
        const shift = clamp(delta, -state.startIdx, totalDays - 1 - state.endIdx)
        return { ...state, moved, start: state.startIdx + shift, end: state.endIdx + shift }
      }
      case "start":
        return { ...state, moved, start: clamp(state.startIdx + delta, 0, state.endIdx) }
      case "end":
        return { ...state, moved, end: clamp(state.endIdx + delta, state.startIdx, totalDays - 1) }
    }
  }

  const dragHandlers = (row: TaskRow, mode: DragMode, startIdx: number, endIdx: number) => ({
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      if (event.button !== 0) return
      event.stopPropagation()
      event.currentTarget.setPointerCapture(event.pointerId)
      const trackLeft = event.currentTarget.getBoundingClientRect().left
      const anchor = mode === "create" ? clamp(Math.floor((event.clientX - trackLeft) / dw), 0, totalDays - 1) : startIdx
      setDrag({
        key: row.key,
        mode,
        originX: event.clientX,
        trackLeft,
        startIdx: anchor,
        endIdx: mode === "create" ? anchor : endIdx,
        start: anchor,
        end: mode === "create" ? anchor : endIdx,
        moved: false,
      })
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      event.stopPropagation()
      setDrag((current) => (current && current.key === row.key ? resolve(current, event.clientX) : current))
    },
    onPointerUp: (event: PointerEvent<HTMLElement>) => {
      event.stopPropagation()
      if (!drag || drag.key !== row.key) return
      const final = resolve(drag, event.clientX)
      setDrag(null)
      if (final.mode === "create") commit(row, final.start, final.end)
      else if (!final.moved) {
        if (final.mode === "move") onOpen(row)
      } else if (final.start !== final.startIdx || final.end !== final.endIdx) commit(row, final.start, final.end)
    },
    onPointerCancel: () => setDrag(null),
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
      if (event.key === "Escape") setDrag(null)
    },
  })

  const onBarKey = (row: TaskRow, start: number, end: number) => (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === "Enter") return onOpen(row)
    if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault()
      return onClear(row)
    }
    const step = event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0
    if (!step) return
    event.preventDefault()
    if (event.shiftKey) commit(row, start, clamp(end + step, start, totalDays - 1))
    else if (event.altKey) commit(row, clamp(start + step, 0, end), end)
    else if (start + step >= 0 && end + step <= totalDays - 1) commit(row, start + step, end + step)
  }

  const occurrences = (row: TaskRow) => {
    if (!row.recurrence) return []
    const recurrence = row.recurrence
    return days.flatMap((day, index) => (occursOn(recurrence, day) ? [index] : []))
  }

  const pan = (direction: -1 | 1) => scrollRef.current?.scrollBy({ left: direction * Math.max(240, (scrollRef.current?.clientWidth ?? 600) * 0.6), behavior: "smooth" })
  const lineStep = scaleId === "day" ? dw : dw * 7

  return (
    <div className="tasks-gantt" aria-label="Диаграмма Ганта">
      <div className="gantt-toolbar">
        <div className="tasks-view-switch" role="group" aria-label="Масштаб диаграммы">
          {scales.map((item) => (
            <button key={item.id} type="button" aria-pressed={scaleId === item.id} onClick={() => setScaleId(item.id)}>{item.label}</button>
          ))}
        </div>
        <Button type="button" variant="outline" size="sm" onClick={() => scrollToToday("smooth")}>Сегодня</Button>
        <div className="gantt-nav">
          <Button type="button" variant="outline" size="icon-sm" aria-label="Назад по времени" onClick={() => pan(-1)}><ChevronLeft /></Button>
          <Button type="button" variant="outline" size="icon-sm" aria-label="Вперёд по времени" onClick={() => pan(1)}><ChevronRight /></Button>
        </div>
        <p className="gantt-hint">Тяните полосу, чтобы сдвинуть срок, а её края — чтобы изменить начало или окончание. На пустой строке потяните, чтобы задать срок.</p>
      </div>

      {rows.length === 0 ? (
        <div className="tasks-empty">
          <p>Нет задач по выбранным условиям</p>
          <span>Измените фильтры или сбросьте их.</span>
        </div>
      ) : (
        <div className="gantt-scroll" ref={scrollRef} tabIndex={-1}>
          <div className="gantt-canvas" style={{ ["--gantt-width" as string]: `${trackWidth}px` }}>
            <div className="gantt-head">
              <div className="gantt-corner">Задача</div>
              <div className="gantt-timeline-head" style={{ width: trackWidth }}>
                <div className="gantt-months">
                  {months.map((month, index) => (
                    <div key={`${month.label}-${index}`} className="gantt-month" style={{ width: month.width }}><span>{month.label}</span></div>
                  ))}
                </div>
                <div className="gantt-days">
                  {scaleId === "day"
                    ? days.map((day, index) => (
                        <div key={index} className={cn("gantt-day", weekdayIndex(day) >= 5 && "is-weekend", index === todayIdx && "is-today")} style={{ width: dw }}>
                          <span>{day.getDate()}</span>
                          <small>{weekdayName.format(day)}</small>
                        </div>
                      ))
                    : days.flatMap((day, index) =>
                        weekdayIndex(day) === 0 ? [
                          <div key={index} className={cn("gantt-day is-week", todayIdx >= index && todayIdx < index + 7 && "is-today")} style={{ width: dw * 7 }}>
                            <span>{day.getDate()}</span>
                          </div>,
                        ] : [],
                      )}
                </div>
              </div>
            </div>

            <div className="gantt-body">
              <div className="gantt-bg" style={{ width: trackWidth, ["--gantt-step" as string]: `${lineStep}px` }} aria-hidden="true">
                {weekends.map((index) => <span key={index} className="gantt-weekend" style={{ left: index * dw, width: Math.min(2 * dw, trackWidth - index * dw) }} />)}
                {todayIdx >= 0 && todayIdx < totalDays && <span className="gantt-today" style={{ left: todayIdx * dw + dw / 2 - 1 }} />}
              </div>

              {rows.map((row) => {
                const span = spans.get(row.key) ?? null
                const active = drag && drag.key === row.key ? drag : null
                const baseStart = span ? dayIndex(span.start) - firstIdx : null
                const baseEnd = span ? dayIndex(span.end) - firstIdx : null
                const hasBar = active ? true : span !== null
                const start = active ? active.start : baseStart ?? 0
                const end = active ? active.end : baseEnd ?? 0
                const done = isCompleted(row.status)
                const overdue = isOverdue(row)
                const label = `${shortDay.format(dateAt(start))} — ${shortDay.format(dateAt(end))} · ${end - start + 1} дн.`
                const canCreate = !row.recurrence && span === null
                const trackProps = canCreate ? dragHandlers(row, "create", 0, 0) : {}
                return (
                  <div key={row.key} className={cn("gantt-row", done && "is-done")}>
                    <div className="gantt-label">
                      <span className="gantt-dot" data-status={row.status} aria-hidden="true" />
                      <div className="gantt-label-text">
                        <button type="button" className="gantt-title" onClick={() => onOpen(row)} title={row.title}>{row.title || "Без названия"}</button>
                        <span className="gantt-sub">{row.executor || "Не назначен"} · {taskStatusLabel(row.status)}</span>
                      </div>
                      {row.recurrence && <Repeat className="gantt-repeat" aria-label="Повторяющаяся задача" />}
                      {span && (
                        <button type="button" className="gantt-icon-btn" aria-label={`Убрать срок: ${row.title}`} title="Убрать срок" onClick={() => onClear(row)}><CalendarX2 aria-hidden="true" /></button>
                      )}
                      {canCreate && (
                        <button
                          type="button"
                          className="gantt-icon-btn"
                          aria-label={`Назначить срок на сегодня: ${row.title}`}
                          title="Назначить срок на сегодня"
                          onClick={() => onSchedule(row, { start: dayKey(today), due: withDueDay(row.dueDate, dayKey(today)) })}
                        ><CalendarPlus aria-hidden="true" /></button>
                      )}
                    </div>

                    <div className={cn("gantt-track", canCreate && "is-empty")} style={{ width: trackWidth }} {...trackProps}>
                      {canCreate && !active && <span className="gantt-track-hint">Потяните, чтобы задать срок</span>}
                      {row.recurrence && occurrences(row).map((index) => (
                        <span key={index} className="gantt-occ" style={{ left: index * dw + dw / 2 }} title={`${shortDay.format(dateAt(index))}: ${row.title}`} />
                      ))}
                      {hasBar && (
                        <div
                          role="button"
                          tabIndex={0}
                          className={cn("gantt-bar", active && "is-dragging", done && "is-done", overdue && "is-overdue")}
                          data-status={row.status}
                          style={{ left: start * dw, width: (end - start + 1) * dw }}
                          aria-label={`${row.title}. Срок: ${label}. Стрелки сдвигают срок, Shift и стрелки меняют окончание, Alt и стрелки меняют начало, Enter открывает задачу, Delete убирает срок.`}
                          {...(active?.mode === "create" || baseStart === null || baseEnd === null ? {} : dragHandlers(row, "move", baseStart, baseEnd))}
                          onKeyDown={baseStart !== null && baseEnd !== null ? onBarKey(row, baseStart, baseEnd) : undefined}
                        >
                          {baseStart !== null && baseEnd !== null && (
                            <>
                              <span className="gantt-handle is-start" aria-hidden="true" {...dragHandlers(row, "start", baseStart, baseEnd)} />
                              <span className="gantt-handle is-end" aria-hidden="true" {...dragHandlers(row, "end", baseStart, baseEnd)} />
                            </>
                          )}
                          <span className="gantt-bar-text">{label}</span>
                          {active && <span className="gantt-tip" aria-hidden="true">{label}</span>}
                        </div>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
