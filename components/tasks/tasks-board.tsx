"use client"

import { useState, type DragEvent } from "react"
import { Check, ChevronDown, Pause, Play, Repeat, Send, type LucideIcon } from "lucide-react"
import type { DealRecord } from "@/app/actions/deals"
import type { Lead } from "@/components/lead-card"
import { BasisInlineChoice } from "@/components/tasks/deal-basis-picker"
import { TaskActionsMenu, TitleEditor, type TaskRowActions } from "@/components/tasks/task-title-cell"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { taskContexts, taskStatusLabel } from "@/lib/lead-details"
import { describeRecurrence, formatDay, formatDueTime, isCompleted, isOverdue, nextTaskStatus, type TaskRow } from "@/lib/task-list"
import { subtaskProgress, type Subtask } from "@/lib/task-subtasks"
import { cn } from "@/lib/utils"

export const boardStatuses = ["Новая", "В работе", "Ждёт проверки", "Выполнена", "Отложена"] as const

const statusActions: Record<string, { label: string; Icon: LucideIcon }> = {
  "Новая": { label: "Взять в работу", Icon: Play },
  "В работе": { label: "Отправить на проверку", Icon: Send },
  "Ждёт проверки": { label: "Отметить выполненной", Icon: Check },
}

const contextLabel = (context: string) => taskContexts.find((item) => item.id === context)?.label ?? "Лиды"

const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toLocaleUpperCase("ru-RU") ?? "")
    .join("")

type BoardHandlers = {
  actions: TaskRowActions
  editingKey: string | null
  getSubtasks: (key: string) => Subtask[]
  onSaveTitle: (row: TaskRow, title: string) => void
  onCancelEdit: () => void
  onToggleSubtask: (key: string, subtaskId: string) => void
  onOpenEntity: (row: TaskRow) => void
  onBasisConverted?: (deal: DealRecord, lead: Lead) => void
  onAdvance: (row: TaskRow) => void
  onDragStart: (key: string) => void
  onDragEnd: () => void
}

function CardDeadline({ row }: { row: TaskRow }) {
  if (row.recurrence) {
    return (
      <span className="board-deadline">
        <Repeat aria-hidden="true" />
        {describeRecurrence(row.recurrence)}
      </span>
    )
  }
  const day = formatDay(row.dueDate)
  if (!day) return <span className="board-deadline is-muted">Без срока</span>
  const time = formatDueTime(row.dueDate)
  const overdue = isOverdue(row)
  return (
    <span className={cn("board-deadline", overdue && "is-overdue")}>
      {day}
      {time && ` · ${time}`}
      {overdue && " · Просрочено"}
    </span>
  )
}

function CardPeople({ row }: { row: TaskRow }) {
  const people = [row.executor, ...row.coExecutors].filter((name, index, list) => name && list.indexOf(name) === index)
  if (people.length === 0) return null
  const shown = people.slice(0, 3)
  return (
    <span className="board-people" title={`Исполнители: ${people.join(", ")}`}>
      {shown.map((name) => <span key={name} className="board-avatar" aria-hidden="true">{initials(name)}</span>)}
      {people.length > shown.length && <span className="board-avatar is-more" aria-hidden="true">+{people.length - shown.length}</span>}
      <span className="sr-only">Исполнители: {people.join(", ")}</span>
    </span>
  )
}

function SubtaskSection({ taskKey, subtasks, onToggle }: { taskKey: string; subtasks: Subtask[]; onToggle: (subtaskId: string) => void }) {
  const [open, setOpen] = useState(false)
  const { done, total, percent } = subtaskProgress(subtasks)
  const panelId = `board-subtasks-${taskKey}`
  return (
    <div className="board-sub">
      <div className="board-sub-bar">
        <div
          className="board-progress"
          role="progressbar"
          aria-label="Выполнено подзадач"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={done}
        >
          <span data-complete={done === total} style={{ width: `${percent}%` }} />
        </div>
        <span className="board-sub-count">{done}/{total}</span>
        <button
          type="button"
          className="board-sub-toggle"
          aria-expanded={open}
          aria-controls={panelId}
          aria-label={open ? "Скрыть подзадачи" : "Показать подзадачи"}
          onClick={() => setOpen((value) => !value)}
        >
          <ChevronDown aria-hidden="true" />
        </button>
      </div>
      <div id={panelId} className="tasks-more-panel" data-open={open}>
        <div>
          <ul className="board-sub-list">
            {subtasks.map((subtask) => (
              <li key={subtask.id}>
                <label className={cn("board-sub-item", subtask.done && "is-done")}>
                  <input type="checkbox" checked={subtask.done} onChange={() => onToggle(subtask.id)} />
                  <span>{subtask.title}</span>
                </label>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}

function StatusAction({ row, title, onAdvance }: { row: TaskRow; title: string; onAdvance: (row: TaskRow) => void }) {
  const action = statusActions[row.status]
  if (!action || !nextTaskStatus(row.status)) {
    const completed = isCompleted(row.status)
    const Icon = completed ? Check : Pause
    return (
      <span
        className={cn("board-check is-static", completed && "is-checked")}
        role="img"
        aria-label={completed ? "Задача завершена" : "Задача отложена"}
      >
        <Icon aria-hidden="true" />
      </span>
    )
  }
  const { label, Icon } = action
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          className="board-check"
          data-step={row.status}
          aria-label={`${label}: ${title}`}
          onClick={() => onAdvance(row)}
        >
          <Icon aria-hidden="true" />
        </button>
      </TooltipTrigger>
      <TooltipContent side="top" sideOffset={6} className="board-tooltip">{label}</TooltipContent>
    </Tooltip>
  )
}

function BoardCard({ row, handlers, dragging, arriving }: { row: TaskRow; handlers: BoardHandlers; dragging: boolean; arriving: boolean }) {
  const { actions, editingKey } = handlers
  const editing = editingKey === row.key
  const done = isCompleted(row.status)
  const subtasks = handlers.getSubtasks(row.key)
  const title = row.title || "Без названия"

  return (
    <article
      className={cn("board-card", done && "is-done", dragging && "is-dragging", arriving && "is-arriving")}
      data-status={row.status}
      draggable={!editing}
      onDragStart={(event: DragEvent) => {
        event.dataTransfer.effectAllowed = "move"
        event.dataTransfer.setData("text/plain", row.key)
        handlers.onDragStart(row.key)
      }}
      onDragEnd={handlers.onDragEnd}
      onClick={(event) => {
        if ((event.target as HTMLElement).closest("button, a, input, label, [role='menuitem']")) return
        actions.onOpen(row)
      }}
    >
      <div className="board-card-head">
        <StatusAction row={row} title={title} onAdvance={handlers.onAdvance} />
        <div className="board-card-title">
          {editing ? (
            <TitleEditor initial={row.title} onSave={(value) => handlers.onSaveTitle(row, value)} onCancel={handlers.onCancelEdit} />
          ) : (
            <button type="button" className="board-title" onClick={() => actions.onOpen(row)}>{title}</button>
          )}
        </div>
        <TaskActionsMenu row={row} actions={actions} />
      </div>

      <div className="board-card-meta">
        <CardDeadline row={row} />
        <CardPeople row={row} />
      </div>

      <div className="board-context">
        <span>{contextLabel(row.context)}</span>
        {row.entity && (
          <button type="button" className="tasks-row-entity" onClick={() => handlers.onOpenEntity(row)}>
            <span>{row.entity.name}</span>
          </button>
        )}
      </div>

      {row.basisTask && handlers.onBasisConverted && (
        <BasisInlineChoice key={row.key} taskId={row.id} basis={row.basisTask.basis} dealId={row.basisTask.dealId} onConverted={handlers.onBasisConverted} />
      )}

      {subtasks.length > 0 && (
        <SubtaskSection taskKey={row.key} subtasks={subtasks} onToggle={(subtaskId) => handlers.onToggleSubtask(row.key, subtaskId)} />
      )}
    </article>
  )
}

export function TasksBoard({
  rows,
  onMove,
  ...handlers
}: Omit<BoardHandlers, "onDragStart" | "onDragEnd" | "onAdvance"> & {
  rows: TaskRow[]
  onMove: (row: TaskRow, status: string) => void
}) {
  const [draggingKey, setDraggingKey] = useState<string | null>(null)
  const [overStatus, setOverStatus] = useState<string | null>(null)
  const [arrivingKey, setArrivingKey] = useState<string | null>(null)

  const moveTo = (row: TaskRow, status: string) => {
    onMove(row, status)
    setArrivingKey(row.key)
    window.setTimeout(() => setArrivingKey((current) => (current === row.key ? null : current)), 700)
  }

  const advance = (row: TaskRow) => {
    const next = nextTaskStatus(row.status)
    if (next) moveTo(row, next)
  }

  const resetDrag = () => {
    setDraggingKey(null)
    setOverStatus(null)
  }

  return (
    <div className="tasks-board" aria-label="План задач">
      {boardStatuses.map((status) => {
        const column = rows.filter((row) => row.status === status)
        return (
          <section
            key={status}
            className={cn("board-column", overStatus === status && "is-over")}
            data-status={status}
            aria-label={`${taskStatusLabel(status)}: ${column.length}`}
            onDragOver={(event) => {
              if (!draggingKey) return
              event.preventDefault()
              event.dataTransfer.dropEffect = "move"
              if (overStatus !== status) setOverStatus(status)
            }}
            onDragLeave={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOverStatus(null)
            }}
            onDrop={(event) => {
              event.preventDefault()
              const moved = rows.find((row) => row.key === draggingKey)
              resetDrag()
              if (moved && moved.status !== status) moveTo(moved, status)
            }}
          >
            <header className="board-column-head">
              <h2>{taskStatusLabel(status)}</h2>
              <span className="board-column-count">{column.length}</span>
            </header>
            <div className="board-column-body">
              {column.map((row) => (
                <BoardCard
                  key={row.key}
                  row={row}
                  dragging={draggingKey === row.key}
                  arriving={arrivingKey === row.key}
                  handlers={{ ...handlers, onAdvance: advance, onDragStart: setDraggingKey, onDragEnd: resetDrag }}
                />
              ))}
              {column.length === 0 && <p className="board-empty">Нет задач</p>}
            </div>
          </section>
        )
      })}
    </div>
  )
}
