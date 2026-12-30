export type PlanCategory = "regular"
export type Category = PlanCategory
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
  // Planned interval: start in minutes from midnight, plannedMin is its length.
  startMin: number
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

export interface WeekMeta {
  state: "draft" | "approved"
  closed: boolean
  editable: boolean
  closedDays: number[]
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
  source: EntrySource | "all"
  day: string
  status: EntryStatus | "all"
}

export const emptyPlanFilters: PlanFilters = { source: "all", day: "all", status: "all" }

export interface PlanningState {
  entries: PlanEntry[]
  weekMeta: Record<string, WeekMeta>
}
