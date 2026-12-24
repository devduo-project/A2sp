"use client"

import { Fragment, createElement, useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react"
import { toast } from "sonner"
import {
  Archive, ArrowLeft, ArrowUpDown, Bell, CalendarCheck, CalendarDays, Check, CheckCircle2, ChevronDown, ChevronRight,
  CircleHelp, ClipboardList, Clock3, ChevronUp, FileText, FolderKanban, Mail,
  Menu, MessageSquare, Paperclip, Pencil, Phone, Plus, Search, Settings, Settings2, Table2,
  SlidersHorizontal, Sun, Target, Users, X
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Progress } from "@/components/ui/progress"
import { Empty, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { cn } from "@/lib/utils"
import { LeadCard, type Lead } from "@/components/lead-card"
import { LeadDetailHeader } from "@/components/lead-detail-header"
import { LeadActionDialogs } from "@/components/lead-action-dialogs"
import { NewLeadDialog } from "@/components/new-lead-dialog"
import { LeadCardSettingsDialog } from "@/components/lead-card-settings-dialog"
import { defaultLeadCardConfig, type LeadCardConfig } from "@/lib/lead-card-config"
import { getLeadCardConfig } from "@/app/actions/leads"
import { copyLeadLink, type QuickActionType } from "@/components/lead-quick-actions"
import { duplicateLead } from "@/app/actions/leads"
import type { SavedContact } from "@/app/actions/lead-records"
import type { SavedCompany } from "@/app/actions/companies"
import { FloatingNavbar, type FloatingNavbarItem } from "@/components/floating-navbar"
import { muslim } from "@/lib/employees"
import { deals } from "@/lib/deals"
import { leadServices } from "@/lib/lead-services"
import { leadStages, leadStageColors, type LeadStage } from "@/lib/lead-stages"
import { moveLead } from "@/app/actions/leads"
import { LeadFilterBar, LeadsEmptyState, buildLeadFilterOptions, countActiveFilters, emptyLeadFilters, matchesLeadFilters, type LeadFilterState } from "@/components/lead-filters"
import { CompanyRegistry } from "@/components/company-registry"
import type { ContactLink } from "@/lib/contact-links"
import { LeadDetailPage } from "@/components/lead-detail/lead-detail-page"
import { TasksPage } from "@/components/tasks/tasks-page"
import { CalendarPage } from "@/components/calendar/calendar-page"
import { PlanningPage } from "@/components/planning/planning-page"
import { OrgPage } from "@/components/org/org-page"
import type { OrgAccess, OrgSnapshot } from "@/lib/org/types"
import { createDp4Task, createQualificationTask, dp4Action, dp4TaskTitle, resolveLeadStage, type QualificationResult, type QualificationTask, type QualificationTaskMap, type RelatedTaskMap } from "@/lib/qualification-task"
import { historyEntry } from "@/lib/lead-details"

const stages = leadStages
const rubleFormatter = new Intl.NumberFormat("ru-RU")
const dateFormatter = new Intl.DateTimeFormat("ru-RU")
const QUALIFICATION_DEMO_STORAGE_KEY = "a2sp-qualification-demo-v1"

function mergeDemoLead(lead: Lead, patch: Partial<Lead>): Lead {
  return { ...lead, ...patch, ...(patch.details ? { details: { ...(lead.details ?? {}), ...patch.details } } : {}) }
}
function parseLeadAmount(value: string): number | null {
  const cleaned = value.trim().replace(/[^\d.,+-]/g, "")
  if (!cleaned) return null
  const comma = cleaned.lastIndexOf(",")
  const dot = cleaned.lastIndexOf(".")
  const decimalIndex = Math.max(comma, dot)
  const decimalDigits = decimalIndex >= 0 ? cleaned.length - decimalIndex - 1 : 0
  const hasDecimal = decimalIndex >= 0 && decimalDigits > 0 && decimalDigits <= 2
  const normalized = hasDecimal
    ? `${cleaned.slice(0, decimalIndex).replace(/[.,]/g, "")}.${cleaned.slice(decimalIndex + 1).replace(/[.,]/g, "")}`
    : cleaned.replace(/[.,]/g, "")
  const amount = Number(normalized)
  return Number.isFinite(amount) ? amount : null
}
function parseCreationDate(value: string | Date | undefined): number | null {
  if (value instanceof Date) return Number.isFinite(value.getTime()) ? value.getTime() : null
  if (!value?.trim()) return null
  const text = value.trim()
  if (/^\d{10}$/.test(text)) return Number(text) * 1000
  if (/^\d{13}$/.test(text)) return Number(text)
  const localized = text.match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/)
  if (localized) {
    const [, day, month, year, hour = "0", minute = "0", second = "0"] = localized
    const date = new Date(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute), Number(second))
    if (date.getFullYear() !== Number(year) || date.getMonth() !== Number(month) - 1 || date.getDate() !== Number(day)) return null
    return date.getTime()
  }
  const timestamp = Date.parse(text)
  return Number.isFinite(timestamp) ? timestamp : null
}
function formatLeadAmount(value: string) {
  const amount = parseLeadAmount(value)
  return amount === null ? value : `${rubleFormatter.format(amount)} ₽`
}
function totalLeadValue(items: Lead[]) {
  return items.reduce((total, lead) => {
    const digits = typeof lead.value === "string" ? lead.value.replace(/[^\d]/g, "") : ""
    if (!digits) return total
    try {
      return total + BigInt(digits)
    } catch {
      return total
    }
  }, BigInt(0))
}
function collectSearchText(value: unknown): string {
  if (value == null) return ""
  if (typeof value === "object") return Object.values(value).map(collectSearchText).join(" ")
  return String(value)
}

function matchesSearch(record: unknown, terms: string[]) {
  if (terms.length === 0) return true
  const haystack = collectSearchText(record).toLowerCase()
  return terms.every(term => haystack.includes(term))
}

const navItems: FloatingNavbarItem[] = [{ label: "Лиды", value: "leads" }, { label: "Сделки", value: "deals" }, { label: "Контакты", value: "contacts" }, { label: "Компании", value: "companies" }]
const production = ["Подготовка работ", "Полевые работы", "Камеральные работы", "Согласование результата", "Закрывающие документы", "Ожидание финальной оплаты", "Завершена"]

function IconButton({ label, children, onClick }: { label: string; children: React.ReactNode; onClick?: () => void }) { return <Button aria-label={label} title={label} variant="ghost" size="icon" onClick={onClick}>{children}</Button> }
function SectionLabel({ children }: { children: React.ReactNode }) { return <p className="section-label">{children}</p> }
function Field({ label, value, children }: { label: string; value?: string; children?: React.ReactNode }) { return <div className="field"><span>{label}</span>{children ?? <strong>{value}</strong>}</div> }


type DropTarget = { stage: string; beforeId: string | null }
type LeadSortKey = "createdAt" | "company" | "object" | "request" | "direction" | "stage" | "owner" | "value"
type LeadSortState = { key: LeadSortKey; direction: "asc" | "desc" }

const leadSortOptions: { key: LeadSortKey; label: string; ascendingLabel: string; descendingLabel: string; defaultDirection: LeadSortState["direction"] }[] = [
  { key: "createdAt", label: "Дата создания", ascendingLabel: "Сначала старые", descendingLabel: "Сначала новые", defaultDirection: "desc" },
  { key: "company", label: "Заказчик", ascendingLabel: "А–Я", descendingLabel: "Я–А", defaultDirection: "asc" },
  { key: "object", label: "Объект", ascendingLabel: "А–Я", descendingLabel: "Я–А", defaultDirection: "asc" },
  { key: "request", label: "Услуга", ascendingLabel: "А–Я", descendingLabel: "Я–А", defaultDirection: "asc" },
  { key: "direction", label: "Направление", ascendingLabel: "А–Я", descendingLabel: "Я–А", defaultDirection: "asc" },
  { key: "stage", label: "Стадия", ascendingLabel: "А–Я", descendingLabel: "Я–А", defaultDirection: "asc" },
  { key: "owner", label: "Ответственный", ascendingLabel: "А–Я", descendingLabel: "Я–А", defaultDirection: "asc" },
  { key: "value", label: "Сумма", ascendingLabel: "От меньшей к большей", descendingLabel: "От большей к меньшей", defaultDirection: "desc" },
]

function compareLeads(a: Lead, b: Lead, sort: LeadSortState) {
  if (sort.key === "createdAt") {
    const aDate = parseCreationDate(a.createdAt)
    const bDate = parseCreationDate(b.createdAt)
    if (aDate === null || bDate === null) return aDate === bDate ? 0 : aDate === null ? 1 : -1
    return sort.direction === "asc" ? aDate - bDate : bDate - aDate
  }
  let result = 0
  if (sort.key === "company") result = a.company.localeCompare(b.company, "ru", { sensitivity: "base" })
  if (sort.key === "object") result = (a.objectName ?? "").localeCompare(b.objectName ?? "", "ru", { sensitivity: "base" })
  if (sort.key === "request") result = a.request.localeCompare(b.request, "ru", { sensitivity: "base" })
  if (sort.key === "value") result = (parseLeadAmount(a.value) ?? 0) - (parseLeadAmount(b.value) ?? 0)
  if (sort.key === "direction") result = (a.direction ?? "А2-СП").localeCompare(b.direction ?? "А2-СП", "ru", { sensitivity: "base" })
  if (sort.key === "stage") result = a.stage.localeCompare(b.stage, "ru", { sensitivity: "base" })
  if (sort.key === "owner") result = a.owner.localeCompare(b.owner, "ru", { sensitivity: "base" })
  return sort.direction === "asc" ? result : -result
}

function LeadSortControl({ sort, onSelect }: { sort: LeadSortState; onSelect: (key: LeadSortKey) => void }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="lead-sort-control">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button type="button" className="lead-sort-trigger" aria-label="Сортировать по" title="Сортировать по">
            <ArrowUpDown aria-hidden="true" />
          </button>
        </PopoverTrigger>
        <PopoverContent align="end" sideOffset={8} className="lead-sort-popover">
          <div className="lead-sort-title">Сортировать по</div>
          <div className="lead-sort-options">
            {leadSortOptions.map((option) => {
              const isActive = sort.key === option.key
              const direction = isActive ? sort.direction : option.defaultDirection
              return (
                <button
                  key={option.key}
                  type="button"
                  className="lead-sort-option"
                  aria-pressed={isActive}
                  onClick={() => { onSelect(option.key); setOpen(false) }}
                >
                  <span className="lead-sort-option-label">{option.label}</span>
                  <span className="lead-sort-option-direction">{direction === "asc" ? option.ascendingLabel : option.descendingLabel}</span>
                  <span className="lead-sort-option-check" aria-hidden="true">{isActive && <Check />}</span>
                </button>
              )
            })}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  )
}

export function CRMDashboard({ initialLeads, initialContacts = [], initialCompanies = [], initialContactLinks = [], initialOrg = null, initialLeadId }: { initialLeads: Lead[]; initialContacts?: SavedContact[]; initialCompanies?: SavedCompany[]; initialContactLinks?: ContactLink[]; initialOrg?: { snapshot: OrgSnapshot; access: OrgAccess } | null; initialLeadId?: string }) {
  const [leads, setLeads] = useState(initialLeads)
  const [qualificationTasks, setQualificationTasks] = useState<QualificationTaskMap>({})
  const [qualificationLeadOverrides, setQualificationLeadOverrides] = useState<Record<string, Partial<Lead>>>({})
  const [relatedTasks, setRelatedTasks] = useState<RelatedTaskMap>({})
  const [integrationDemoLeads, setIntegrationDemoLeads] = useState<Lead[]>([])
  const [qualificationDemoLoaded, setQualificationDemoLoaded] = useState(false)
  const [openQualificationLead, setOpenQualificationLead] = useState<string | null>(null)
  const [newLeadOpen, setNewLeadOpen] = useState(false); const [tooltipStage, setTooltipStage] = useState<LeadStage | null>(null); const [savedContacts, setSavedContacts] = useState(initialContacts); const [cardSettingsOpen, setCardSettingsOpen] = useState(false); const [cardConfig, setCardConfig] = useState<LeadCardConfig>(defaultLeadCardConfig)
  const [quickAction, setQuickAction] = useState<{ type: Exclude<QuickActionType, "link" | "duplicate">; leadId: string } | null>(null)
  const quickLead = quickAction ? leads.find((lead) => lead.id === quickAction.leadId) ?? null : null
  const handleQuickAction = async (type: QuickActionType, lead: Lead) => {
    if (type === "link") {
      if (await copyLeadLink(lead.id)) toast.success("Ссылка на лид скопирована")
      else toast.error("Не удалось скопировать ссылку")
      return
    }
    if (type === "duplicate") {
      try {
        const copy = await duplicateLead(lead.id)
        setLeads((current) => [...current, copy])
        toast.success(`Создан дубликат лида ${copy.id}`)
      } catch (error) {
        toast.error(error instanceof Error && error.message ? error.message : "Не удалось дублировать лид")
      }
      return
    }
    setQuickAction({ type, leadId: lead.id })
  }
  const replaceLead = (updated: Lead) => setLeads((current) => current.map((lead) => (lead.id === updated.id ? updated : lead)))
  const [filters, setFilters] = useState<LeadFilterState>(emptyLeadFilters)
  const [leadSort, setLeadSort] = useState<LeadSortState>({ key: "createdAt", direction: "desc" })
  const selectLeadSort = (key: LeadSortKey) => setLeadSort((current) => current.key === key
    ? { key, direction: current.direction === "asc" ? "desc" : "asc" }
    : { key, direction: leadSortOptions.find((option) => option.key === key)?.defaultDirection ?? "asc" })
  const [draggedId, setDraggedId] = useState<string | null>(null)
  const [dropTarget, setDropTarget] = useState<DropTarget | null>(null)
  const [, startMove] = useTransition()
  useEffect(() => {
    try {
      const stored = localStorage.getItem(QUALIFICATION_DEMO_STORAGE_KEY)
      if (stored) {
        const saved = JSON.parse(stored) as { tasks?: QualificationTaskMap; leadOverrides?: Record<string, Partial<Lead>>; integrationDemoLeads?: Lead[]; relatedTasks?: RelatedTaskMap }
        const overrides = saved.leadOverrides ?? {}
        const demoLeads = saved.integrationDemoLeads ?? []
        setQualificationTasks(saved.tasks ?? {})
        setRelatedTasks(saved.relatedTasks ?? {})
        setQualificationLeadOverrides(overrides)
        setIntegrationDemoLeads(demoLeads)
        setLeads((current) => {
          const updated = current.map((lead) => mergeDemoLead(lead, overrides[lead.id] ?? {}))
          const known = new Set(updated.map((lead) => lead.id))
          return [...demoLeads.filter((lead) => !known.has(lead.id)).map((lead) => mergeDemoLead(lead, overrides[lead.id] ?? {})), ...updated]
        })
        setSelectedLead((current) => current ? mergeDemoLead(current, overrides[current.id] ?? {}) : current)
      }
    } catch {
      localStorage.removeItem(QUALIFICATION_DEMO_STORAGE_KEY)
    } finally {
      setQualificationDemoLoaded(true)
    }
  }, [])
  useEffect(() => {
    if (!qualificationDemoLoaded) return
    localStorage.setItem(QUALIFICATION_DEMO_STORAGE_KEY, JSON.stringify({ tasks: qualificationTasks, leadOverrides: qualificationLeadOverrides, integrationDemoLeads, relatedTasks }))
  }, [qualificationDemoLoaded, qualificationTasks, qualificationLeadOverrides, integrationDemoLeads, relatedTasks])
  useEffect(() => { getLeadCardConfig().then(setCardConfig).catch(() => undefined) }, []); const [collapsed, setCollapsed] = useState(false); const [otherOpen, setOtherOpen] = useState(false); const [section, setSection] = useState("leads"); const [orgSnapshot, setOrgSnapshot] = useState<OrgSnapshot | null>(initialOrg?.snapshot ?? null); const [taskUnitId, setTaskUnitId] = useState<number | null>(null); const openTasksForUnit = useCallback((unitId: number) => { setTaskUnitId(unitId); setSection("tasks") }, []); const clearTaskUnit = useCallback(() => setTaskUnitId(null), []); const [taskOpenId, setTaskOpenId] = useState<number | null>(null); const openTaskById = useCallback((taskId: number) => { setTaskOpenId(taskId); setSection("tasks") }, []); const clearTaskOpen = useCallback(() => setTaskOpenId(null), []); const [viewMode, setViewMode] = useState<"grid" | "list">("grid"); const [tab, setTab] = useState<"leads" | "deals" | "contacts" | "companies">("leads"); const [selectedLead, setSelectedLead] = useState<Lead | null>(() => initialLeads.find((lead) => lead.id === initialLeadId) ?? null); const [selectedDeal, setSelectedDeal] = useState<typeof deals[number] | null>(null); const [leadTab, setLeadTab] = useState("Краткий обзор"); const [dealTab, setDealTab] = useState("Обзор"); const [search, setSearch] = useState(""); const [taskOpen, setTaskOpen] = useState(false); const [taskName, setTaskName] = useState(""); const [otherRequest, setOtherRequest] = useState(false); const [stage, setStage] = useState(() => initialLeads.find((lead) => lead.id === initialLeadId)?.stage ?? "Новый лид"); const [openStage, setOpenStage] = useState<number | null>(1)
  const workspaceRef = useRef<HTMLElement>(null)
  const searchTerms = useMemo(() => search.trim().toLowerCase().split(/\s+/).filter(Boolean), [search])
  const filterOptions = useMemo(() => buildLeadFilterOptions(leads, stages), [leads])
  const activeFilterCount = countActiveFilters(filters)
  const filtered = useMemo(() => leads.filter(l => matchesLeadFilters(l, filters) && matchesSearch({ ...l, direction: l.direction ?? "А2-СП" }, searchTerms)), [leads, filters, searchTerms])
  const resetLeadFilters = () => { setFilters(emptyLeadFilters); setSearch("") }
  const filteredDeals = useMemo(() => deals.filter(d => matchesSearch(d, searchTerms)), [searchTerms])
  const endDrag = () => { setDraggedId(null); setDropTarget(null) }
  const handleColumnDragOver = (event: React.DragEvent<HTMLElement>, stageName: string) => {
    if (!draggedId) return
    event.preventDefault()
    event.dataTransfer.dropEffect = "move"
    const cards = [...event.currentTarget.querySelectorAll<HTMLElement>("[data-lead-id]")].filter(card => card.dataset.leadId !== draggedId)
    const before = cards.find(card => { const rect = card.getBoundingClientRect(); return event.clientY < rect.top + rect.height / 2 })
    const beforeId = before?.dataset.leadId ?? null
    if (dropTarget?.stage !== stageName || dropTarget.beforeId !== beforeId) setDropTarget({ stage: stageName, beforeId })
  }
  const handleColumnDragLeave = (event: React.DragEvent<HTMLElement>, stageName: string) => {
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return
    setDropTarget(current => current?.stage === stageName ? null : current)
  }
  const handleColumnDrop = (event: React.DragEvent<HTMLElement>, stageName: string) => {
    event.preventDefault()
    const id = draggedId
    const target = dropTarget
    endDrag()
    const moved = leads.find(l => l.id === id)
    if (!id || !moved || target?.stage !== stageName) return
    const column = leads.filter(l => l.stage === stageName && l.id !== id)
    const beforeIndex = target.beforeId ? column.findIndex(l => l.id === target.beforeId) : -1
    const nextColumn = [...column]
    nextColumn.splice(beforeIndex < 0 ? column.length : beforeIndex, 0, { ...moved, stage: stageName, ...(moved.stage !== stageName ? { stageEnteredAt: new Date().toISOString(), days: 0 } : {}) })
    const nextIds = nextColumn.map(l => l.id)
    const currentIds = leads.filter(l => l.stage === stageName).map(l => l.id)
    if (moved.stage === stageName && nextIds.join() === currentIds.join()) return
    const previous = leads
    setLeads([...leads.filter(l => l.stage !== stageName && l.id !== id), ...nextColumn])
    startMove(async () => {
      try {
        await moveLead(id, stageName, nextIds)
        if (moved.stage !== stageName) toast.success("Лид перемещён", { description: `${moved.company} → ${stageName}` })
      } catch {
        setLeads(previous)
        toast.error("Не удалось сохранить перемещение", { description: "Лид возвращён на прежнее место" })
      }
    })
  }
  const createTask = () => { if (!taskName.trim()) return; setTaskOpen(false); setTaskName(""); toast.success("Задача создана", { description: "Задача добавлена в список текущего лида" }) }
  const updateSharedLead = (leadId: string, patch: Partial<Lead>) => {
    setLeads((current) => current.map((lead) => lead.id === leadId ? mergeDemoLead(lead, patch) : lead))
    setSelectedLead((current) => current?.id === leadId ? mergeDemoLead(current, patch) : current)
    if (patch.stage && selectedLead?.id === leadId) setStage(patch.stage)
    setQualificationLeadOverrides((current) => {
      const previous = current[leadId] ?? {}
      return { ...current, [leadId]: { ...previous, ...patch, ...(patch.details ? { details: { ...(previous.details ?? {}), ...patch.details } } : {}) } }
    })
  }
  const createSystemTaskForLead = (lead: Lead) => {
    if (lead.stage !== "Новый лид" || qualificationTasks[lead.id]) return
    setQualificationTasks((current) => current[lead.id] ? current : { ...current, [lead.id]: createQualificationTask(lead.id) })
    const details = lead.details ?? {}
    updateSharedLead(lead.id, { details: { ...details, history: [...(details.history ?? []), historyEntry("Создана системная задача «Предварительная квалификация запроса»")] } })
  }
  const updateSystemTask = (leadId: string, patch: Partial<QualificationTask>) => {
    setQualificationTasks((current) => current[leadId] ? { ...current, [leadId]: { ...current[leadId], ...patch } } : current)
  }
  const completeSystemTask = (leadId: string, { qualification, nextAction }: QualificationResult) => {
    const task = qualificationTasks[leadId]
    if (!task || task.status === "Выполнена") return
    const now = new Date().toISOString()
    const current = leads.find((lead) => lead.id === leadId)
    const stageName = resolveLeadStage(qualification, current?.quoteStatus)
    const stageChanged = Boolean(current) && current?.stage !== stageName
    const entries = [historyEntry("Задача квалификации завершена")]
    if (stageChanged) entries.push(historyEntry("Изменён этап лида", current?.stage, stageName))
    updateSystemTask(leadId, { status: "Выполнена", completedAt: now })
    if (nextAction === dp4Action) {
      setRelatedTasks((all) => {
        const list = all[leadId] ?? []
        return list.some((item) => item.sourceTaskId === task.id) ? all : { ...all, [leadId]: [...list, createDp4Task(leadId, task.id)] }
      })
      entries.push(historyEntry(`Создана задача «${dp4TaskTitle}»`))
    }
    updateSharedLead(leadId, {
      ...(stageChanged ? { stage: stageName, days: 0, stageEnteredAt: now } : {}),
      details: { ...(current?.details ?? {}), history: [...(current?.details?.history ?? []), ...entries] },
    })
  }
  const openQualificationTask = (leadId: string) => {
    const lead = leads.find((item) => item.id === leadId)
    if (!lead) return
    setSelectedLead(lead)
    setStage(lead.stage)
    setOpenQualificationLead(leadId)
  }
  const openLeadFromTasks = (leadId: string) => {
    const lead = leads.find((item) => item.id === leadId)
    if (!lead) return
    setSelectedLead(lead)
    setStage(lead.stage)
  }
  const openDealFromTasks = (dealId: string) => {
    const deal = deals.find((item) => item.id === dealId)
    if (deal) setSelectedDeal(deal)
  }
  const simulateIntegrationLead = () => {
    const createdAt = new Date().toISOString()
    const demoLead: Lead = {
      id: `INT-${Date.now()}`,
      company: "Демонстрационный лид из интеграции",
      contact: "Контакт заказчика",
      role: "",
      phone: "",
      city: "",
      objectName: "Объект интеграции",
      request: leadServices[1],
      source: "Интеграция",
      owner: muslim,
      value: "",
      next: "",
      days: 0,
      stageEnteredAt: createdAt,
      stage: "Новый лид",
      createdAt,
    }
    setIntegrationDemoLeads((current) => [demoLead, ...current])
    setLeads((current) => [demoLead, ...current])
    createSystemTaskForLead(demoLead)
    toast.success("Интеграционный лид создан", { description: "Системная задача квалификации добавлена автоматически" })
  }
  const handleLeadUpdated = (updated: Lead) => {
    updateSharedLead(updated.id, updated)
  }
  const changeLeadStage = async (target: string) => {
    const current = selectedLead
    if (!current || target === stage) return
    const orderedIds = [...leads.filter((l) => l.stage === target && l.id !== current.id).map((l) => l.id), current.id]
    const { stageEnteredAt } = await moveLead(current.id, target, orderedIds)
    const updated: Lead = { ...current, stage: target, days: 0, ...(stageEnteredAt ? { stageEnteredAt } : {}) }
    setLeads((all) => [...all.filter((l) => l.id !== current.id), updated])
    setSelectedLead(updated)
    setStage(target)
  }
  if (selectedLead) return <LeadDetailPage lead={{ ...selectedLead, stage }} leads={leads} stages={stages} savedContacts={savedContacts} savedCompanies={initialCompanies} initialContactLinks={initialContactLinks} onStageChange={changeLeadStage} onLeadUpdated={handleLeadUpdated} onBack={() => { setSelectedLead(null); setOpenQualificationLead(null); window.history.replaceState(null, "", "/") }} onSavedContact={(contact) => setSavedContacts((current) => [contact, ...current.filter((item) => item.id !== contact.id)])} systemTask={qualificationTasks[selectedLead.id]} onSystemTaskChange={updateSystemTask} onSystemLeadChange={updateSharedLead} onSystemTaskComplete={completeSystemTask} relatedTasks={relatedTasks[selectedLead.id]} openSystemTaskOnMount={openQualificationLead === selectedLead.id} />
  if (selectedDeal) return <DealDetail deal={selectedDeal} tab={dealTab} setTab={setDealTab} onBack={() => setSelectedDeal(null)} openStage={openStage} setOpenStage={setOpenStage} />
  return <div className={cn("crm-shell", viewMode === "list" && "list-view", (tab === "contacts" || tab === "companies") && "registry-shell")}><NewLeadDialog open={newLeadOpen} onClose={() => setNewLeadOpen(false)} onCreated={(lead, contact) => { setLeads((current) => [lead, ...current]); createSystemTaskForLead(lead); if (contact) setSavedContacts((current) => [...current, contact]); setFilters(emptyLeadFilters); setSearch("") }} /><LeadCardSettingsDialog open={cardSettingsOpen} initialConfig={cardConfig} onClose={() => setCardSettingsOpen(false)} onSaved={setCardConfig} /><LeadActionDialogs lead={quickLead} action={quickAction?.type ?? null} onClose={() => setQuickAction(null)} onLeadUpdated={replaceLead} onContactCreated={(contact) => setSavedContacts((current) => [...current, contact])} /><aside className={cn("sidebar", collapsed && "sidebar-collapsed")}><div className="brand"><IconButton label="С������рнуть меню" onClick={() => setCollapsed(!collapsed)}><Menu /></IconButton>{!collapsed && <div className="brand-logo"><strong>А2-СП</strong><span>CRM</span></div>}</div><nav className={cn("nav-list", !otherOpen && "other-closed")}><p className="nav-group-label">Работа</p>{[[Sun, "СЕГОДНЯ", "today"], [FolderKanban, "Лиды и сделки", "leads"], [ClipboardList, "Задачи", "tasks"], [CalendarCheck, "Планирование", "planning"], [CalendarDays, "Календарь", "calendar"], [Target, "Рассылки", "mailings"], [Users, "Департаменты и сотрудники", "people"]].map(([I, label, key]) => <Button key={key as string} variant="ghost" className={cn("nav-item", section === key && "active")} onClick={() => setSection(key as string)}>{createElement(I as React.ElementType)}{!collapsed && String(label)}</Button>)}{!collapsed && <button className="nav-group-toggle" type="button" onClick={() => setOtherOpen(!otherOpen)} aria-expanded={otherOpen}><span>Другие разделы</span><ChevronDown className={cn("nav-toggle-icon", otherOpen && "is-open")} /></button>}{[[FileText, "Договоры", "contracts"], [Users, "Субподрядчики", "subcontractors"], [CircleHelp, "Справочник", "reference"], [Archive, "Выполнение", "execution"], [Target, "Аналитика", "analytics"], [Bell, "Уведомления", "notifications"]].map(([I, label, key]) => <Button key={key as string} variant="ghost" className={cn("nav-item other-section-item", section === key && "active")} onClick={() => setSection(key as string)}>{createElement(I as React.ElementType)}{!collapsed && String(label)}</Button>)}</nav>{!collapsed && <div className="sidebar-bottom"><Button variant="ghost" className="sidebar-settings" onClick={() => setSection("settings")}><Settings2 /> Настройки</Button></div>}</aside><main className={cn("workspace", (tab === "contacts" || tab === "companies") && "registry-workspace")} ref={workspaceRef}>{section === "leads" && <div className="floating-navbar-slot"><FloatingNavbar items={navItems} value={tab} onValueChange={(v) => setTab(v as typeof tab)} containerRef={workspaceRef} /></div>}<header className="topbar"><div className="top-actions">{section === "leads" && tab === "leads" && <><div className="view-toggle" role="group" aria-label="Вид списка"><button type="button" className={cn(viewMode === "grid" && "selected")} onClick={() => setViewMode("grid")} aria-pressed={viewMode === "grid"}>Стадии</button><button type="button" className={cn(viewMode === "list" && "selected")} onClick={() => setViewMode("list")} aria-pressed={viewMode === "list"}>Список</button></div><IconButton label="Настройки карточки" onClick={async () => { try { setCardConfig(await getLeadCardConfig()) } finally { setCardSettingsOpen(true) } }}><Settings /></IconButton></>}</div></header>{section === "leads" ? <>{tab !== "deals" && <div className="toolbar"><div className="toolbar-actions"><div className="search"><Search className="size-4" /><Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Поиск по лидам и сделкам" aria-label="Поиск по лидам и сделкам" /></div><Button onClick={() => setNewLeadOpen(true)}><Plus data-icon="inline-start" /> Новый лид</Button></div>{tab === "leads" && <LeadFilterBar options={filterOptions} value={filters} onChange={setFilters} trailingControl={<LeadSortControl sort={leadSort} onSelect={selectLeadSort} />} />}</div>}{tab === "leads" ? <>{filtered.length === 0 && (activeFilterCount > 0 || searchTerms.length > 0) && <LeadsEmptyState onReset={resetLeadFilters} />}{viewMode === "list" ? <UnifiedLeadTable leads={filtered} sort={leadSort} onSort={selectLeadSort} onSelect={(lead) => { setSelectedLead(lead); setStage(lead.stage) }} /> : <div className="pipeline">{stages.map(s => { const items = filtered.filter(l => l.stage === s).sort((a, b) => compareLeads(a, b, leadSort)); const isTarget = dropTarget?.stage === s; const indicator = <div className="drop-indicator" aria-hidden="true" />; return <section className={cn("pipeline-column", isTarget && "is-drop-target")} key={s} aria-label={s} style={{ "--stage-color": leadStageColors[s] } as React.CSSProperties} onDragOver={(e) => handleColumnDragOver(e, s)} onDragLeave={(e) => handleColumnDragLeave(e, s)} onDrop={(e) => handleColumnDrop(e, s)}><div className="column-heading"><Badge className="stage-count" variant="secondary">{items.length}</Badge><div><span className="column-stage-title" role="button" tabIndex={0} aria-expanded={tooltipStage === s} aria-describedby={`stage-total-${s}`} onMouseEnter={() => setTooltipStage(s)} onMouseLeave={() => setTooltipStage(null)} onFocus={() => setTooltipStage(s)} onBlur={() => setTooltipStage(null)} onClick={() => setTooltipStage((current) => current === s ? null : s)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setTooltipStage((current) => current === s ? null : s) } }}>{s}<span id={`stage-total-${s}`} className={cn("stage-total-tooltip", tooltipStage === s && "is-visible")} role="tooltip"><span>Общая сумма</span><strong>{rubleFormatter.format(totalLeadValue(items))} ₽</strong></span></span></div></div><div className="column-cards">{items.map(l => <Fragment key={l.id}>{isTarget && dropTarget.beforeId === l.id && indicator}<LeadCard cardConfig={cardConfig} lead={l} onQuickAction={handleQuickAction} onQuoteStatusChange={(status) => updateSharedLead(l.id, { quoteStatus: status })} savedContacts={savedContacts.filter((contact) => contact.leadId === l.id)} isDragging={draggedId === l.id} dragProps={{ draggable: true, onDragStart: (e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", l.id); setDraggedId(l.id) }, onDragEnd: endDrag }} onClick={() => { setSelectedLead(l); setStage(l.stage) }} /></Fragment>)}{isTarget && dropTarget.beforeId === null && indicator}{items.length === 0 && !isTarget && <div className="empty-column">Нет лидов</div>}</div></section> })}</div>} </> : tab === "deals" ? <Empty className="deals-placeholder"><EmptyHeader><EmptyTitle>Раздел в разработке</EmptyTitle></EmptyHeader></Empty> : <CompanyRegistry view={tab === "contacts" ? "contacts" : "companies"} leads={leads} savedContacts={savedContacts} savedCompanies={initialCompanies} onSavedContact={(contact) => setSavedContacts((current) => current.some((item) => item.id === contact.id) ? current.map((item) => item.id === contact.id ? contact : item) : [...current, contact])} deals={deals} onLeadSelect={(leadId) => { const lead = leads.find((item) => item.id === leadId); if (!lead) return false; setSelectedLead(lead); setStage(lead.stage); return true }} onDealSelect={(dealId) => { const deal = deals.find((item) => item.id === dealId); if (!deal) return false; setSelectedDeal(deal); setDealTab("Обзор"); return true }} />}</> : section === "tasks" ? <TasksPage orgSnapshot={orgSnapshot} initialUnitId={taskUnitId} onInitialUnitApplied={clearTaskUnit} initialTaskId={taskOpenId} onInitialTaskApplied={clearTaskOpen} leads={leads} systemTasks={qualificationTasks} onOpenLead={openLeadFromTasks} onOpenDeal={openDealFromTasks} onOpenSystemTask={openQualificationTask} onLeadUpdated={handleLeadUpdated} onSimulateIntegration={simulateIntegrationLead} /> : section === "calendar" ? <CalendarPage leads={leads} onOpenLead={openLeadFromTasks} onOpenDeal={openDealFromTasks} onLeadUpdated={handleLeadUpdated} /> : section === "people" ? <OrgPage initial={initialOrg} onOpenTasks={openTasksForUnit} onOpenTask={openTaskById} onSnapshotChange={setOrgSnapshot} /> : section === "planning" ? <PlanningPage /> : <div className="placeholder"><Archive className="size-8" /><h2>Раздел в разработке</h2><p>Здесь появится рабочая область «{section}».</p></div>}</main></div>
}

function UnifiedLeadTable({ leads, sort, onSort, onSelect }: { leads: Lead[]; sort: LeadSortState; onSort: (key: LeadSortKey) => void; onSelect: (lead: Lead) => void }) {
  const dateLabel = (lead: Lead) => {
    const timestamp = parseCreationDate(lead.createdAt)
    return timestamp === null ? "—" : dateFormatter.format(timestamp)
  }
  const sorted = useMemo(() => [...leads].sort((a, b) => {
    if (sort.key === "createdAt") {
      const aDate = parseCreationDate(a.createdAt)
      const bDate = parseCreationDate(b.createdAt)
      if (aDate === null || bDate === null) return aDate === bDate ? 0 : aDate === null ? 1 : -1
      return sort.direction === "asc" ? aDate - bDate : bDate - aDate
    }
    let result = 0
    if (sort.key === "company") result = a.company.localeCompare(b.company, "ru", { sensitivity: "base" })
    if (sort.key === "object") result = (a.objectName ?? "").localeCompare(b.objectName ?? "", "ru", { sensitivity: "base" })
    if (sort.key === "request") result = a.request.localeCompare(b.request, "ru", { sensitivity: "base" })
    if (sort.key === "value") result = (parseLeadAmount(a.value) ?? 0) - (parseLeadAmount(b.value) ?? 0)
    if (sort.key === "direction") result = (a.direction ?? "А2-СП").localeCompare(b.direction ?? "А2-СП", "ru", { sensitivity: "base" })
    if (sort.key === "stage") result = a.stage.localeCompare(b.stage, "ru", { sensitivity: "base" })
    if (sort.key === "owner") result = a.owner.localeCompare(b.owner, "ru", { sensitivity: "base" })
    return sort.direction === "asc" ? result : -result
  }), [leads, sort])
  const toggleSort = (key: LeadSortKey) => onSort(key)
  const columns = [["company", "Заказчик"], ["object", "Объект"], ["request", "Услуга"], ["createdAt", "Дата создания"], ["value", "Сумма"], ["direction", "Направление / Стадия"], ["owner", "Ответственный"]] as const
  const Arrow = ({ column }: { column: string }) => sort.key === column ? (sort.direction === "asc" ? <ChevronUp aria-label="По возрастанию" /> : <ChevronDown aria-label="По убыванию" />) : <ChevronDown className="table-sort-muted" aria-hidden="true" />
  return <div className="leads-table-shell"><div className="leads-table-scroll"><table className="leads-table"><caption className="sr-only">Единый список лидов</caption><thead><tr>{columns.map(([key, label]) => <th key={key} aria-sort={sort.key === key ? sort.direction === "asc" ? "ascending" : "descending" : "none"}><button type="button" className={cn(sort.key === key && "is-sorted")} onClick={() => toggleSort(key)}>{label}<Arrow column={key} /></button></th>)}</tr></thead><tbody>{sorted.map((lead) => <tr key={lead.id} onClick={() => onSelect(lead)} tabIndex={0} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onSelect(lead) } }}><td className="table-primary" title={lead.company}>{lead.company || "—"}</td><td title={lead.objectName || undefined}>{lead.objectName || "—"}</td><td>{lead.request || "—"}</td><td>{dateLabel(lead)}</td><td className="table-amount">{lead.value ? formatLeadAmount(lead.value) : "—"}</td><td><div className="table-direction-stage"><Badge className={cn("direction-chip", lead.direction === "ИП" ? "table-direction-ip" : lead.direction === "МГСУ" ? "table-direction-mgsu" : "table-direction-a2sp")}>{lead.direction ?? "А2-СП"}</Badge><span className={cn("table-stage", `stage-${lead.stage}`)}>{lead.stage || "—"}</span></div></td><td><div className="table-owner"><span className="table-avatar">{lead.owner.split(" ").map((part) => part[0]).slice(0, 2).join("")}</span><span>{lead.owner || "—"}</span></div></td></tr>)}</tbody></table>{sorted.length === 0 && <div className="leads-table-empty">Нет лидов, соответствующих текущим фильтрам.</div>}</div></div>
}

function DealDetail({ deal, tab, setTab, onBack, openStage, setOpenStage }: any) { const tabs = ["Обзор", "Производство", "Задачи", "Докуме��ты", "Коммуникация", "Контекст проекта", "Финансы", "История действий"]; return <div className="detail-shell"><header className="detail-header"><Button variant="ghost" onClick={onBack}><ArrowLeft data-icon="inline-start" /> К сделкам</Button><div className="detail-title"><SectionLabel>{deal.id}</SectionLabel><h1>{deal.company}</h1><Badge variant="outline">{deal.stage}</Badge></div><div className="detail-actions"><Button variant="outline"><Pencil data-icon="inline-start" /> Изменить</Button><Button><Plus data-icon="inline-start" /> Задача</Button></div></header><div className="detail-tabs">{tabs.map(t => <button className={cn(tab === t && "selected")} key={t} onClick={() => setTab(t)}>{t}</button>)}</div><div className="detail-content">{tab === "Обзор" && <div className="detail-grid"><Card className="detail-card"><SectionLabel>Заказчик</SectionLabel><h2>{deal.company}</h2><Field label="Контакт" value="Максим Орлов" /><Field label="Телефон" value="+7 916 320-44-81" /><Field label="Email" value="maxim@riverport.ru" /></Card><Card className="detail-card"><SectionLabel>Объект</SectionLabel><h2>Многофункциональный комплекс «Речной»</h2><Field label="Адрес" value="Москва, наб. Шлюзовая, 4" /><Field label="Площадь / этажность" value="24 800 м² · 18 этажей" /><Field label="Документация" value="В наличии" /></Card><Card className="detail-card wide"><SectionLabel>Сделка</SectionLabel><div className="object-fields"><Field label="Услуга" value={deal.service} /><Field label="Состав работ" value="Полевое и инструментальное обследование" /><Field label="Основание начала работ" value="Договор № А2-114 от 01.10.2024" /><Field label="Стоимость" value={deal.value} /><Field label="Плановые сроки" value={deal.dates} /></div></Card></div>}{tab === "Производство" && <div className="production">{production.map((p, i) => <Card className="production-stage" key={p}><button className="stage-row" onClick={() => setOpenStage(openStage === i ? null : i)}><div className="stage-number">{String(i + 1).padStart(2, "0")}</div><div className="stage-main"><div className="flex items-center gap-3"><h2>{p}</h2>{i < 2 && <Badge variant="secondary">В работе</Badge>}</div><div className="stage-progress"><Progress value={i < 2 ? (i === 0 ? 100 : 62) : 0} /><span>{i < 2 ? (i === 0 ? 100 : 62) : 0}%</span></div></div><ChevronDown className={cn("size-5 transition-transform", openStage === i && "rotate-180")} /></button>{openStage === i && <div className="stage-expanded"><Field label="Плановые даты" value="01.10 — 12.10.2024" /><Field label="Фактические даты" value={i === 0 ? "01.10 — 09.10.2024" : "В процессе"} /><Field label="Ответственный" value={deal.owner} /><Field label="Отклонение" value={i === 0 ? "−3 дня" : "+2 дня"} /><Field label="Связанные задачи" value="2 задачи" /></div>}</Card>)}</div>}{tab === "Финансы" && <div className="finance-grid">{[["Первоначальная стоимость", "₽ 3 200 000"], ["Текущая стоимость", "₽ 3 200 000"], ["Сумма аванса", "₽ 960 000"], ["Оплачено", "₽ 1 920 000"], ["Остаток", "₽ 1 280 000"], ["Статус оплаты", "Частично оплачено"]].map(([l, v]) => <Card className="finance-card" key={l}><SectionLabel>{l}</SectionLabel><strong>{v}</strong></Card>)}</div>}{!["Обзор", "Производство", "Финансы"].includes(tab) && <div className="placeholder"><Table2 className="size-8" /><h2>{tab}</h2><p>Структурированный список записей по сделке появится здесь.</p></div>}</div></div> }
