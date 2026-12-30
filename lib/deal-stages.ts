export const dealStages = ["Подготовительные работы"] as const
export type DealStage = (typeof dealStages)[number]
export const INITIAL_DEAL_STAGE: DealStage = "Подготовительные работы"

// Same palette as the lead funnel so both boards read as one system.
export const dealStageColors: Record<DealStage, string> = {
  "Подготовительные работы": "#4B83D8",
}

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
