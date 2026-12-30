"use client"

import { useEffect, useRef, useState } from "react"
import { Archive, ArchiveRestore, Check, CheckCircle2, ChevronRight, Copy, Link2, ListChecks, MoreVertical, Pencil, X } from "lucide-react"
import type { DealRecord } from "@/app/actions/deals"
import type { Lead } from "@/components/lead-card"
import { BasisInlineChoice } from "@/components/tasks/deal-basis-picker"
import { Badge } from "@/components/ui/badge"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { taskStatuses, taskStatusLabel } from "@/lib/lead-details"
import { isCompleted, type TaskRow } from "@/lib/task-list"

export type TaskRowActions = {
  onOpen: (row: TaskRow) => void
  onComplete: (row: TaskRow) => void
  onSetStatus?: (row: TaskRow, status: string) => void
  onRename: (row: TaskRow) => void
  onArchive: (row: TaskRow) => void
  onRestore?: (row: TaskRow) => void
  onDuplicate: (row: TaskRow) => void
  onCopyLink: (row: TaskRow) => void
}

function formatCreatedAt(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function TaskActionsMenu({ row, actions }: { row: TaskRow; actions: TaskRowActions }) {
  const renaming = useRef(false)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" className="tasks-menu-trigger" aria-label={`Действия с задачей «${row.title || "Без названия"}»`}>
          <MoreVertical aria-hidden="true" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="tasks-menu"
        onCloseAutoFocus={(event) => {
          // Keep focus in the inline title input instead of returning it to the menu button.
          if (renaming.current) event.preventDefault()
          renaming.current = false
        }}
      >
        <DropdownMenuItem disabled={isCompleted(row.status)} onSelect={() => actions.onComplete(row)}>
          <CheckCircle2 aria-hidden="true" />Отметить выполненной
        </DropdownMenuItem>
        {actions.onSetStatus && (
          <DropdownMenuSub>
            <DropdownMenuSubTrigger className="tasks-menu-sub"><ListChecks aria-hidden="true" />Изменить статус</DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="tasks-menu">
              {taskStatuses.map((status) => (
                <DropdownMenuItem key={status} disabled={row.status === status} onSelect={() => actions.onSetStatus?.(row, status)}>
                  {row.status === status ? <Check aria-hidden="true" /> : <span className="tasks-menu-spacer" aria-hidden="true" />}
                  {taskStatusLabel(status)}
                </DropdownMenuItem>
              ))}
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        )}
        <DropdownMenuItem onSelect={() => { renaming.current = true; actions.onRename(row) }}>
          <Pencil aria-hidden="true" />Переименовать
        </DropdownMenuItem>
        {actions.onRestore ? (
          <DropdownMenuItem onSelect={() => actions.onRestore?.(row)}>
            <ArchiveRestore aria-hidden="true" />Вернуть из архива
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem onSelect={() => actions.onArchive(row)}>
            <Archive aria-hidden="true" />Поместить в архив
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onSelect={() => actions.onDuplicate(row)}>
          <Copy aria-hidden="true" />Дублировать
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => actions.onCopyLink(row)}>
          <Link2 aria-hidden="true" />Копировать ссылку
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function TitleEditor({ initial, onSave, onCancel }: { initial: string; onSave: (title: string) => void; onCancel: () => void }) {
  const [draft, setDraft] = useState(initial)
  const inputRef = useRef<HTMLInputElement>(null)
  const trimmed = draft.trim()
  const save = () => {
    if (trimmed) onSave(trimmed)
  }
  useEffect(() => {
    // Wait for the dropdown menu to finish closing so it cannot take focus back.
    const timer = window.setTimeout(() => inputRef.current?.focus(), 50)
    return () => window.clearTimeout(timer)
  }, [])
  return (
    <div className="tasks-title-editor">
      <Input
        ref={inputRef}
        value={draft}
        aria-label="Название задачи"
        onFocus={(event) => event.currentTarget.select()}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing || event.keyCode === 229) return
          if (event.key === "Enter") {
            event.preventDefault()
            save()
          } else if (event.key === "Escape") {
            event.preventDefault()
            onCancel()
          }
        }}
      />
      <button type="button" className="tasks-icon-button is-save" aria-label="Сохранить название" disabled={!trimmed} onClick={save}><Check aria-hidden="true" /></button>
      <button type="button" className="tasks-icon-button" aria-label="Отменить редактирование" onClick={onCancel}><X aria-hidden="true" /></button>
    </div>
  )
}

export function TaskTitleCell({
  row,
  editing,
  subtasks,
  actions,
  onSaveTitle,
  onCancelEdit,
  expanded,
  onToggleSeries,
  onBasisConverted,
}: {
  onBasisConverted?: (deal: DealRecord, lead: Lead) => void
  row: TaskRow
  editing: boolean
  subtasks: { done: number; total: number }
  actions: TaskRowActions
  onSaveTitle: (row: TaskRow, title: string) => void
  onCancelEdit: () => void
  expanded?: boolean
  onToggleSeries?: () => void
}) {
  const title = row.title || "Без названия"
  const createdLabel = formatCreatedAt(row.createdAt)
  const openTimer = useRef<number>(undefined)
  useEffect(() => () => window.clearTimeout(openTimer.current), [])
  return (
    <div className="tasks-title-cell">
      <TaskActionsMenu row={row} actions={actions} />
      {row.series && onToggleSeries && (
        <button type="button" className="tasks-series-toggle" aria-expanded={expanded} aria-label={expanded ? "Скрыть выполнения серии" : `Показать выполнения серии (${row.series.count})`} onClick={onToggleSeries}>
          <ChevronRight aria-hidden="true" />
        </button>
      )}
      <div className="tasks-title-body">
        {editing ? (
          <TitleEditor initial={row.title} onSave={(value) => onSaveTitle(row, value)} onCancel={onCancelEdit} />
        ) : (
          <div className="tasks-title-line">
            <button
              type="button"
              className="tasks-title"
              title={`${title} — двойной щелчок для переименования`}
              onClick={(event) => {
                if (event.detail > 1) return
                openTimer.current = window.setTimeout(() => actions.onOpen(row), 250)
              }}
              onDoubleClick={() => {
                window.clearTimeout(openTimer.current)
                actions.onRename(row)
              }}
            >
              {title}
            </button>
            {row.series && <span className="tasks-series-badge">Повторяется</span>}
          </div>
        )}
        {row.series && (
          <span className="tasks-series-schedule">{row.series.scheduleLabel}</span>
        )}
        {createdLabel && (
          <time className="tasks-created-at" dateTime={row.createdAt} title="Дата постановки задачи" suppressHydrationWarning>
            {createdLabel}
          </time>
        )}
        {row.basisTask && onBasisConverted && (
          <BasisInlineChoice key={row.key} taskId={row.id} basis={row.basisTask.basis} dealId={row.basisTask.dealId} onConverted={onBasisConverted} />
        )}
        {subtasks.total > 0 && (
          <span className="tasks-subtask-count" title="Выполнено подзадач">
            <ListChecks aria-hidden="true" />Подзадачи {subtasks.done}/{subtasks.total}
          </span>
        )}
      </div>
    </div>
  )
}
