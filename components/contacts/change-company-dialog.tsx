"use client"

import { useMemo, useState } from "react"
import { Search } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import "@/components/contacts/contact-relations.css"

export function ChangeCompanyDialog({
  contactName,
  activeCompany,
  companies,
  initialCompany,
  open,
  busy,
  onOpenChange,
  onConfirm,
}: {
  contactName: string
  activeCompany?: string
  companies: string[]
  initialCompany?: string
  open: boolean
  busy: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: (companyName: string, replaceActive: boolean) => Promise<boolean>
}) {
  const [query, setQuery] = useState("")
  const [selected, setSelected] = useState<string | null>(initialCompany ?? null)
  const options = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return companies.filter((name) => name !== activeCompany && (!needle || name.toLowerCase().includes(needle)))
  }, [activeCompany, companies, query])

  const replacing = Boolean(activeCompany) && selected !== activeCompany

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!busy) onOpenChange(next) }}>
      <DialogContent className="registry-detail-dialog">
        <DialogHeader>
          <p className="section-label">{contactName}</p>
          <DialogTitle>{activeCompany ? "Сменить компанию" : "Привязать к компании"}</DialogTitle>
          <DialogDescription>{activeCompany ? `Сейчас контакт привязан к «${activeCompany}».` : "Выберите компанию из CRM."}</DialogDescription>
        </DialogHeader>
        {selected ? (
          <div className="cr-confirm" role="status">
            <p>Привязать контакт «{contactName}» к компании «{selected}»?</p>
            {replacing && <p>Связь с «{activeCompany}» будет завершена и сохранится в истории компаний контакта.</p>}
          </div>
        ) : (
          <>
            <div className="cr-picker-search">
              <Search aria-hidden="true" />
              <Input autoFocus aria-label="Поиск компании" placeholder="Поиск компании" value={query} onChange={(event) => setQuery(event.target.value)} />
            </div>
            {options.length ? (
              <ul className="cr-list">
                {options.map((name) => <li key={name}><button type="button" className="cr-option" onClick={() => setSelected(name)}><strong>{name}</strong></button></li>)}
              </ul>
            ) : <p className="cr-empty">Компании не найдены.</p>}
          </>
        )}
        <DialogFooter>
          {selected && !initialCompany && <Button type="button" variant="ghost" disabled={busy} onClick={() => setSelected(null)}>Назад</Button>}
          <Button type="button" variant="outline" disabled={busy} onClick={() => onOpenChange(false)}>Отмена</Button>
          {selected && <Button type="button" disabled={busy} onClick={async () => { if (await onConfirm(selected, replacing)) onOpenChange(false) }}>{busy ? "Сохраняем…" : "Привязать"}</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
