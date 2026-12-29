"use client"

import { useState } from "react"
import { CheckCircle2, ChevronRight, Circle, CircleDot, File, FileImage, FileSpreadsheet, FileText, Paperclip, SkipForward, X } from "lucide-react"
import { taskStatusLabel } from "@/lib/lead-details"
import { formatDay } from "@/lib/task-list"
import { PLANNED_STATUS, type Occurrence } from "@/lib/task-occurrences"
import { formatFileSize, type AttachedFile } from "@/lib/task-workspace"
import { cn } from "@/lib/utils"

export function OccurrenceStatus({ status }: { status: string }) {
  return <span className="tasks-status" data-status={status}>{taskStatusLabel(status)}</span>
}

const kindOf = (name: string) => {
  const extension = name.split(".").pop()?.toLowerCase() ?? ""
  if (extension === "pdf") return { kind: "pdf", label: "PDF", Icon: FileText }
  if (["png", "jpg", "jpeg", "gif", "webp", "heic"].includes(extension)) return { kind: "image", label: extension.toUpperCase(), Icon: FileImage }
  if (["xls", "xlsx", "csv"].includes(extension)) return { kind: "sheet", label: extension.toUpperCase(), Icon: FileSpreadsheet }
  if (["doc", "docx", "txt"].includes(extension)) return { kind: "doc", label: extension.toUpperCase(), Icon: FileText }
  return { kind: "other", label: extension ? extension.toUpperCase() : "Файл", Icon: File }
}

export function FileCard({ file, onRemove, caption }: { file: AttachedFile; onRemove?: (id: string) => void; caption?: string }) {
  const { kind, label, Icon } = kindOf(file.name)
  return (
    <div className="occ-file">
      <span className="occ-file-tile" data-kind={kind} aria-hidden="true"><Icon /></span>
      <span className="occ-file-text">
        <span className="occ-file-name" title={file.name}>{file.name}</span>
        <span className="occ-file-meta">{caption ?? `${label} · ${formatFileSize(file.size)}`}</span>
      </span>
      {onRemove && <button type="button" className="occ-file-remove" aria-label={`Убрать файл ${file.name}`} onClick={() => onRemove(file.id)}><X aria-hidden="true" /></button>}
    </div>
  )
}

const dateTimeLabel = (occurrence: Occurrence) => `${formatDay(occurrence.date)}, ${occurrence.time}`

function Marker({ occurrence }: { occurrence: Occurrence }) {
  if (occurrence.phase === "done") return <CheckCircle2 className="occ-marker is-done" aria-hidden="true" />
  if (occurrence.phase === "current") return <CircleDot className="occ-marker is-current" aria-hidden="true" />
  if (occurrence.phase === "skipped") return <SkipForward className="occ-marker" aria-hidden="true" />
  return <Circle className="occ-marker" aria-hidden="true" />
}

function noteOf(occurrence: Occurrence, nextId?: string) {
  if (occurrence.phase === "current") return "Текущий срок"
  if (occurrence.id === nextId) return "Следующее повторение"
  if (occurrence.phase === "done") {
    const last = occurrence.revisions.at(-1)
    if (!last) return "Результат не внесён"
    const files = occurrence.revisions.reduce((sum, revision) => sum + revision.files.length, 0)
    return `Результат: ${last.text || "файлы приложены"}${files ? ` (${files} ${files === 1 ? "файл" : "файла"})` : ""}`
  }
  return occurrence.status === PLANNED_STATUS ? "Ожидает наступления срока" : ""
}

export function OccurrenceTimeline({
  occurrences,
  activeId,
  onOpen,
  expandable = true,
  onShowAll,
  full = false,
}: {
  occurrences: Occurrence[]
  activeId?: string
  onOpen: (occurrence: Occurrence) => void
  expandable?: boolean
  onShowAll?: () => void
  full?: boolean
}) {
  const [expanded, setExpanded] = useState(false)
  const currentIndex = Math.max(0, occurrences.findIndex((item) => item.phase === "current"))
  const windowStart = Math.max(0, currentIndex - 2)
  const windowed = occurrences.slice(windowStart, currentIndex + 3)
  const visible = full || expanded ? occurrences : windowed
  const nextId = occurrences.find((item, index) => index > currentIndex && item.phase === "upcoming")?.id
  const hidden = occurrences.length > windowed.length

  if (occurrences.length === 0) return <p className="occ-muted">Выполнений пока нет.</p>
  return (
    <div className="occ-timeline">
      <ol className="occ-timeline-list">
        {[...visible].reverse().map((occurrence) => (
          <li key={occurrence.id}>
            <button type="button" className={cn("occ-entry", occurrence.id === activeId && "is-active")} onClick={() => onOpen(occurrence)} aria-current={occurrence.id === activeId ? "true" : undefined}>
              <Marker occurrence={occurrence} />
              <span className="occ-entry-date">{dateTimeLabel(occurrence)}</span>
              <OccurrenceStatus status={occurrence.status} />
              <span className="occ-entry-note" title={noteOf(occurrence, nextId)}>{noteOf(occurrence, nextId)}</span>
              {full && <span className="occ-entry-who">{occurrence.executor}</span>}
              {occurrence.revisions.some((revision) => revision.files.length > 0) && <Paperclip className="occ-entry-clip" aria-label="Есть вложения" />}
              <ChevronRight className="occ-entry-go" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ol>
      {!full && hidden && expandable && (
        onShowAll
          ? <button type="button" className="occ-link" onClick={onShowAll}>Показать все ({occurrences.length})</button>
          : <button type="button" className="occ-link" onClick={() => setExpanded((value) => !value)}>{expanded ? "Свернуть" : `Показать все (${occurrences.length})`}</button>
      )}
    </div>
  )
}
