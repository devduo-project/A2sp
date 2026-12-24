import { shiftWeek } from "./dates"
import type { CrmTask, PlanCategory, PlanEntry, PlanningState, StatCell, UnplannedEntry, WeekMeta } from "./types"

export const employee = { name: "Елена Миронова", short: "Елена", initials: "ЕМ", position: "Менеджер по продажам" }

export const leadOptions = [
  "Лид · ООО «Северный парк»",
  "Лид · ИП Громов, геодезия",
  "Сделка · ЖК «Альпина»",
  "Сделка · Логопарк «Восток»",
  "Сделка · БЦ «Резиденс»",
]

export const crmTasks: CrmTask[] = [
  { id: "CRM-2041", title: "Подготовить КП по объекту «Северный»", leadName: "Лид · ООО «Северный парк»", assigner: "Анна Воронова", dueOffsetDays: 2, category: "leads" },
  { id: "CRM-2043", title: "Согласовать смету с заказчиком", leadName: "Сделка · ЖК «Альпина»", assigner: "Игорь Лебедев", dueOffsetDays: 3, category: "leads" },
  { id: "CRM-2047", title: "Провести квалификацию входящего лида", leadName: "Лид · ИП Громов, геодезия", assigner: "Анна Воронова", dueOffsetDays: 4, category: "leads" },
  { id: "CRM-2050", title: "Обновить данные по контрагенту в CRM", leadName: "", assigner: "Игорь Лебедев", dueOffsetDays: 5, category: "regular" },
  { id: "CRM-2052", title: "Подготовить договор на кадастровые работы", leadName: "Сделка · Логопарк «Восток»", assigner: "Анна Воронова", dueOffsetDays: 6, category: "leads" },
  { id: "CRM-2055", title: "Пройти обязательный инструктаж по ТБ", leadName: "", assigner: "Отдел кадров", dueOffsetDays: 9, category: "learning" },
  { id: "CRM-2058", title: "Выставить счёт на аванс", leadName: "Сделка · БЦ «Резиденс»", assigner: "Игорь Лебедев", dueOffsetDays: 8, category: "leads" },
]

export interface StatDef {
  key: string
  label: string
  unit: string
}

export const statDefsByPosition: Record<string, StatDef[]> = {
  "Менеджер по продажам": [
    { key: "profit", label: "Валовая прибыль", unit: "₽" },
    { key: "income", label: "Валовый доход", unit: "₽" },
    { key: "leads", label: "Количество полученных лидов", unit: "шт." },
    { key: "proposals", label: "Количество отправленных КП", unit: "шт." },
    { key: "meetings", label: "Проведено встреч с клиентами", unit: "шт." },
  ],
}

let counter = 0
const uid = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${(counter++).toString(36)}`
export const newId = uid

interface Template {
  title: string
  category: PlanCategory
  planned: number
  lead?: string
  crm?: string
  expected?: string
}

const pool: Template[] = [
  { title: "Подготовить отчёт по метрикам", category: "metrics", planned: 120, expected: "Актуальный отчёт с динамикой за неделю" },
  { title: "Обработать входящие обращения", category: "regular", planned: 60 },
  { title: "Проверить метрики по объектам", category: "metrics", planned: 60 },
  { title: "Обновить данные в CRM", category: "regular", planned: 90 },
  { title: "Подготовить КП по объекту «Северный»", category: "leads", planned: 180, lead: "Лид · ООО «Северный парк»" },
  { title: "Провести встречу с клиентом", category: "leads", planned: 120, lead: "Сделка · ЖК «Альпина»" },
  { title: "Пройти обучение по продукту", category: "learning", planned: 60 },
  { title: "Подготовить отчёт по продажам", category: "metrics", planned: 120 },
  { title: "Планирование встреч на неделю", category: "regular", planned: 30 },
  { title: "Созвон по статусу сделки", category: "leads", planned: 60, lead: "Сделка · Логопарк «Восток»" },
]

function blank(weekKey: string, id: string, day: number, tpl: Template): PlanEntry {
  return {
    id,
    weekKey,
    day,
    title: tpl.title,
    category: tpl.category,
    source: tpl.crm ? "crm" : "own",
    crmTaskId: tpl.crm,
    leadName: tpl.lead,
    assigner: tpl.crm ? crmTasks.find((t) => t.id === tpl.crm)?.assigner : undefined,
    expected: tpl.expected ?? "",
    note: "",
    plannedMin: tpl.planned,
    priorActualMin: 0,
    timeLogs: [],
    status: "none",
    resultText: "",
    comment: "",
  }
}

function withResult(entry: PlanEntry, status: PlanEntry["status"], actual: number, resultText = ""): PlanEntry {
  return {
    ...entry,
    status,
    resultText,
    timeLogs: actual > 0 ? [{ id: `${entry.id}-t1`, minutes: actual, note: "" }] : [],
  }
}

function pastWeek(weekKey: string, depth: number): PlanEntry[] {
  const result: PlanEntry[] = []
  for (let day = 0; day < 5; day++) {
    const count = day % 2 === 0 ? 2 : 3
    for (let k = 0; k < count; k++) {
      const tpl = pool[(depth * 3 + day * 2 + k) % pool.length]
      const id = `e-${weekKey}-${day}${k}`
      const base = blank(weekKey, id, day, tpl)
      const factor = [1, 0.75, 1.25, 1][(depth + day + k) % 4]
      const actual = Math.round((tpl.planned * factor) / 15) * 15
      if (depth === 1 && day === 3 && k === 0) result.push(withResult(base, "partial", Math.round((tpl.planned * 0.5) / 15) * 15, "Выполнено наполовину, остальное в работе"))
      else if (depth === 1 && day === 4 && k === 1) result.push(base)
      else if (depth > 1 && (depth + day) % 6 === 0 && k === 0) result.push(withResult(base, "partial", actual, "Часть результата передана руководителю"))
      else result.push(withResult(base, "done", actual, "Результат подготовлен и передан"))
    }
  }
  return result
}

function currentWeek(weekKey: string, todayDay: number): PlanEntry[] {
  const make = (id: string, day: number, tpl: Template, actual: number, resultText = "") => {
    const base = blank(weekKey, `e-${weekKey}-${id}`, day, tpl)
    if (day < todayDay) return withResult(base, actual >= tpl.planned * 0.6 ? "done" : "partial", actual, resultText || "Результат подготовлен")
    if (day === todayDay && actual > 0) return withResult(base, "none", actual)
    return base
  }
  return [
    make("a", 0, pool[0], 90, "Отчёт отправлен руководителю"),
    make("b", 0, pool[1], 60),
    make("c", 1, { title: "Подготовить КП по объекту «Северный»", category: "leads", planned: 180, lead: "Лид · ООО «Северный парк»", crm: "CRM-2041" }, 150, "КП согласовано, ждём обратную связь"),
    make("d", 1, pool[8], 30),
    make("e", 2, pool[2], 60),
    make("f", 2, { title: "Обновить данные по контрагенту в CRM", category: "regular", planned: 120, crm: "CRM-2050" }, 120),
    make("g", 3, pool[5], 45),
    make("h", 3, pool[6], 0),
    make("i", 3, pool[3], 0),
    make("j", 4, pool[7], 0),
    make("k", 4, pool[9], 0),
  ]
}

const statSeries = {
  profit: { plan: 2_900_000, facts: [2_610_000, 2_750_000, 2_480_000, 2_930_000, 3_010_000, 2_840_000, 1_720_000] },
  income: { plan: 6_100_000, facts: [5_480_000, 5_790_000, 5_210_000, 6_160_000, 6_340_000, 5_980_000, 3_610_000] },
  leads: { plan: 130, facts: [104, 112, 98, 121, 126, 117, 74] },
  proposals: { plan: 22, facts: [18, 20, 16, 22, 23, 21, 13] },
  meetings: { plan: 12, facts: [9, 11, 8, 12, 12, 10, 6] },
} as const

export function buildSeed(todayKey: string, todayDay: number): PlanningState {
  const entries: PlanEntry[] = []
  const unplanned: UnplannedEntry[] = []
  const weekMeta: Record<string, WeekMeta> = {}
  const stats: Record<string, Record<string, StatCell>> = {}

  for (let depth = 6; depth >= 0; depth--) {
    const key = shiftWeek(todayKey, -depth)
    entries.push(...(depth === 0 ? currentWeek(key, todayDay) : pastWeek(key, depth)))
    weekMeta[key] = { state: "approved", closed: depth > 1, editable: depth <= 1, closedDays: depth === 0 ? Array.from({ length: todayDay }, (_, i) => i) : [0, 1, 2, 3, 4] }
    const index = 6 - depth
    const row: Record<string, StatCell> = {}
    for (const [statKey, series] of Object.entries(statSeries)) {
      row[statKey] = { plan: series.plan, fact: series.facts[index], note: "" }
    }
    stats[key] = row
  }
  stats[todayKey].profit.note = "Ожидается оплата по сделке «Альпина»"

  unplanned.push(
    { id: `u-${todayKey}-1`, weekKey: todayKey, day: Math.min(1, todayDay), title: "Срочный звонок по претензии заказчика", minutes: 45, status: "done", resultText: "Претензия снята, согласована дата выезда", comment: "" },
    { id: `u-${todayKey}-2`, weekKey: todayKey, day: Math.min(2, todayDay), title: "Правки в договор по запросу юристов", minutes: 60, status: "partial", resultText: "Правки внесены, ждём подтверждение", comment: "Вернуться в понедельник" },
  )
  const prev = shiftWeek(todayKey, -1)
  unplanned.push({ id: `u-${prev}-1`, weekKey: prev, day: 2, title: "Помощь коллеге с расчётом сметы", minutes: 90, status: "done", resultText: "Смета передана", comment: "" })

  return { entries, unplanned, weekMeta, stats }
}
