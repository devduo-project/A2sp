"use client"

import { useMemo, useState, type ReactNode } from "react"
import { Check, Plus, Search, X } from "lucide-react"
import type { LeadTaskRow } from "@/app/actions/lead-details"
import { Button } from "@/components/ui/button"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { DRAFT_STATUS, formatDateTime, type TaskMeta } from "@/lib/lead-details"

export type RelatedCreateRenderProps = {
  onClose: () => void
  onCreated: (id?: number) => void
}

export function RelatedTasksDialog({
  open,
  onOpenChange,
  tasks,
  taskMeta,
  loading,
  selectedIds,
  onToggle,
  renderCreateDialog,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  tasks: LeadTaskRow[]
  taskMeta: Record<string, TaskMeta>
  loading: boolean
  selectedIds: number[]
  onToggle: (id: number) => void
  renderCreateDialog: (props: RelatedCreateRenderProps) => ReactNode
}) {
  const [query, setQuery] = useState("")
  const [creating, setCreating] = useState(false)

  const results = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase("ru-RU")
    return tasks.filter((task) => !normalized || (task.title || "Без названия").toLocaleLowerCase("ru-RU").includes(normalized))
  }, [tasks, query])

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="task-create-dialog related-tasks-dialog" showCloseButton={false}>
          <DialogClose asChild><Button type="button" variant="ghost" size="icon" className="absolute top-4 right-4" aria-label="Закрыть"><X aria-hidden="true" /></Button></DialogClose>
          <DialogHeader className="task-create-header">
            <DialogTitle>Связанные задачи</DialogTitle>
            <DialogDescription className="sr-only">Выберите существующие задачи, которые нужно связать с создаваемой задачей</DialogDescription>
          </DialogHeader>
          <div className="related-tasks-search-row">
            <label className="task-create-source-search related-tasks-search">
              <Search aria-hidden="true" />
              <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Поиск по названию задачи..." aria-label="Поиск по названию задачи" autoFocus />
            </label>
            <Button type="button" variant="outline" size="icon" className="related-tasks-add" aria-label="Создать новую задачу" title="Создать новую задачу" onClick={() => setCreating(true)}><Plus aria-hidden="true" /></Button>
          </div>
          <div className="related-tasks-list" aria-busy={loading}>
            {loading ? (
              <p className="task-create-source-empty">Загрузка задач…</p>
            ) : results.length === 0 ? (
              <p className="task-create-source-empty">{query ? "Ничего не найдено" : "Нет задач для связывания. Создайте новую кнопкой «+»."}</p>
            ) : (
              <ul>
                {results.map((task) => {
                  const selected = selectedIds.includes(task.id)
                  const status = taskMeta[String(task.id)]?.status ?? "Новая"
                  return (
                    <li key={task.id}>
                      <button type="button" className="related-tasks-item" aria-pressed={selected} onClick={() => onToggle(task.id)}>
                        <span className="related-tasks-item-main">
                          <strong>{task.title || "Без названия"}</strong>
                          <small>
                            <span>Ответственный: {task.owner || "—"}</span>
                            <span data-draft={status === DRAFT_STATUS || undefined}>Статус: {status}</span>
                            {task.dueDate && <span suppressHydrationWarning>Срок: {formatDateTime(task.dueDate)}</span>}
                          </small>
                        </span>
                        <span className="related-tasks-check" data-checked={selected || undefined} aria-hidden="true"><Check /></span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
          <DialogFooter className="task-create-footer related-tasks-footer">
            <span className="related-tasks-count" aria-live="polite">Выбрано: {selectedIds.length}</span>
            <Button type="button" onClick={() => onOpenChange(false)}>Готово</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {creating && renderCreateDialog({ onClose: () => setCreating(false), onCreated: () => setCreating(false) })}
    </>
  )
}
