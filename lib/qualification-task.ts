import { muslim } from "@/lib/employees"

export const qualificationTaskTitle = "Предварительная квалификация запроса"
export const qualificationOptions = ["Целевой", "Нецелевой", "Потенциальный", "Отложенный", "Несостоявшийся"] as const
export type Qualification = (typeof qualificationOptions)[number]
export const nextActionOptions = ["Подключить ДП-4 на проработку ТЗ", "Назначить дату контакта с заказчиком"] as const
export type QualificationNextAction = (typeof nextActionOptions)[number]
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

export function targetStage(qualification: Qualification): string {
  return qualification === "Нецелевой" ? "Нецелевой лид" : qualification
}
