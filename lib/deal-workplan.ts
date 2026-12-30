import type { DealStage } from "@/lib/deal-stages"
import { boblak, lapshinov, potapov, sluchevsky, tokarev, tyutyunkov, zheletdinov, type Employee } from "@/lib/employees"

export type WorkplanItem = {
  id: string
  label: string
  // Shown as a hint when the deal belongs to the given direction.
  requiredFor?: string
}

export type StageWorkplan = {
  stage: DealStage
  department: string
  items: WorkplanItem[]
  defaultResponsibles: Employee[]
  suggestedResponsibles: Employee[]
}

export const stageWorkplans: StageWorkplan[] = [
  {
    stage: "Подготовительный этап",
    department: "Департамент 4 · Технический директор",
    defaultResponsibles: [sluchevsky],
    suggestedResponsibles: [],
    items: [
      { id: "prep.analysis", label: "Анализ исходной документации" },
      { id: "prep.program", label: "Составление программы работ" },
      { id: "prep.schedule", label: "Составление календарного плана" },
      { id: "prep.equipment", label: "Определение необходимого оборудования" },
      { id: "prep.team", label: "Формирование состава бригады" },
      { id: "prep.dates", label: "Определение сроков выезда" },
    ],
  },
  {
    stage: "Полевые работы",
    department: "Департамент 4 · Технический директор",
    defaultResponsibles: [],
    suggestedResponsibles: [tokarev, tyutyunkov, boblak, zheletdinov],
    items: [
      { id: "field.visit", label: "Выезд на объект" },
      { id: "field.inspection", label: "Выполнение обследования" },
      { id: "field.measurements", label: "Выполнение измерений" },
      { id: "field.photo", label: "Фотофиксация" },
      { id: "field.documents", label: "Сбор исходных данных на объекте" },
      { id: "field.report", label: "Составление отчёта о выезде" },
    ],
  },
  {
    stage: "Камеральные работы",
    department: "Департамент 4 · Технический директор",
    defaultResponsibles: [],
    suggestedResponsibles: [tokarev, tyutyunkov, boblak, zheletdinov],
    items: [
      { id: "office.processing", label: "Обработка результатов полевых работ" },
      { id: "office.calculations", label: "Выполнение расчётов" },
      { id: "office.conclusions", label: "Подготовка выводов и рекомендаций" },
      { id: "office.drawings", label: "Подготовка графической части" },
      { id: "office.report", label: "Составление технического отчёта" },
    ],
  },
  {
    stage: "Подготовка итогового отчёта",
    department: "Департамент 4 · Технический директор",
    defaultResponsibles: [sluchevsky],
    suggestedResponsibles: [],
    items: [
      { id: "report.review", label: "Внутренняя проверка отчёта" },
      { id: "report.revisions", label: "Внесение корректировок по замечаниям" },
      { id: "report.norm-control", label: "Нормоконтроль, если требуется для данного объекта", requiredFor: "МГСУ" },
      { id: "report.formatting", label: "Оформление итогового отчёта" },
      { id: "report.approval", label: "Утверждение отчёта" },
    ],
  },
  {
    stage: "Финальный результат",
    department: "Департамент 4 · Технический директор",
    defaultResponsibles: [],
    suggestedResponsibles: [sluchevsky, tokarev, tyutyunkov],
    items: [
      { id: "result.package", label: "Формирование комплекта итоговых документов" },
      { id: "result.handover", label: "Передача результата заказчику" },
      { id: "result.acceptance", label: "Получение подтверждения приёмки" },
      { id: "result.comments", label: "Обработка замечаний заказчика" },
    ],
  },
  {
    stage: "Коммерческое и финансовое закрытие",
    department: "Административный директор",
    defaultResponsibles: [potapov],
    suggestedResponsibles: [lapshinov],
    items: [
      { id: "closing.documents", label: "Подготовка закрывающих документов" },
      { id: "closing.sign", label: "Подписание актов" },
      { id: "closing.invoice", label: "Выставление финального счёта" },
      { id: "closing.payment", label: "Получение финальной оплаты" },
    ],
  },
]

export const workplanByStage = new Map(stageWorkplans.map((plan) => [plan.stage as string, plan]))
export const workplanItemIds = new Set(stageWorkplans.flatMap((plan) => plan.items.map((item) => item.id)))
export const workplanStageKeys = new Set(stageWorkplans.map((plan) => plan.stage as string))

export type DealWorkplanState = {
  checked: Record<string, boolean>
  responsibles: Record<string, string[]>
  stageOverride: string | null
}

export const emptyWorkplanState: DealWorkplanState = { checked: {}, responsibles: {}, stageOverride: null }

export function stageProgress(plan: StageWorkplan, checked: Record<string, boolean>) {
  const done = plan.items.filter((item) => checked[item.id]).length
  return { done, total: plan.items.length, percent: plan.items.length ? Math.round((done / plan.items.length) * 100) : 0 }
}
