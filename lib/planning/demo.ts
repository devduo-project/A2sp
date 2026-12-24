import type { CrmTask, PlanEntry, Position, StatValue } from "./types"
import { shiftWeek } from "./week"

export const CRM_TASKS: CrmTask[] = [
  { id: "crm-1", title: "Подготовить КП по объекту «Северный»", leadName: "ООО «Северный»", assignedBy: "Лапшинов Андрей Евгеньевич", deadlineOffsetDays: 4 },
  { id: "crm-2", title: "Согласовать договор с заказчиком", leadName: "ООО «Новая высота»", assignedBy: "Лапшинов Андрей Евгеньевич", deadlineOffsetDays: 5 },
  { id: "crm-3", title: "Провести встречу с клиентом", leadName: "АО «Вектор»", assignedBy: "Мария Орлова", deadlineOffsetDays: 3 },
  { id: "crm-4", title: "Обновить данные по сделке в CRM", leadName: "ООО «Стройимпульс»", assignedBy: "Мария Орлова" },
  { id: "crm-5", title: "Подготовить отчёт по продажам", assignedBy: "Лапшинов Андрей Евгеньевич", deadlineOffsetDays: 4 },
  { id: "crm-6", title: "Уточнить требования к натурным испытаниям", leadName: "ООО «Новая высота» — Натурные испытания конструкций", assignedBy: "Мария Орлова", deadlineOffsetDays: 8 },
  { id: "crm-7", title: "Квалифицировать входящий лид", leadName: "ИП Громов", assignedBy: "Система" },
]

type Seed = Omit<PlanEntry, "id" | "weekKey" | "timeLogs" | "expectedResult" | "resultText" | "comment" | "note"> & {
  fact?: number
  expectedResult?: string
  resultText?: string
}

function build(weekKey: string, seeds: Seed[]): PlanEntry[] {
  return seeds.map((seed, index) => {
    const { fact, expectedResult, resultText, ...rest } = seed
    return {
      ...rest,
      id: `${weekKey}-${index}`,
      weekKey,
      expectedResult: expectedResult ?? "",
      resultText: resultText ?? "",
      comment: "",
      note: "",
      timeLogs: fact ? [{ id: `${weekKey}-${index}-t`, day: seed.day, minutes: fact }] : [],
    }
  })
}

export function buildSeedEntries(currentWeekKey: string): PlanEntry[] {
  const prev = shiftWeek(currentWeekKey, -1)
  const prev2 = shiftWeek(currentWeekKey, -2)
  const own = "own" as const
  const crm = "crm" as const
  return [
    ...build(currentWeekKey, [
      { day: 0, title: "Подготовить отчёт по метрикам", category: "metrics", source: own, plannedMinutes: 120, fact: 90, status: "done", expectedResult: "Актуальный отчёт с динамикой за неделю", resultText: "Отчёт собран и отправлен руководителю." },
      { day: 0, title: "Обработать входящие обращения", category: "regular", source: own, plannedMinutes: 60, fact: 60, status: "done" },
      { day: 1, title: "Подготовить КП по объекту «Северный»", category: "leads", source: crm, crmTaskId: "crm-1", leadName: "ООО «Северный»", assignedBy: "Лапшинов Андрей Евгеньевич", plannedMinutes: 180, fact: 120, status: "partial", resultText: "Собраны исходные данные и смета, осталось согласовать сроки." },
      { day: 1, title: "Планирование встречи с клиентом", category: "regular", source: own, plannedMinutes: 30, fact: 30, status: "partial" },
      { day: 2, title: "Проверить метрики по объектам", category: "metrics", source: own, plannedMinutes: 60, fact: 60, status: "done" },
      { day: 2, title: "Обновить данные по сделке в CRM", category: "leads", source: crm, crmTaskId: "crm-4", leadName: "ООО «Стройимпульс»", assignedBy: "Мария Орлова", plannedMinutes: 120, fact: 120, status: "done" },
      { day: 3, title: "Провести встречу с клиентом", category: "leads", source: crm, crmTaskId: "crm-3", leadName: "АО «Вектор»", assignedBy: "Мария Орлова", plannedMinutes: 120, fact: 120, status: "done" },
      { day: 3, title: "Пройти обучение по CRM", category: "learning", source: own, plannedMinutes: 60, status: "not_started" },
      { day: 4, title: "Подготовить отчёт по продажам", category: "regular", source: crm, crmTaskId: "crm-5", assignedBy: "Лапшинов Андрей Евгеньевич", plannedMinutes: 120, status: "not_started" },
      { day: 4, title: "Согласовать договор с заказчиком", category: "leads", source: crm, crmTaskId: "crm-2", leadName: "ООО «Новая высота»", assignedBy: "Лапшинов Андрей Евгеньевич", plannedMinutes: 180, status: "not_started" },
      { day: 1, title: "Срочный звонок клиенту по рекламации", category: "unplanned", source: own, plannedMinutes: 0, fact: 60, status: "done", unplanned: true, resultText: "Вопрос решён, клиент подтвердил замену." },
      { day: 2, title: "Помощь коллеге с презентацией", category: "unplanned", source: own, plannedMinutes: 0, fact: 45, status: "done", unplanned: true, resultText: "Подготовили слайды для встречи." },
    ]),
    ...build(prev, [
      { day: 0, title: "Подготовить отчёт по метрикам", category: "metrics", source: own, plannedMinutes: 120, fact: 120, status: "done" },
      { day: 1, title: "Обработать входящие обращения", category: "regular", source: own, plannedMinutes: 60, fact: 75, status: "done" },
      { day: 2, title: "Встреча с клиентом ООО «Северный»", category: "leads", source: crm, leadName: "ООО «Северный»", assignedBy: "Мария Орлова", plannedMinutes: 120, fact: 120, status: "done" },
      { day: 3, title: "Подготовить спецификацию", category: "leads", source: own, plannedMinutes: 180, fact: 150, status: "moved", leadName: "ООО «Северный»" },
      { day: 3, title: "Пройти обучение по продукту", category: "learning", source: own, plannedMinutes: 60, fact: 60, status: "done" },
      { day: 4, title: "Проверить метрики по объектам", category: "metrics", source: own, plannedMinutes: 90, fact: 90, status: "done" },
      { day: 2, title: "Подключение к внеплановому созвону", category: "unplanned", source: own, plannedMinutes: 0, fact: 40, status: "done", unplanned: true },
    ]),
    ...build(prev2, [
      { day: 0, title: "Подготовить отчёт по метрикам", category: "metrics", source: own, plannedMinutes: 120, fact: 110, status: "done" },
      { day: 1, title: "Обработать входящие обращения", category: "regular", source: own, plannedMinutes: 60, fact: 60, status: "done" },
      { day: 2, title: "Подготовить КП", category: "leads", source: crm, leadName: "АО «Вектор»", assignedBy: "Лапшинов Андрей Евгеньевич", plannedMinutes: 240, fact: 240, status: "done" },
      { day: 3, title: "Обновить воронку лидов", category: "leads", source: own, plannedMinutes: 120, fact: 90, status: "partial" },
      { day: 4, title: "Курс по переговорам", category: "learning", source: own, plannedMinutes: 120, fact: 120, status: "done" },
    ]),
  ].map((entry) => {
    if (entry.id === `${prev}-3`) return { ...entry, carriedToId: `${currentWeekKey}-carried` }
    return entry
  }).concat({
    id: `${currentWeekKey}-carried`,
    weekKey: currentWeekKey,
    day: 3,
    title: "Подготовить спецификацию",
    category: "leads",
    source: own,
    leadName: "ООО «Северный»",
    plannedMinutes: 60,
    timeLogs: [],
    status: "not_started",
    expectedResult: "Готовая спецификация для согласования",
    resultText: "",
    comment: "",
    note: "",
    carriedFromId: `${prev}-3`,
  })
}

export const POSITIONS: Position[] = [
  {
    id: "sales",
    label: "Менеджер по продажам",
    indicators: [
      { id: "gross_profit", label: "Валовая прибыль", unit: "₽" },
      { id: "gross_income", label: "Валовый доход", unit: "₽" },
      { id: "leads_received", label: "Количество полученных лидов", unit: "шт." },
      { id: "meetings", label: "Проведено встреч", unit: "шт." },
    ],
  },
  {
    id: "marketing",
    label: "Маркетолог",
    indicators: [
      { id: "leads_received", label: "Количество полученных лидов", unit: "шт." },
      { id: "ad_budget", label: "Рекламный бюджет", unit: "₽" },
      { id: "conversion", label: "Конверсия в заявку", unit: "%" },
    ],
  },
  {
    id: "pm",
    label: "Руководитель проектов",
    indicators: [
      { id: "projects_closed", label: "Закрыто этапов", unit: "шт." },
      { id: "gross_income", label: "Валовый доход", unit: "₽" },
      { id: "deadline_ok", label: "Этапы в срок", unit: "%" },
    ],
  },
]

export function buildSeedStats(currentWeekKey: string): Record<string, Record<string, StatValue>> {
  const prev = shiftWeek(currentWeekKey, -1)
  const prev2 = shiftWeek(currentWeekKey, -2)
  const value = (plan: number | null, fact: number | null, note = ""): StatValue => ({ plan, fact, note })
  return {
    [prev2]: {
      gross_profit: value(2500000, 2410000),
      gross_income: value(3400000, 3320000),
      leads_received: value(120, 112),
      meetings: value(6, 6),
      ad_budget: value(300000, 295000),
      conversion: value(8, 7),
      projects_closed: value(2, 2),
      deadline_ok: value(90, 85),
    },
    [prev]: {
      gross_profit: value(2900000, 2840000, "Закрыта сделка по объекту «Северный»"),
      gross_income: value(3800000, 3910000),
      leads_received: value(130, 117),
      meetings: value(6, 5),
      ad_budget: value(300000, 310000),
      conversion: value(8, 9),
      projects_closed: value(2, 3),
      deadline_ok: value(90, 92),
    },
    [currentWeekKey]: {
      gross_profit: value(3000000, 1650000),
      gross_income: value(4000000, 2100000),
      leads_received: value(135, 82),
      meetings: value(6, 3),
      ad_budget: value(310000, 140000),
      conversion: value(9, null),
      projects_closed: value(2, 1),
      deadline_ok: value(90, null),
    },
  }
}
