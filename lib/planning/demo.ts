import { PLAN_DAY_START_MIN } from "./calc"
import { shiftWeek } from "./dates"
import type { CrmTask, PlanEntry, PlanningState, WeekMeta } from "./types"

export const employee = { name: "Елена Миронова", short: "Елена", initials: "ЕМ", position: "Менеджер по продажам" }

export const leadOptions = [
  "Лид · ООО «Северный парк»",
  "Лид · ИП Громов, геодезия",
  "Сделка · ЖК «Альпина»",
  "Сделка · Логопарк «Восток»",
  "Сделка · БЦ «Резиденс»",
]

export const crmTasks: CrmTask[] = [
  { id: "CRM-2041", title: "Подготовить КП по объекту «Северный»", leadName: "Лид · ООО «Северный парк»", assigner: "Анна Воронова", dueOffsetDays: 2, category: "regular" },
  { id: "CRM-2043", title: "Согласовать смету с заказчиком", leadName: "Сделка · ЖК «Альпина»", assigner: "Игорь Лебедев", dueOffsetDays: 3, category: "regular" },
  { id: "CRM-2047", title: "Провести квалификацию входящего лида", leadName: "Лид · ИП Громов, геодезия", assigner: "Анна Воронова", dueOffsetDays: 4, category: "regular" },
  { id: "CRM-2050", title: "Обновить данные по контрагенту в CRM", leadName: "", assigner: "Игорь Лебедев", dueOffsetDays: 5, category: "regular" },
  { id: "CRM-2052", title: "Подготовить договор на кадастровые работы", leadName: "Сделка · Логопарк «Восток»", assigner: "Анна Воронова", dueOffsetDays: 6, category: "regular" },
  { id: "CRM-2055", title: "Пройти обязательный инструктаж по ТБ", leadName: "", assigner: "Отдел кадров", dueOffsetDays: 9, category: "regular" },
  { id: "CRM-2058", title: "Выставить счёт на аванс", leadName: "Сделка · БЦ «Резиденс»", assigner: "Игорь Лебедев", dueOffsetDays: 8, category: "regular" },
]

let counter = 0
const uid = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${(counter++).toString(36)}`
export const newId = uid

interface Template {
  title: string
  planned: number
  lead?: string
  crm?: string
  expected?: string
}

const pool: Template[] = [
  { title: "Подготовить отчёт по метрикам", planned: 120, expected: "Актуальный отчёт с динамикой за неделю" },
  { title: "Обработать входящие обращения", planned: 60 },
  { title: "Проверить метрики по объектам", planned: 60 },
  { title: "Обновить данные в CRM", planned: 90 },
  { title: "Подготовить КП по объекту «Северный»", planned: 180, lead: "Лид · ООО «Северный парк»" },
  { title: "Провести встречу с клиентом", planned: 120, lead: "Сделка · ЖК «Альпина»" },
  { title: "Пройти обучение по продукту", planned: 60 },
  { title: "Подготовить отчёт по продажам", planned: 120 },
  { title: "Планирование встреч на неделю", planned: 30 },
  { title: "Созвон по статусу сделки", planned: 60, lead: "Сделка · Логопарк «Восток»" },
]

// Stacks the entries of every day one after another from the start of the work day.
function stackIntervals(entries: PlanEntry[]): PlanEntry[] {
  const cursor = new Map<number, number>()
  return entries.map((entry) => {
    const startMin = cursor.get(entry.day) ?? PLAN_DAY_START_MIN
    cursor.set(entry.day, startMin + entry.plannedMin)
    return { ...entry, startMin }
  })
}

function blank(weekKey: string, id: string, day: number, tpl: Template): PlanEntry {
  return {
    id,
    weekKey,
    day,
    title: tpl.title,
    category: "regular",
    source: tpl.crm ? "crm" : "own",
    crmTaskId: tpl.crm,
    leadName: tpl.lead,
    assigner: tpl.crm ? crmTasks.find((t) => t.id === tpl.crm)?.assigner : undefined,
    expected: tpl.expected ?? "",
    note: "",
    startMin: PLAN_DAY_START_MIN,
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
  return stackIntervals(result)
}

function currentWeek(weekKey: string, todayDay: number): PlanEntry[] {
  const make = (id: string, day: number, tpl: Template, actual: number, resultText = "") => {
    const base = blank(weekKey, `e-${weekKey}-${id}`, day, tpl)
    if (day < todayDay) return withResult(base, actual >= tpl.planned * 0.6 ? "done" : "partial", actual, resultText || "Результат подготовлен")
    if (day === todayDay && actual > 0) return withResult(base, "none", actual)
    return base
  }
  return stackIntervals([
    make("a", 0, pool[0], 90, "Отчёт отправлен руководителю"),
    make("b", 0, pool[1], 60),
    make("c", 1, { title: "Подготовить КП по объекту «Северный»", planned: 180, lead: "Лид · ООО «Северный парк»", crm: "CRM-2041" }, 150, "КП согласовано, ждём обратную связь"),
    make("d", 1, pool[8], 30),
    make("e", 2, pool[2], 60),
    make("f", 2, { title: "Обновить данные по контрагенту в CRM", planned: 120, crm: "CRM-2050" }, 120),
    make("g", 3, pool[5], 45),
    make("h", 3, pool[6], 0),
    make("i", 3, pool[3], 0),
    make("j", 4, pool[7], 0),
    make("k", 4, pool[9], 0),
  ])
}

export function buildSeed(todayKey: string, todayDay: number): PlanningState {
  const entries: PlanEntry[] = []
  const weekMeta: Record<string, WeekMeta> = {}

  for (let depth = 6; depth >= 0; depth--) {
    const key = shiftWeek(todayKey, -depth)
    entries.push(...(depth === 0 ? currentWeek(key, todayDay) : pastWeek(key, depth)))
    weekMeta[key] = { state: "approved", closed: depth > 1, editable: depth <= 1, closedDays: depth === 0 ? Array.from({ length: todayDay }, (_, i) => i) : [0, 1, 2, 3, 4] }
  }

  return { entries, weekMeta }
}
