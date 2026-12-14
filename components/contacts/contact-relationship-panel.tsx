"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { ChangeCompanyDialog } from "@/components/contacts/change-company-dialog"
import { CompanyHistoryList } from "@/components/contacts/company-history-list"
import { DisconnectContactDialog } from "@/components/contacts/disconnect-contact-dialog"
import type { ContactLinkActions } from "@/components/contacts/use-contact-link-actions"
import "@/components/contacts/contact-relations.css"
import type { CompanyViewModel, ContactViewModel } from "@/lib/company-registry-data"

export function ContactRelationshipPanel({
  contact,
  companies,
  actions,
  onCompanyOpen,
}: {
  contact: ContactViewModel
  companies: CompanyViewModel[]
  actions: ContactLinkActions
  onCompanyOpen?: (companyId: string) => void
}) {
  const [disconnectOpen, setDisconnectOpen] = useState(false)
  const [changeOpen, setChangeOpen] = useState(false)
  const [restoreCompany, setRestoreCompany] = useState<string | null>(null)
  const active = contact.status === "active"
  const names = companies.map((company) => company.legalName)

  return (
    <section className="cr-section" aria-labelledby="contact-company-history-heading">
      <h3 id="contact-company-history-heading">История компаний</h3>
      <CompanyHistoryList history={contact.history} companies={companies} busy={actions.busy} onCompanyOpen={onCompanyOpen} onRestore={setRestoreCompany} />
      <div className="cr-actions">
        {active && <Button type="button" variant="outline" size="sm" disabled={actions.busy} onClick={() => setDisconnectOpen(true)}>Отвязать от компании</Button>}
        <Button type="button" variant="outline" size="sm" disabled={actions.busy} onClick={() => setChangeOpen(true)}>{active ? "Сменить компанию" : "Привязать к компании"}</Button>
      </div>
      <DisconnectContactDialog
        contactName={contact.name}
        companyName={contact.companyName}
        open={disconnectOpen}
        busy={actions.busy}
        onOpenChange={setDisconnectOpen}
        onConfirm={() => actions.disconnect(contact.key, contact.companyName)}
      />
      {changeOpen && (
        <ChangeCompanyDialog
          contactName={contact.name}
          activeCompany={active ? contact.companyName : undefined}
          companies={names}
          open
          busy={actions.busy}
          onOpenChange={(open) => { if (!open) setChangeOpen(false) }}
          onConfirm={(companyName, replace) => actions.connect(contact.key, companyName, replace)}
        />
      )}
      {restoreCompany && (
        <ChangeCompanyDialog
          contactName={contact.name}
          activeCompany={active ? contact.companyName : undefined}
          companies={names}
          initialCompany={restoreCompany}
          open
          busy={actions.busy}
          onOpenChange={(open) => { if (!open) setRestoreCompany(null) }}
          onConfirm={(companyName, replace) => actions.connect(contact.key, companyName, replace)}
        />
      )}
    </section>
  )
}
