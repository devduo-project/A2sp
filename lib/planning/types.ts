export type Category = "metrics" | "leads" | "regular" | "learning" | "unplanned"
export type PlanCategory = Exclude<Category, "unplanned">
export type EntryStatus = "none" | "done" | "partial" | "carried"
export type EntrySource = "crm" | "own"
export type WeekRelation = "past" | "current" | "future"

export interface TimeLog {
  id: string
  minutes: number
  note: string
}

export interface PlanEntry {
  id: string
  weekKey: string
  day: number
  title: string
  category: PlanCategory
  source: EntrySource
  crmTaskId?: string
  leadName?: string
  assigner?: string
  expected: string
  note: string
  plannedMin: number
  priorActualMin: number
  timeLogs: TimeLog[]
  status: EntryStatus
  resultText: string
  comment: string
  carriedFromId?: string
  carriedToId?: string
}

export type NewEntryInput = Omit<
  PlanEntry,
  "id" | "weekKey" | "priorActualMin" | "timeLogs" | "status" | "resultText" | "comment" | "carriedFromId" | "carriedToId"
>

export interface UnplannedEntry {
  id: string
  weekKey: string
  day: number
  title: string
  minutes: number
  status: Exclude<EntryStatus, "carried">
  resultText: string
  comment: string
}

export interface WeekMeta {
  state: "draft" | "approved"
  closed: boolean
  editable: boolean
  closedDays: number[]
}

export interface StatCell {
  plan: number | null
  fact: number | null
  note: string
}

export interface CrmTask {
  id: string
  title: string
  leadName: string
  assigner: string
  dueOffsetDays: number
  category: PlanCategory
}

export interface PlanFilters {
  category: Category | "all"
  source: EntrySource | "all"
  day: string
  status: EntryStatus | "all"
}

export const emptyPlanFilters: PlanFilters = { category: "all", source: "all", day: "all", status: "all" }

export interface PlanningState {
  entries: PlanEntry[]
  unplanned: UnplannedEntry[]
  weekMeta: Record<string, WeekMeta>
  stats: Record<string, Record<string, StatCell>>
}
