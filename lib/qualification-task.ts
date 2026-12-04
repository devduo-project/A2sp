import { muslim, sluchevsky } from "@/lib/employees"

export const qualificationTaskTitle = "Предварительная квалификация запроса"
export const qualificationOptions = ["Целевой", "Нецелевой", "Потенциальный", "Отложенный", "Несостоявшийся"] as const
export type Qualification = (typeof qualificationOptions)[number]

export const dp4Action = "Подключить ДП-4 на проработку ТЗ"
export const relatedTaskAction = "Добавить связанную задачу"
export const nextActionOptions = [dp4Action, relatedTaskAction] as const
export type QualificationNextAction = (typeof nextActionOptions)[number]

export const projectDocumentationOptions = ["Отправлено", "Ожидается", "Отсутствует"] as const
export const previousSurveyOptions = ["Есть", "Нет"] as const

export const dp4TaskTitle = "Проработка технического задания"
export const dp4TaskAssignee = sluchevsky

export type QualificationTask = {
  id: string
  leadId: string
  createdAt: string
  status: "Новая" | "Выполнена"
  assigneeId: string
  qualification?: Qualification
  nextAction?: QualificationNextAction
  contactDate?: string
  description?: string
  otherRequestDescription?: string
  completedAt?: string
}
export type QualificationTaskMap = Record<string, QualificationTask>

export type QualificationResult = {
  qualification: Qualification
  nextAction?: QualificationNextAction
}

export type RelatedTask = {
  id: string
  leadId: string
  title: string
  assignee: string
  status: "Новая" | "В работе" | "Выполнена"
  createdAt: string
  sourceTaskId: string
}
export type RelatedTaskMap = Record<string, RelatedTask[]>

export function employeeId(name: string) {
  return `employee:${encodeURIComponent(name)}`
}

export function createQualificationTask(leadId: string): QualificationTask {
  return {
    id: `system-qualification-${leadId}`,
    leadId,
    createdAt: new Date().toISOString(),
    status: "Новая",
    assigneeId: employeeId(muslim),
  }
}

export function createDp4Task(leadId: string, sourceTaskId: string): RelatedTask {
  return {
    id: `dp4-${sourceTaskId}`,
    leadId,
    title: dp4TaskTitle,
    assignee: dp4TaskAssignee,
    status: "Новая",
    createdAt: new Date().toISOString(),
    sourceTaskId,
  }
}

export const quoteSentStage = "КП отправлено: ожидает решения"
export const quotePreparationStage = "Подготовка КП"

export function targetStage(qualification: Qualification): string {
  return qualification === "Нецелевой" ? "Нецелевой лид" : qualification
}

export function resolveLeadStage(qualification: Qualification, quoteStatus?: string): string {
  if (qualification !== "Целевой") return targetStage(qualification)
  return quoteStatus === "КП отправлено" ? quoteSentStage : quotePreparationStage
}
