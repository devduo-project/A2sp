"use client"

import { useMemo, useRef, useState } from "react"
import { Briefcase, CalendarClock, CheckCircle2, ChevronLeft, ChevronRight, Paperclip, Pencil, Repeat, Undo2, UploadCloud, X } from "lucide-react"
import { toast } from "sonner"
import { TaskAvatar, TaskCommentsPanel } from "@/components/tasks/task-comments-panel"
import { OccurrenceEditDialog } from "@/components/tasks/occurrence-edit-dialog"
import { FileCard, OccurrenceStatus, OccurrenceTimeline } from "@/components/tasks/occurrence-parts"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { COMPLETED_STATUS, formatDateTime, taskContextLabel } from "@/lib/lead-details"
import { formatDay, type TaskRow } from "@/lib/task-list"
import { useOccurrenceStore } from "@/lib/task-occurrence-store"
import { buildOccurrences, currentOccurrence, occurrenceId, phaseLabel, recurrenceAt, scheduleLabel, todayKey, type Occurrence } from "@/lib/task-occurrences"
import { newEntry, toAttachedFiles, type AttachedFile } from "@/lib/task-workspace"
import { cn } from "@/lib/utils"
import "@/components/tasks/task-workspace.css"
import "@/components/tasks/task-occurrences.css"

type Entity = NonNullable<TaskRow["entity"]>
const eventText = { started: "Взято в работу", submitted: "Отправлено на проверку", returned: "Возвращено на доработку", accepted: "Принято и завершено" } as const

function ResultCard({ occurrence, onSave, onChangeStatus }: {
  occurrence: Occurrence
  onSave: (text: string, files: AttachedFile[]) => void
  onChangeStatus: (status: string, kind: "started" | "submitted" | "returned" | "accepted", note?: string) => void
}) {
  const [text, setText] = useState("")
  const [files, setFiles] = useState<AttachedFile[]>([])
  const [reopened, setReopened] = useState(false)
  const [returning, setReturning] = useState(false)
  const [note, setNote] = useState("")
  const [dragging, setDragging] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const workable = occurrence.phase === "current" && (occurrence.status === "Новая" || occurrence.status === "В работе")
  const showEditor = workable || (occurrence.phase === "done" && reopened)
  const hasDraft = text.trim().length > 0 || files.length > 0
  const addFiles = (list: FileList | null) => { if (list?.length) setFiles((current) => [...current, ...toAttachedFiles(list)]) }
  const reset = () => { setText(""); setFiles([]); setReopened(false) }
  const save = () => { onSave(text.trim(), files); reset() }
  const reviews = [...occurrence.revisions].reverse()

  return (
    <section className="occ-card" aria-labelledby="occ-result-title">
      <h3 id="occ-result-title" className="occ-card-title"><CheckCircle2 aria-hidden="true" />Результат выполнения</h3>

      {occurrence.phase === "upcoming" && <p className="occ-muted">Это повторение ещё не наступило. Результат можно будет внести, когда оно станет текущим.</p>}

      {showEditor && (
        <div className="occ-editor">
          <Textarea value={text} onChange={(event) => setText(event.target.value)} placeholder="Опишите результат выполнения…" aria-label="Результат выполнения" className="tw-textarea occ-textarea" rows={4} />
          <div
            className={cn("occ-drop", dragging && "is-dragging")}
            onDragOver={(event) => { event.preventDefault(); setDragging(true) }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => { event.preventDefault(); setDragging(false); addFiles(event.dataTransfer.files) }}
          >
            <Paperclip aria-hidden="true" />
            <span className="occ-drop-text"><strong>Прикрепить файлы</strong><small>Перетащите файлы сюда или выберите на компьютере</small></span>
            <input ref={inputRef} type="file" multiple hidden onChange={(event) => { addFiles(event.target.files); event.target.value = "" }} />
            <Button type="button" variant="outline" size="sm" onClick={() => inputRef.current?.click()}><UploadCloud data-icon="inline-start" />Выбрать файлы</Button>
          </div>
          {files.length > 0 && <div className="occ-file-grid">{files.map((file) => <FileCard key={file.id} file={file} onRemove={(id) => setFiles((current) => current.filter((item) => item.id !== id))} />)}</div>}
          <p className="tw-hint">Прототип: файлы не загружаются на сервер, сохраняются только названия и размеры.</p>
          <div className="occ-editor-actions">
            <Button type="button" variant="outline" onClick={reset} disabled={!hasDraft && !reopened}>Отменить</Button>
            <Button type="button" onClick={save} disabled={!hasDraft}>Сохранить результат</Button>
          </div>
        </div>
      )}

      {occurrence.phase === "done" && !reopened && (
        <Button type="button" variant="outline" size="sm" className="occ-add-version" onClick={() => setReopened(true)}>Добавить новую версию результата</Button>
      )}

      {reviews.length === 0 && !showEditor && occurrence.phase !== "upcoming" && <p className="occ-muted">Результат не был внесён.</p>}
      {reviews.length > 0 && (
        <ul className="occ-revisions">
          {reviews.map((revision, index) => (
            <li key={revision.id} className="occ-revision">
              <TaskAvatar name={revision.author} />
              <div className="occ-revision-body">
                <header><strong>{revision.author}</strong><span className="occ-version">Версия {reviews.length - index}</span><time dateTime={revision.createdAt}>{formatDateTime(revision.createdAt)}</time></header>
                {revision.text && <p>{revision.text}</p>}
                {revision.files.length > 0 && <div className="occ-file-grid">{revision.files.map((file) => <FileCard key={file.id} file={file} />)}</div>}
              </div>
            </li>
          ))}
        </ul>
      )}

      {occurrence.events.length > 0 && (
        <ul className="occ-events" aria-label="Ход проверки">
          {[...occurrence.events].reverse().map((event) => (
            <li key={event.id} data-kind={event.kind}>
              <span>{eventText[event.kind]}</span>
              <small>{event.author} · {formatDateTime(event.at)}</small>
              {event.text && <p>{event.text}</p>}
            </li>
          ))}
        </ul>
      )}

      {occurrence.phase === "current" && (
        <div className="occ-workflow">
          {occurrence.status === "Новая" && <Button type="button" onClick={() => onChangeStatus("В работе", "started")}>Взять в работу</Button>}
          {occurrence.status === "В работе" && (
            <>
              <Button type="button" disabled={occurrence.revisions.length === 0 || hasDraft} onClick={() => onChangeStatus("Ждёт проверки", "submitted")}>Отправить на проверку</Button>
              <span className="tw-hint">{occurrence.revisions.length === 0 ? "Сначала сохраните результат." : hasDraft ? "Сохраните или отмените черновик результата." : ""}</span>
            </>
          )}
          {occurrence.status === "Ждёт проверки" && !returning && (
            <>
              <Button type="button" onClick={() => onChangeStatus(COMPLETED_STATUS, "accepted")}>Принять и завершить</Button>
              <Button type="button" variant="outline" onClick={() => setReturning(true)}><Undo2 data-icon="inline-start" />Вернуть на доработку</Button>
            </>
          )}
          {occurrence.status === "Ждёт проверки" && returning && (
            <div className="occ-return">
              <Textarea value={note} onChange={(event) => setNote(event.target.value)} placeholder="Что нужно доработать" aria-label="Комментарий к возврату" className="tw-textarea" rows={2} autoFocus />
              <div className="occ-editor-actions">
                <Button type="button" variant="outline" onClick={() => { setReturning(false); setNote("") }}>Отмена</Button>
                <Button type="button" disabled={!note.trim()} onClick={() => { onChangeStatus("В работе", "returned", note.trim()); setReturning(false); setNote("") }}>Вернуть</Button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  )
}

function FilesTab({ occurrence }: { occurrence: Occurrence }) {
  const results = occurrence.revisions.flatMap((revision, index) => revision.files.map((file) => ({ file, caption: `Результат, версия ${index + 1} · ${formatDateTime(revision.createdAt)}` })))
  const fromComments = occurrence.comments.flatMap((comment) => comment.files.map((file) => ({ file, caption: `Комментарий · ${comment.author} · ${formatDateTime(comment.createdAt)}` })))
  const section = (title: string, items: typeof results) => (
    <section className="occ-card">
      <h3 className="occ-card-title">{title}<span className="tw-count">{items.length}</span></h3>
      {items.length === 0 ? <p className="occ-muted">Файлов нет.</p> : <div className="occ-file-grid">{items.map(({ file, caption }) => <FileCard key={`${caption}-${file.id}`} file={file} caption={caption} />)}</div>}
    </section>
  )
  return <div className="occ-stack">{section("Файлы результата", results)}{section("Файлы из комментариев", fromComments)}</div>
}

export function OccurrenceDialog({ row, initialDate, onClose, onOpenEntity }: { row: TaskRow; initialDate?: string; onClose: () => void; onOpenEntity?: (entity: Entity) => void }) {
  const store = useOccurrenceStore()
  const occurrences = useMemo(() => buildOccurrences(row, store.state, initialDate), [row, store.state, initialDate])
  const [activeId, setActiveId] = useState<string | undefined>(() => (initialDate ? occurrenceId(row.key, initialDate) : currentOccurrence(buildOccurrences(row, store.state))?.id))
  const [tab, setTab] = useState("profile")
  const [editing, setEditing] = useState(false)

  const current = occurrences.find((item) => item.phase === "current")
  const active = occurrences.find((item) => item.id === activeId) ?? currentOccurrence(occurrences)
  if (!row.recurrence || !active) return null
  const index = occurrences.findIndex((item) => item.id === active.id)
  const previous = occurrences[index - 1]
  const next = occurrences[index + 1]
  const recurrence = recurrenceAt(row.recurrence, store.state.series[row.key] ?? [], active.date)
  const entity = row.entity
  const contextLabel = taskContextLabel(row.context) ?? "Личное"

  const open = (occurrence: Occurrence) => { setActiveId(occurrence.id); setTab("profile") }
  const changeStatus = (status: string, kind: "started" | "submitted" | "returned" | "accepted", note?: string) => {
    store.setStatus(active.id, status, kind, note)
    toast.success(kind === "accepted" ? "Выполнение завершено" : kind === "returned" ? "Возвращено на доработку" : kind === "submitted" ? "Отправлено на проверку" : "Выполнение взято в работу")
  }

  return (
    <Dialog open onOpenChange={(value) => { if (!value) onClose() }}>
      <DialogContent className="occ" showCloseButton={false} onOpenAutoFocus={(event) => event.preventDefault()}>
        <header className="occ-head">
          <span className="occ-head-icon" aria-hidden="true"><Repeat /></span>
          <div className="occ-head-title">
            <div className="occ-head-line">
              <DialogTitle className="occ-title">{row.title}</DialogTitle>
              <span className="occ-badge"><Repeat aria-hidden="true" />Повторяется</span>
            </div>
            <DialogDescription className="occ-sub">
              {scheduleLabel(recurrence, active.time)} · Выполнение {active.position} из {active.total} · <span className={cn("occ-phase", `is-${active.phase}`)}>{phaseLabel[active.phase]}</span>
            </DialogDescription>
          </div>
          <div className="occ-head-actions">
            <Button type="button" variant="outline" size="icon" aria-label="Предыдущее выполнение" disabled={!previous} onClick={() => previous && open(previous)}><ChevronLeft aria-hidden="true" /></Button>
            <Button type="button" variant="outline" size="icon" aria-label="Следующее выполнение" disabled={!next} onClick={() => next && open(next)}><ChevronRight aria-hidden="true" /></Button>
            <Button type="button" variant="ghost" size="icon" aria-label="Закрыть" onClick={onClose}><X aria-hidden="true" /></Button>
          </div>
        </header>

        {active.phase !== "current" && current && (
          <div className="occ-banner" role="status">
            <span>{active.phase === "done" ? "Вы просматриваете завершённое выполнение." : "Вы просматриваете другое выполнение серии."}</span>
            <Button type="button" size="sm" variant="outline" onClick={() => open(current)}>Вернуться к текущему выполнению</Button>
          </div>
        )}

        <Tabs value={tab} onValueChange={setTab} className="occ-tabs">
          <TabsList className="occ-tab-list">
            <TabsTrigger value="profile">Профиль</TabsTrigger>
            <TabsTrigger value="history">История</TabsTrigger>
            <TabsTrigger value="comments">Комментарии</TabsTrigger>
            <TabsTrigger value="files">Файлы</TabsTrigger>
          </TabsList>

          <TabsContent value="profile" className="occ-scroll">
            <div className="occ-info">
              <div className="occ-info-cell"><CalendarClock aria-hidden="true" /><span><small>{active.phase === "done" ? "Срок выполнения" : "Ближайший срок"}</small><strong>{formatDay(active.date)}, {active.time}</strong></span></div>
              <div className="occ-info-cell"><span><small>Статус</small><OccurrenceStatus status={active.status} /></span></div>
              <div className="occ-info-cell"><TaskAvatar name={active.executor} /><span><small>Исполнитель</small><strong>{active.executor}</strong></span></div>
              <div className="occ-info-cell"><Briefcase aria-hidden="true" /><span><small>Контекст</small>
                {entity && onOpenEntity ? <button type="button" className="occ-entity" onClick={() => onOpenEntity(entity)}>{contextLabel}: {entity.name}</button> : <strong>{entity ? `${contextLabel}: ${entity.name}` : contextLabel}</strong>}
              </span></div>
            </div>

            <section className="occ-card" aria-labelledby="occ-desc-title">
              <div className="occ-card-head">
                <h3 id="occ-desc-title" className="occ-card-title">Описание задачи</h3>
                <Button type="button" variant="ghost" size="icon" aria-label="Редактировать задачу" onClick={() => setEditing(true)}><Pencil aria-hidden="true" /></Button>
              </div>
              <p className="occ-text">{active.description || "Описание не заполнено."}</p>
            </section>

            <ResultCard
              key={active.id}
              occurrence={active}
              onSave={(text, files) => { store.addRevision(active.id, text, files, active.status === "Новая"); toast.success("Результат сохранён") }}
              onChangeStatus={changeStatus}
            />

            <section className="occ-card" aria-labelledby="occ-hist-title">
              <h3 id="occ-hist-title" className="occ-card-title">История повторений</h3>
              <OccurrenceTimeline occurrences={occurrences} activeId={active.id} onOpen={open} onShowAll={() => setTab("history")} />
            </section>
          </TabsContent>

          <TabsContent value="history" className="occ-scroll">
            <section className="occ-card">
              <div className="occ-card-head">
                <h3 className="occ-card-title">Все выполнения<span className="tw-count">{occurrences.length}</span></h3>
                {current && active.id !== current.id && <Button type="button" size="sm" variant="outline" onClick={() => open(current)}>Вернуться к текущему выполнению</Button>}
              </div>
              <OccurrenceTimeline occurrences={occurrences} activeId={active.id} onOpen={open} full />
            </section>
          </TabsContent>

          <TabsContent value="comments" className="occ-scroll occ-comments-pane">
            <div className="occ-comments tw-panel">
              <TaskCommentsPanel comments={active.comments} onSend={(text, files) => store.addComment(active.id, newEntry(text, files))} />
            </div>
          </TabsContent>

          <TabsContent value="files" className="occ-scroll"><FilesTab occurrence={active} /></TabsContent>
        </Tabs>

        {editing && (
          <OccurrenceEditDialog
            key={active.id}
            occurrence={active}
            recurrence={recurrence}
            onClose={() => setEditing(false)}
            onSave={(scope, fields) => {
              store.applyEdit(row.key, active.id, active.date, current?.date ?? todayKey(), scope, fields)
              setEditing(false)
              toast.success(scope === "this" ? "Выполнение обновлено" : scope === "all" ? "Серия обновлена" : "Изменения применены к последующим выполнениям")
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
