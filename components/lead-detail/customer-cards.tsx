"use client"

import { useMemo, useState } from "react"
import { Building2, ChevronDown, History, Mail, MoreVertical, Phone, Plus, UserRound, Users } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import type { Lead } from "@/components/lead-card"
import { buildContactDirectory, type CompanyViewModel, type RegistryContact } from "@/lib/company-registry-data"
import { contactKeyOf } from "@/lib/contact-links"
import { ContactRelationBadge, relationPeriod } from "@/components/contacts/relation-badge"
import { ContactHistoryDialog } from "@/components/contacts/company-history-list"
import { DisconnectContactDialog } from "@/components/contacts/disconnect-contact-dialog"
import type { ContactLinkActions } from "@/components/contacts/use-contact-link-actions"
import "@/components/contacts/contact-relations.css"
import { CardShell } from "@/components/lead-detail/card-shell"

function ValueWithMore({ values }: { values: string[] }) {
  if (!values.length) return <span className="ld-muted">Не указано</span>
  return (
    <>
      <span>{values[0]}</span>
      {values.length > 1 && <Badge variant="secondary" title={values.slice(1).join(", ")}>+{values.length - 1}</Badge>}
    </>
  )
}

export function CustomerCard({ lead, company, onRequisites, onOrganizationContacts }: { lead: Lead; company: CompanyViewModel; onRequisites: () => void; onOrganizationContacts: () => void }) {
  const methodPhones = company.contactMethods.filter((method) => method.kind === "phone").map((method) => method.value)
  const methodEmails = company.contactMethods.filter((method) => method.kind === "email").map((method) => method.value)
  const phones = methodPhones.length ? methodPhones : [lead.companyPhones?.[0] ?? lead.phone].filter(Boolean)
  const emails = methodEmails.length ? methodEmails : (lead.emails?.length ? lead.emails : [lead.email].filter((email): email is string => Boolean(email)))

  return (
    <CardShell title="Заказчик" icon={Building2} actions={<Button type="button" variant="outline" size="sm" onClick={onRequisites}>Реквизиты компании</Button>}>
      <h2 className="ld-customer-name">{lead.company}</h2>
      <dl className="ld-customer-meta">
        <div><dt>Телефон</dt><dd><ValueWithMore values={phones} /></dd></div>
        <div><dt>Email</dt><dd><ValueWithMore values={emails} /></dd></div>
      </dl>
      <Button type="button" variant="ghost" className="ld-link-button" onClick={onOrganizationContacts}>
        <Plus data-icon="inline-start" />
        Добавить / изменить контакты организации
      </Button>
    </CardShell>
  )
}

type ContactsCardProps = {
  company: CompanyViewModel
  companies: CompanyViewModel[]
  actions: ContactLinkActions
  onAdd: () => void
  onEdit: () => void
}

function ContactItem({
  contact,
  inactive,
  busy,
  onDisconnect,
  onHistory,
  onRestore,
}: {
  contact: RegistryContact
  inactive: boolean
  busy: boolean
  onDisconnect: () => void
  onHistory: () => void
  onRestore: () => void
}) {
  const lastRelation = contact.relations?.find((relation) => !relation.active)
  return (
    <li className={inactive ? "cr-contact-item cr-contact-inactive" : "cr-contact-item"}>
      <UserRound aria-hidden="true" />
      <div className="cr-contact-main">
        <div className="ld-contact-name">
          <strong>{contact.name}</strong>
          <ContactRelationBadge subject="contact" status={inactive ? "inactive" : "active"} />
          {!inactive && contact.isPrimary && <Badge variant="secondary">Основной контакт</Badge>}
        </div>
        {contact.role && <span className="ld-muted">{contact.role}</span>}
        <div className="ld-contact-channels">
          {contact.emails.map((email) => <a key={email} href={`mailto:${email}`}><Mail aria-hidden="true" />{email}</a>)}
          {contact.phones.map((phone) => <a key={phone} href={`tel:${phone.replace(/[^+\d]/g, "")}`}><Phone aria-hidden="true" />{phone}</a>)}
        </div>
        {inactive && <span className="ld-muted">Ранее связан с этой компанией{lastRelation ? `. ${relationPeriod(lastRelation)}` : ""}</span>}
      </div>
      <div className="cr-contact-tools">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="ghost" size="icon" aria-label={`Действия с контактом ${contact.name}`}><MoreVertical /></Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuGroup>
              <DropdownMenuItem onSelect={onHistory}><History />История компаний</DropdownMenuItem>
              {inactive
                ? <DropdownMenuItem disabled={busy} onSelect={onRestore}>Сделать актуальным</DropdownMenuItem>
                : <DropdownMenuItem disabled={busy} onSelect={onDisconnect}>Отвязать от компании</DropdownMenuItem>}
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </li>
  )
}

export function ContactsCard({ company, companies, actions, onAdd, onEdit }: ContactsCardProps) {
  const [showInactive, setShowInactive] = useState(false)
  const [disconnecting, setDisconnecting] = useState<RegistryContact | null>(null)
  const [historyKey, setHistoryKey] = useState<string | null>(null)
  const directory = useMemo(() => buildContactDirectory(companies), [companies])
  const historyContact = historyKey ? directory.find((item) => item.key === historyKey) : undefined
  const inactiveContacts = company.inactiveContacts

  return (
    <CardShell
      title="Контакты"
      icon={Users}
      actions={
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="ghost" size="icon" aria-label="Действия с контактами"><MoreVertical /></Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuGroup>
              <DropdownMenuItem onSelect={onAdd}>Добавить контакт</DropdownMenuItem>
              <DropdownMenuItem onSelect={onEdit}>Изменить контакты</DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      }
    >
      <p className="ld-subtle">Контактные лица заказчика</p>
      {company.contacts.length ? (
        <ul className="ld-contact-list">
          {company.contacts.map((contact) => (
            <ContactItem
              key={contact.id}
              contact={contact}
              inactive={false}
              busy={actions.busy}
              onDisconnect={() => setDisconnecting(contact)}
              onHistory={() => setHistoryKey(contactKeyOf(contact))}
              onRestore={() => undefined}
            />
          ))}
        </ul>
      ) : (
        <div className="ld-empty-block">
          <p>Актуальных контактов пока нет</p>
          <Button type="button" size="sm" onClick={onAdd}><Plus data-icon="inline-start" />Добавить контакт</Button>
        </div>
      )}
      {company.contacts.length > 0 && (
        <Button type="button" variant="ghost" className="ld-link-button" onClick={onAdd}>
          <Plus data-icon="inline-start" />
          Добавить контакт
        </Button>
      )}
      {inactiveContacts.length > 0 && (
        <>
          <button type="button" className="cr-inactive-toggle" aria-expanded={showInactive} onClick={() => setShowInactive((value) => !value)}>
            <ChevronDown aria-hidden="true" />
            Неактуальные контакты · {inactiveContacts.length}
          </button>
          {showInactive && (
            <ul className="ld-contact-list">
              {inactiveContacts.map((contact) => (
                <ContactItem
                  key={contact.id}
                  contact={contact}
                  inactive
                  busy={actions.busy}
                  onDisconnect={() => undefined}
                  onHistory={() => setHistoryKey(contactKeyOf(contact))}
                  onRestore={() => void actions.connect(contactKeyOf(contact), company.legalName, false)}
                />
              ))}
            </ul>
          )}
        </>
      )}
      <DisconnectContactDialog
        contactName={disconnecting?.name ?? ""}
        companyName={company.legalName}
        open={Boolean(disconnecting)}
        busy={actions.busy}
        onOpenChange={(open) => { if (!open) setDisconnecting(null) }}
        onConfirm={async () => {
          if (!disconnecting) return false
          const ok = await actions.disconnect(contactKeyOf(disconnecting), company.legalName)
          if (ok) setDisconnecting(null)
          return ok
        }}
      />
      {historyContact && (
        <ContactHistoryDialog
          contactName={historyContact.name}
          history={historyContact.history}
          companies={companies}
          open
          busy={actions.busy}
          onOpenChange={(open) => { if (!open) setHistoryKey(null) }}
          onRestore={(companyName) => void actions.connect(historyContact.key, companyName, false)}
        />
      )}
    </CardShell>
  )
}
