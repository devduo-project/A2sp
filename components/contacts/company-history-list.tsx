"use client"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { ContactRelationBadge, relationPeriod } from "@/components/contacts/relation-badge"
import type { CompanyViewModel, ContactCompanyRelation } from "@/lib/company-registry-data"

export function CompanyHistoryList({
  history,
  companies,
  busy = false,
  onRestore,
  onCompanyOpen,
}: {
  history: ContactCompanyRelation[]
  companies: CompanyViewModel[]
  busy?: boolean
  onRestore?: (companyName: string) => void
  onCompanyOpen?: (companyId: string) => void
}) {
  if (!history.length) return <p className="cr-empty">История связей с компаниями пока пуста.</p>
  const newestFirst = [...history].reverse()
  const activeCompanies = new Set(history.filter((relation) => relation.active).map((relation) => relation.companyName))
  const restorable = new Set<string>()

  return (
    <ul className="cr-history">
      {newestFirst.map((relation, index) => {
        const company = companies.find((item) => item.legalName === relation.companyName)
        const canRestore = Boolean(onRestore) && !relation.active && !activeCompanies.has(relation.companyName) && !restorable.has(relation.companyName)
        if (canRestore) restorable.add(relation.companyName)
        const leadNames = company?.leads.slice(0, 3).map((lead) => lead.name).filter(Boolean) ?? []
        return (
          <li className="cr-history-item" key={`${relation.companyName}-${relation.startedAt ?? ""}-${relation.endedAt ?? ""}-${index}`}>
            <div className="cr-history-copy">
              <div className="cr-history-company">
                {relation.companyId && onCompanyOpen ? <button type="button" onClick={() => onCompanyOpen(relation.companyId!)}>{relation.companyName}</button> : <span>{relation.companyName}</span>}
                <ContactRelationBadge status={relation.active ? "active" : "inactive"} />
              </div>
              <p className="cr-history-dates">{relationPeriod(relation)}</p>
              {leadNames.length > 0 && <p className="cr-history-leads">Лиды компании: {leadNames.join(", ")}{(company?.leads.length ?? 0) > leadNames.length ? ` и ещё ${(company?.leads.length ?? 0) - leadNames.length}` : ""}</p>}
            </div>
            {canRestore && <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => onRestore?.(relation.companyName)}>Восстановить</Button>}
          </li>
        )
      })}
    </ul>
  )
}

export function ContactHistoryDialog({
  contactName,
  history,
  companies,
  open,
  busy,
  onOpenChange,
  onRestore,
}: {
  contactName: string
  history: ContactCompanyRelation[]
  companies: CompanyViewModel[]
  open: boolean
  busy?: boolean
  onOpenChange: (open: boolean) => void
  onRestore?: (companyName: string) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="registry-detail-dialog">
        <DialogHeader>
          <p className="section-label">Контакт</p>
          <DialogTitle>История компаний</DialogTitle>
          <DialogDescription>{contactName}</DialogDescription>
        </DialogHeader>
        <CompanyHistoryList history={history} companies={companies} busy={busy} onRestore={onRestore} />
        <DialogFooter><Button variant="outline" onClick={() => onOpenChange(false)}>Закрыть</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
