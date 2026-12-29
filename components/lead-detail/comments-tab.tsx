"use client"

import { useRef, useState, type FormEvent, type KeyboardEvent } from "react"
import { MessageSquareText, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import type { SaveLead } from "@/components/lead-detail/use-lead-save"
import { COMMENT_MAX_LENGTH, formatDateTime, type LeadComment } from "@/lib/lead-details"

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "?"
}

function CommentComposer({ comments, save, onClose }: { comments: LeadComment[]; save: SaveLead; onClose: () => void }) {
  const [text, setText] = useState("")
  const [pending, setPending] = useState(false)
  const lock = useRef(false)

  const submit = async (event?: FormEvent) => {
    event?.preventDefault()
    const value = text.trim()
    if (!value || lock.current) return
    lock.current = true
    setPending(true)
    const draft: LeadComment = { id: crypto.randomUUID(), text: value, at: new Date().toISOString(), author: "" }
    const saved = await save({ details: { comments: [...comments, draft] } }, "Комментарий добавлен")
    lock.current = false
    setPending(false)
    if (saved) onClose()
  }

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey) && !event.nativeEvent.isComposing && event.keyCode !== 229) {
      event.preventDefault()
      void submit()
    }
    if (event.key === "Escape") onClose()
  }

  return (
    <form className="ld-comment-form" onSubmit={submit}>
      <label htmlFor="ld-comment-text" className="sr-only">Текст комментария</label>
      <Textarea
        id="ld-comment-text"
        autoFocus
        rows={3}
        value={text}
        maxLength={COMMENT_MAX_LENGTH}
        placeholder="Напишите заметку по лиду…"
        onChange={(event) => setText(event.target.value)}
        onKeyDown={onKeyDown}
      />
      <div className="ld-comment-form-actions">
        <span className="ld-muted">Ctrl + Enter — сохранить</span>
        <Button type="button" variant="ghost" onClick={onClose} disabled={pending}>Отмена</Button>
        <Button type="submit" disabled={pending || !text.trim()}>Сохранить</Button>
      </div>
    </form>
  )
}

export function CommentsTab({ comments, save }: { comments: LeadComment[]; save: SaveLead }) {
  const [composing, setComposing] = useState(false)
  const feed = [...comments].reverse()

  return (
    <section className="ld-card ld-tab-card" aria-labelledby="ld-comments-title">
      <header className="ld-card-head">
        <h3 id="ld-comments-title">Комментарии</h3>
        {!composing && (
          <Button type="button" onClick={() => setComposing(true)}><Plus data-icon="inline-start" />Добавить</Button>
        )}
      </header>
      {composing && <CommentComposer comments={comments} save={save} onClose={() => setComposing(false)} />}
      {feed.length === 0 ? (
        !composing && (
          <div className="ld-empty-block">
            <MessageSquareText aria-hidden="true" />
            <p>Заметок по лиду пока нет. Нажмите «Добавить», чтобы зафиксировать первую.</p>
          </div>
        )
      ) : (
        <ol className="ld-comments">
          {feed.map((comment) => (
            <li key={comment.id} className="ld-comment">
              <span className="ld-comment-avatar" aria-hidden="true">{initials(comment.author)}</span>
              <div className="ld-comment-body">
                <div className="ld-comment-meta">
                  <strong>{comment.author}</strong>
                  <time dateTime={comment.at} suppressHydrationWarning>{formatDateTime(comment.at)}</time>
                </div>
                <p>{comment.text}</p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
