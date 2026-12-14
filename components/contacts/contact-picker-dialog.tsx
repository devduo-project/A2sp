"use client"

import { useMemo, useState } from "react"
import { Plus, Search } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import type { ContactViewModel } from "@/lib/company-registry-data"
import "@/components/contacts/contact-relations.css"

function statusLine(contact: ContactViewModel) {
  if (contact.status === "active") return `Актуален в «${contact.companyName}»`
  if (contact.status === "inactive") return `Без компании · ранее «${contact.companyName}»`
  return "Без компании"
}

export function ContactPickerDialog({
  companyName,
  contacts,
  open,
  busy,
  onOpenChange,
  onAttach,
  onCreateNew,
}: {
  companyName: string
  contacts: ContactViewModel[]
  open: boolean
  busy: boolean
  onOpenChange: (open: boolean) => void
  onAttach: (contact: ContactViewModel, replaceActive: boolean) => Promise<boolean>
  onCreateNew: () => void
}) {
  const [query, setQuery] = useState("")
  const [selected, setSelected] = useState<ContactViewModel | null>(null)

  const results = useMemo(() => {
    const needle = query.trim().toLowerCase()
    const digits = needle.replace(/\D/g, "")
    const matches = contacts.filter((contact) => {
      if (!needle) return true
      const text = [contact.name, contact.role, contact.companyName, ...contact.emails, ...contact.history.map((item) => item.companyName)].join(" ").toLowerCase()
      return text.includes(needle) || (digits.length > 2 && contact.phones.some((phone) => phone.replace(/\D/g, "").includes(digits)))
    })
    return matches.slice(0, 50)
  }, [contacts, query])

  const attachedElsewhere = selected?.status === "active" && selected.companyName !== companyName

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!busy) onOpenChange(next) }}>
      <DialogContent className="registry-detail-dialog">
        <DialogHeader>
          <p className="section-label">{companyName}</p>
          <DialogTitle>Добавить контакт</DialogTitle>
          <DialogDescription>Найдите существующий контакт в CRM или создайте нового.</DialogDescription>
        </DialogHeader>
        {selected ? (
          <div className="cr-confirm" role="status">
            <p>Привязать контакт «{selected.name}» к компании «{companyName}»?</p>
            {attachedElsewhere && <p>Сейчас контакт привязан к «{selected.companyName}». Эта связь будет завершена и сохранится в истории.</p>}
          </div>
        ) : (
          <>
            <div className="cr-picker-search">
              <Search aria-hidden="true" />
              <Input autoFocus aria-label="Поиск контакта" placeholder="Имя, телефон, email или компания" value={query} onChange={(event) => setQuery(event.target.value)} />
            </div>
            {results.length ? (
              <ul className="cr-list">
                {results.map((contact) => {
                  const alreadyHere = contact.status === "active" && contact.companyName === companyName
                  return (
                    <li key={contact.key}>
                      <button type="button" className="cr-option" disabled={alreadyHere} onClick={() => setSelected(contact)}>
                        <strong>{contact.name}</strong>
                        <span>{[contact.role, contact.phones[0], contact.emails[0]].filter(Boolean).join(" · ") || "Данные не указаны"}</span>
                        <span>{alreadyHere ? "Уже в контактах этой компании" : statusLine(contact)}</span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            ) : <p className="cr-empty">Контакты не найдены. Можно создать нового.</p>}
          </>
        )}
        <DialogFooter>
          {selected ? (
            <>
              <Button type="button" variant="ghost" disabled={busy} onClick={() => setSelected(null)}>Назад</Button>
              <Button type="button" disabled={busy} onClick={async () => { if (await onAttach(selected, attachedElsewhere)) onOpenChange(false) }}>{busy ? "Сохраняем…" : "Привязать"}</Button>
            </>
          ) : (
            <>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Отмена</Button>
              <Button type="button" onClick={() => { onOpenChange(false); onCreateNew() }}><Plus data-icon="inline-start" />Создать новый контакт</Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
