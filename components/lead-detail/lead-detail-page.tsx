"use client"

import { useMemo, useState, type ComponentProps } from "react"
import useSWR from "swr"
import { getLeadTasks, type LeadTaskRow } from "@/app/actions/lead-details"
import { saveCompanyContactMethods, type SavedCompany } from "@/app/actions/companies"
import type { SavedContact } from "@/app/actions/lead-records"
import type { Lead } from "@/components/lead-card"
import { LeadDetailHeader } from "@/components/lead-detail-header"
import { CompanyContactsDialog, CompanyDetailsDialog } from "@/components/company-registry-dialogs"
import { CommunicationsTab } from "@/components/lead-detail/communications-tab"
import { ContactsCard, CustomerCard } from "@/components/lead-detail/customer-cards"
import { HistoryTab, KpVersionsTab } from "@/components/lead-detail/kp-history-tabs"
import { AmountCard, ObjectCard, ServiceCard } from "@/components/lead-detail/object-cards"
import { DocumentsCard, ParticipantsCard } from "@/components/lead-detail/people-docs-cards"
import { TasksTab } from "@/components/lead-detail/tasks-tab"
import { TaskCreateDialog } from "@/components/lead-detail/task-create-dialog"
import { QualificationTaskDialog } from "@/components/lead-detail/qualification-task-dialog"
import type { QualificationResult, QualificationTask, RelatedTask } from "@/lib/qualification-task"
import { useLeadSave, type SaveLead } from "@/components/lead-detail/use-lead-save"
import { applyContactLinks, buildCompanyViewModels, type CompanyViewModel, type RegistryContact } from "@/lib/company-registry-data"
import { useContactLinks } from "@/components/contacts/use-contact-links"
import type { ContactLink } from "@/lib/contact-links"
import type { CompanyContactMethod } from "@/lib/db/schema"
import { cn } from "@/lib/utils"
import "@/components/lead-detail/lead-detail.css"

const tabs = [
  ["info", "Основная информация"],
  ["tasks", "Задачи"],
  ["communications", "Коммуникации"],
  ["kp", "Версии КП"],
  ["history", "История действий"],
] as const
type TabId = (typeof tabs)[number][0]

type ContactsMode = "add" | "edit" | null

function Overview({
  lead,
  leads,
  savedContacts,
  savedCompanies,
  save,
  onSavedContact,
  initialContactLinks,
}: {
  lead: Lead
  leads: Lead[]
  savedContacts: SavedContact[]
  savedCompanies: SavedCompany[]
  save: SaveLead
  onSavedContact?: (contact: SavedContact) => void
  initialContactLinks?: ContactLink[]
}) {
  const name = lead.company.trim()
  const allCompanies = useMemo(
    () => buildCompanyViewModels(leads, savedContacts, [], [], savedCompanies),
    [leads, savedContacts, savedCompanies],
  )
  const initialCompany = useMemo<CompanyViewModel>(() => {
    const found = allCompanies.find((item) => item.legalName === name)
    return found ?? { id: `source-company-${encodeURIComponent(name)}`, legalName: name, contactMethods: [], contacts: [], inactiveContacts: [], leads: [], deals: [], isDemo: false }
    // The company is rebuilt only when the lead's company changes; later edits live in local state below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lead.company])
  const [localCompany, setCompany] = useState(initialCompany)
  const { links, actions } = useContactLinks(initialContactLinks)
  const linkedCompanies = useMemo(() => {
    const base = allCompanies.some((item) => item.legalName === name)
      ? allCompanies.map((item) => item.legalName === name ? localCompany : item)
      : [...allCompanies, localCompany]
    return applyContactLinks(base, links)
  }, [allCompanies, localCompany, links, name])
  const company = linkedCompanies.find((item) => item.legalName === name) ?? localCompany
  const [requisitesOpen, setRequisitesOpen] = useState(false)
  const [contactsMode, setContactsMode] = useState<ContactsMode>(null)

  const updateMethods = async (methods: CompanyContactMethod[]) => {
    const saved = await saveCompanyContactMethods(company.legalName, methods)
    setCompany((current) => ({ ...current, databaseId: saved.id, contactMethods: saved.contactMethods }))
    await save({ notes: ["Изменены контакты организации"] })
  }

  const updateContacts = (contacts: RegistryContact[]) => {
    setCompany((current) => ({ ...current, contacts }))
    void save({ notes: ["Изменены контакты заказчика"] })
  }

  return (
    <div className="ld-overview">
      <div className="ld-row ld-row-2">
        <CustomerCard lead={lead} company={company} onRequisites={() => setRequisitesOpen(true)} onOrganizationContacts={() => setContactsMode("edit")} />
        <ContactsCard
          company={company}
          companies={linkedCompanies}
          actions={actions}
          onAdd={() => setContactsMode("add")}
          onEdit={() => setContactsMode("edit")}
        />
      </div>
      <div className="ld-row ld-row-3">
        <ServiceCard lead={lead} save={save} />
        <ObjectCard lead={lead} save={save} />
        <AmountCard lead={lead} save={save} />
      </div>
      <ParticipantsCard lead={lead} save={save} />
      <DocumentsCard lead={lead} save={save} />
      <CompanyDetailsDialog company={company} open={requisitesOpen} onOpenChange={setRequisitesOpen} />
      <CompanyContactsDialog
        key={contactsMode ?? "closed"}
        company={company}
        open={contactsMode !== null}
        startWithNewContact={contactsMode === "add"}
        onOpenChange={(open) => { if (!open) setContactsMode(null) }}
        onContactsChange={updateContacts}
        onCompanyMethodsChange={updateMethods}
        onSavedContact={onSavedContact}
      />
    </div>
  )
}

export function LeadDetailPage({
  lead,
  leads,
  stages,
  savedContacts,
  savedCompanies,
  onStageChange,
  onLeadUpdated,
  onBack,
  onSavedContact,
  systemTask,
  onSystemTaskChange,
  onSystemLeadChange,
  onSystemTaskComplete,
  relatedTasks = [],
  openSystemTaskOnMount = false,
  initialContactLinks,
}: {
  initialContactLinks?: ContactLink[]
  lead: Lead
  leads: Lead[]
  stages: ComponentProps<typeof LeadDetailHeader>["stages"]
  savedContacts: SavedContact[]
  savedCompanies: SavedCompany[]
  onStageChange: ComponentProps<typeof LeadDetailHeader>["onStageChange"]
  onLeadUpdated: (lead: Lead) => void
  onBack: () => void
  onSavedContact?: (contact: SavedContact) => void
  systemTask?: QualificationTask
  onSystemTaskChange: (leadId: string, patch: Partial<QualificationTask>) => void
  onSystemLeadChange: (leadId: string, patch: Partial<Lead>) => void
  onSystemTaskComplete: (leadId: string, result: QualificationResult) => void
  relatedTasks?: RelatedTask[]
  openSystemTaskOnMount?: boolean
}) {
  const [qualificationOpen, setQualificationOpen] = useState(openSystemTaskOnMount)
  const [tab, setTab] = useState<TabId>(openSystemTaskOnMount ? "tasks" : "info")
  const [taskDialog, setTaskDialog] = useState<{ communicationId?: string; draft?: LeadTaskRow } | null>(null)
  const [focusTask, setFocusTask] = useState<number>()
  const [focusCommunication, setFocusCommunication] = useState<string>()
  const save = useLeadSave(lead, onLeadUpdated)
  const { data: tasks, error, isLoading, mutate } = useSWR(lead.id.startsWith("INT-") ? null : ["lead-tasks", lead.id], ([, id]) => getLeadTasks(id as string))
  const details = lead.details ?? {}
  const taskList = tasks ?? []
  const taskCount = taskList.length + relatedTasks.length + (systemTask ? 1 : 0)
  const contactNames = useMemo(() => {
    const company = buildCompanyViewModels(leads, savedContacts, [], [], savedCompanies).find((item) => item.legalName === lead.company.trim())
    return [...new Set([lead.contact, ...(company?.contacts.map((contact) => contact.name) ?? [])].filter(Boolean))]
  }, [lead.company, lead.contact, leads, savedCompanies, savedContacts])

  const openCommunication = (id: string) => { setFocusCommunication(id); setTab("communications") }
  const openTask = (id: number) => { setFocusTask(id); setTab("tasks") }

  return (
    <div className="detail-shell ld-shell">
      <LeadDetailHeader lead={lead} stages={stages} onBack={onBack} onStageChange={onStageChange} onLeadUpdated={onLeadUpdated} />
      <nav className="ld-tabs" aria-label="Разделы лида">
        <div role="tablist">
          {tabs.map(([id, label]) => (
            <button key={id} type="button" role="tab" id={`ld-tab-${id}`} aria-selected={tab === id} aria-controls="ld-panel" className={cn(tab === id && "is-active")} onClick={() => setTab(id)}>
              {label}
              {id === "tasks" && taskCount > 0 && <span className="ld-count">{taskCount}</span>}
            </button>
          ))}
        </div>
      </nav>
      <div id="ld-panel" role="tabpanel" aria-labelledby={`ld-tab-${tab}`} className="ld-panel">
        {tab === "info" && <Overview key={lead.company} lead={lead} leads={leads} savedContacts={savedContacts} savedCompanies={savedCompanies} save={save} onSavedContact={onSavedContact} initialContactLinks={initialContactLinks} />}
        {tab === "tasks" && <TasksTab lead={lead} tasks={taskList} loading={isLoading} failed={Boolean(error)} save={save} focusId={focusTask} onCreate={() => setTaskDialog({})} onOpenDraft={(draft) => setTaskDialog({ draft })} onOpenCommunication={openCommunication} systemTask={systemTask} relatedTasks={relatedTasks} onOpenSystemTask={() => setQualificationOpen(true)} />}
        {tab === "communications" && <CommunicationsTab communications={details.communications ?? []} tasks={taskList} contactNames={contactNames} save={save} focusId={focusCommunication} onCreateTask={(communicationId) => setTaskDialog({ communicationId })} onOpenTask={openTask} />}
        {tab === "kp" && <KpVersionsTab versions={details.kpVersions ?? []} save={save} />}
        {tab === "history" && <HistoryTab history={details.history ?? []} />}
      </div>
      {systemTask && <QualificationTaskDialog open={qualificationOpen} lead={lead} task={systemTask} onOpenChange={setQualificationOpen} onTaskChange={(patch) => onSystemTaskChange(lead.id, patch)} onLeadChange={(patch) => onSystemLeadChange(lead.id, patch)} onComplete={(result) => onSystemTaskComplete(lead.id, result)} onAddRelatedTask={() => setTaskDialog({})} />}
      {taskDialog && (
        <TaskCreateDialog
          key={`${lead.id}-${taskDialog.draft?.id ?? taskDialog.communicationId ?? "new"}`}
          lead={lead}
          open
          draft={taskDialog.draft}
          initialCommunicationId={taskDialog.communicationId}
          onOpenChange={(open) => { if (!open) setTaskDialog(null) }}
          onLeadUpdated={onLeadUpdated}
          onCreated={() => { void mutate() }}
        />
      )}
    </div>
  )
}
