export const dealStages = [
  "Подготовительный этап",
  "Полевые работы",
  "Камеральные работы",
  "Подготовка итогового отчёта",
  "Финальный результат",
  "Коммерческое и финансовое закрытие",
  "Закрыта / Объект завершён",
] as const
export type DealStage = (typeof dealStages)[number]
export const INITIAL_DEAL_STAGE: DealStage = "Подготовительный этап"

// Same palette as the lead funnel so both boards read as one system.
export const dealStageColors: Record<DealStage, string> = {
  "Подготовительный этап": "#4B83D8",
  "Полевые работы": "#2E9D6B",
  "Камеральные работы": "#7C6BD6",
  "Подготовка итогового отчёта": "#D98A2B",
  "Финальный результат": "#C5568A",
  "Коммерческое и финансовое закрытие": "#2A9CA8",
  "Закрыта / Объект завершён": "#7C8798",
}

// Stage names used before the production pipeline was introduced still exist in saved data.
const legacyStages: Record<string, DealStage> = {
  "Подготовительные работы": "Подготовительный этап",
  "Подготовка работ": "Подготовительный этап",
  "Согласование результата": "Подготовка итогового отчёта",
  "Закрывающие документы": "Коммерческое и финансовое закрытие",
  "Ожидание финальной оплаты": "Коммерческое и финансовое закрытие",
  "Завершена": "Закрыта / Объект завершён",
}

export function normalizeDealStage(stage: string): DealStage {
  if ((dealStages as readonly string[]).includes(stage)) return stage as DealStage
  return legacyStages[stage] ?? INITIAL_DEAL_STAGE
}

export const isDealStage = (stage: string): stage is DealStage => (dealStages as readonly string[]).includes(stage)

export const dealBasisOptions = [
  { id: "contract", label: "Договор", hint: "Работы начинаются на основании подписанного договора" },
  { id: "guarantee-letter", label: "Гарантийное письмо", hint: "Заказчик гарантирует оплату до подписания договора" },
  { id: "no-contract", label: "Старт без договора", hint: "Работы начинаются без договора и гарантийного письма" },
] as const
export type DealBasisId = (typeof dealBasisOptions)[number]["id"]

export const dealBasisLabel = (id: string | undefined) => dealBasisOptions.find((option) => option.id === id)?.label

export const DEAL_BASIS_TASK_TITLE = "Выберите основание для перехода в сделку"
export const DEAL_BASIS_TASK_DESCRIPTION = "Лид перемещён на стадию «Договор». Выберите основание: договор, гарантийное письмо или старт без договора. После выбора лид станет сделкой."
export const CONTRACT_STAGE = "Договор"
