"use client"

import { useRef, useState } from "react"
import { Paperclip, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { formatFileSize, toAttachedFiles, type AttachedFile } from "@/lib/task-workspace"

export function AttachmentList({ files, onRemove }: { files: AttachedFile[]; onRemove?: (id: string) => void }) {
  if (files.length === 0) return null
  return (
    <ul className="tw-files">
      {files.map((file) => (
        <li key={file.id}>
          <Paperclip aria-hidden="true" />
          <span className="tw-file-name">{file.name}</span>
          <span className="tw-file-size">{formatFileSize(file.size)}</span>
          {onRemove && (
            <button type="button" aria-label={`Убрать файл ${file.name}`} onClick={() => onRemove(file.id)}><X aria-hidden="true" /></button>
          )}
        </li>
      ))}
    </ul>
  )
}

export function useAttachments() {
  const [files, setFiles] = useState<AttachedFile[]>([])
  const inputRef = useRef<HTMLInputElement>(null)
  const pick = () => inputRef.current?.click()
  const onPicked = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files?.length) setFiles((current) => [...current, ...toAttachedFiles(event.target.files!)])
    event.target.value = ""
  }
  const remove = (id: string) => setFiles((current) => current.filter((file) => file.id !== id))
  const reset = () => setFiles([])
  return { files, inputRef, pick, onPicked, remove, reset }
}

export function TaskResultDialog({ onClose, onSave }: { onClose: () => void; onSave: (text: string, files: AttachedFile[]) => void }) {
  const [text, setText] = useState("")
  const attachments = useAttachments()
  const canSave = text.trim().length > 0

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent className="tw-result-dialog">
        <DialogHeader>
          <DialogTitle>Добавить результат</DialogTitle>
          <DialogDescription>Результат сохраняется отдельно от комментариев.</DialogDescription>
        </DialogHeader>
        <label className="tw-label" htmlFor="task-result-text">Результат</label>
        <Textarea id="task-result-text" autoFocus value={text} onChange={(event) => setText(event.target.value)} placeholder="Опишите, что сделано" className="tw-textarea" rows={5} />
        <div className="tw-attach-row">
          <input ref={attachments.inputRef} type="file" multiple hidden onChange={attachments.onPicked} />
          <Button type="button" variant="outline" onClick={attachments.pick}><Paperclip data-icon="inline-start" />Прикрепить файл</Button>
          <span className="tw-hint">Прототип: файлы не загружаются на сервер</span>
        </div>
        <AttachmentList files={attachments.files} onRemove={attachments.remove} />
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>Отмена</Button>
          <Button type="button" disabled={!canSave} onClick={() => onSave(text.trim(), attachments.files)}>Сохранить результат</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
