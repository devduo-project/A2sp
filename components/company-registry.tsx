"use client"

import { useMemo, useState } from "react"
import type { Lead } from "@/components/lead-card"
import type { SavedCompany } from "@/app/actions/companies"
import { saveCompanyContactMethods } from "@/app/actions/companies"
import type { SavedContact } from "@/app/actions/lead-records"
import { CompaniesTable } from "@/components/companies-table"
import { ContactsTable } from "@/components/contacts-table"
import { CompanyDetailsDialog, ContactDetailsDialog } from "@/components/company-registry-dialogs"
import { useContactLinks } from "@/components/contacts/use-contact-links"
import { applyContactLinks, buildCompanyViewModels, buildContactDirectory, type ExistingDeal } from "@/lib/company-registry-data"
import type { ContactLink } from "@/lib/contact-links"
import { demoCompanies } from "@/lib/company-registry-demo"
import type { CompanyContactMethod } from "@/lib/db/schema"

type RegistryView = "companies" | "contacts"

export function CompanyRegistry({
  view,
  leads,
  savedContacts,
  savedCompanies,
  deals,
  onLeadSelect,
  onDealSelect,
  onSavedContact,
  initialContactLinks,
}: {
  initialContactLinks?: ContactLink[]
  view: RegistryView
  leads: Lead[]
  savedContacts: SavedContact[]
  savedCompanies: SavedCompany[]
  deals: ExistingDeal[]
  onLeadSelect: (leadId: string) => boolean
  onDealSelect: (dealId: string) => boolean
  onSavedContact?: (contact: SavedContact) => void
}) {
  const [baseCompanies, setCompanies] = useState(() => buildCompanyViewModels(leads, savedContacts, deals, demoCompanies, savedCompanies))
  const { links, actions } = useContactLinks(initialContactLinks)
  const companies = useMemo(() => applyContactLinks(baseCompanies, links), [baseCompanies, links])
  const [selectedCompanyId, setSelectedCompanyId] = useState<string | null>(null)
  const [selectedContactKey, setSelectedContactKey] = useState<string | null>(null)
  const selectedCompany = companies.find((company) => company.id === selectedCompanyId) ?? null
  const contacts = useMemo(() => buildContactDirectory(companies), [companies])
  const selectedContact = contacts.find((contact) => contact.key === selectedContactKey) ?? null

  const updateCompanyContacts = (companyId: string, nextContacts: typeof companies[number]["contacts"]) => {
    setCompanies((current) => current.map((company) => company.id === companyId ? { ...company, contacts: nextContacts } : company))
  }

  const updateCompanyMethods = async (companyId: string, methods: CompanyContactMethod[]) => {
    const company = companies.find((item) => item.id === companyId)
    if (!company) throw new Error("Компания не найдена")
    if (company.isDemo) {
      setCompanies((current) => current.map((item) => item.id === companyId ? { ...item, contactMethods: methods } : item))
      return
    }
    const saved = await saveCompanyContactMethods(company.legalName, methods)
    setCompanies((current) => current.map((item) => item.id === companyId
      ? { ...item, databaseId: saved.id, contactMethods: saved.contactMethods }
      : item))
  }

  return (
    <>
      {view === "companies" ? (
        <CompaniesTable
          companies={companies}
          onCompanySelect={(company) => setSelectedCompanyId(company.id)}
          onContactsChange={updateCompanyContacts}
          onCompanyMethodsChange={updateCompanyMethods}
          onSavedContact={onSavedContact}
          onRecordSelect={(type, record) => {
            if (type === "Лид" && record.originalLeadId) return onLeadSelect(record.originalLeadId)
            if (type === "Сделка") return onDealSelect(record.id)
            return false
          }}
        />
      ) : (
        <ContactsTable
          contacts={contacts}
          leads={leads}
          onContactSelect={(contact) => setSelectedContactKey(contact.key)}
          onCompanySelect={(companyId) => setSelectedCompanyId(companyId)}
        />
      )}
      <CompanyDetailsDialog company={selectedCompany} open={Boolean(selectedCompany)} onOpenChange={(open) => { if (!open) setSelectedCompanyId(null) }} />
      <ContactDetailsDialog
        contact={selectedContact}
        companies={companies}
        actions={actions}
        leads={leads}
        onLeadSelect={onLeadSelect}
        onCompanyOpen={(companyId) => { setSelectedContactKey(null); setSelectedCompanyId(companyId) }}
        open={Boolean(selectedContact)}
        onOpenChange={(open) => { if (!open) setSelectedContactKey(null) }}
      />
    </>
  )
}
