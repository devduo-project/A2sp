"use client"

import { useEffect, useRef, useState } from "react"
import { MessageSquare, Paperclip, Send } from "lucide-react"
import { AttachmentList, useAttachments } from "@/components/tasks/task-result-dialog"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { formatDateTime } from "@/lib/lead-details"
import { initials, type AttachedFile, type TaskComment } from "@/lib/task-workspace"

export function TaskAvatar({ name }: { name: string }) {
  return <span className="tw-avatar" aria-hidden="true">{initials(name)}</span>
}

export function TaskCommentsPanel({ comments, onSend }: { comments: TaskComment[]; onSend: (text: string, files: AttachedFile[]) => void }) {
  const [text, setText] = useState("")
  const attachments = useAttachments()
  const wallRef = useRef<HTMLDivElement>(null)
  const canSend = text.trim().length > 0 || attachments.files.length > 0

  useEffect(() => {
    const wall = wallRef.current
    if (wall) wall.scrollTop = wall.scrollHeight
  }, [comments.length])

  const send = () => {
    if (!canSend) return
    onSend(text.trim(), attachments.files)
    setText("")
    attachments.reset()
  }

  return (
    <div className="tw-comments-inner">
      <header className="tw-panel-head">
        <h3>Комментарии</h3>
        <span className="tw-count">{comments.length}</span>
      </header>
      <div ref={wallRef} className="tw-scroll tw-wall">
        {comments.length === 0 ? (
          <div className="tw-empty">
            <MessageSquare aria-hidden="true" />
            <p>Комментариев пока нет</p>
            <span>Напишите первый комментарий к задаче.</span>
          </div>
        ) : (
          <ul className="tw-comment-list">
            {comments.map((comment) => (
              <li key={comment.id} className="tw-comment">
                <TaskAvatar name={comment.author} />
                <article>
                  <header>
                    <strong>{comment.author}</strong>
                    <time dateTime={comment.createdAt}>{formatDateTime(comment.createdAt)}</time>
                  </header>
                  {comment.text && <p>{comment.text}</p>}
                  <AttachmentList files={comment.files} />
                </article>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="tw-composer">
        <Textarea value={text} onChange={(event) => setText(event.target.value)} placeholder="Добавить комментарий..." aria-label="Новый комментарий" className="tw-textarea" rows={2} />
        <AttachmentList files={attachments.files} onRemove={attachments.remove} />
        <div className="tw-composer-actions">
          <input ref={attachments.inputRef} type="file" multiple hidden onChange={attachments.onPicked} />
          <Button type="button" variant="outline" onClick={attachments.pick}><Paperclip data-icon="inline-start" />Прикрепить файл</Button>
          <Button type="button" onClick={send} disabled={!canSend}><Send data-icon="inline-start" />Отправить</Button>
        </div>
      </div>
    </div>
  )
}
