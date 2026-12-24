export type PlanCategory = "metrics" | "leads" | "regular" | "learning" | "unplanned"
export type PlanType = Exclude<PlanCategory, "unplanned">
export type EntryStatus = "not_started" | "done" | "partial" | "moved"
export type EntrySource = "own" | "crm"

export type TimeLog = { id: string; day: number; minutes: number }

export type PlanEntry = {
  id: string
  weekKey: string
  day: number
  title: string
  category: PlanCategory
  source: EntrySource
  crmTaskId?: string
  leadName?: string
  assignedBy?: string
  plannedMinutes: number
  timeLogs: TimeLog[]
  status: EntryStatus
  expectedResult: string
  resultText: string
  comment: string
  note: string
  carriedFromId?: string
  carriedToId?: string
  unplanned?: boolean
}

export type CrmTask = {
  id: string
  title: string
  leadName?: string
  assignedBy: string
  deadlineOffsetDays?: number
}

export type WeekMeta = { closed?: boolean; draft?: boolean }

export type StatValue = { plan: number | null; fact: number | null; note: string }
export type Indicator = { id: string; label: string; unit: string }
export type Position = { id: string; label: string; indicators: Indicator[] }

export type PlanFilters = {
  category: PlanCategory | "all"
  source: "all" | EntrySource
  day: "all" | number
  status: EntryStatus | "all"
}

export const emptyPlanFilters: PlanFilters = { category: "all", source: "all", day: "all", status: "all" }
