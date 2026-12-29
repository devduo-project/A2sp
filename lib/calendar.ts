import { occursOn, parseDay, type TaskRow } from "@/lib/task-list"

export type CalendarView = "week" | "month" | "3days" | "day"

export type Meeting = {
  id: string
  title: string
  date: string
  start: string
  end: string
  participants: string[]
  location: string
  description: string
}

export const calendarViewOptions: { id: CalendarView; label: string }[] = [
  { id: "week", label: "Неделя" },
  { id: "month", label: "Месяц" },
  { id: "3days", label: "3 дня" },
  { id: "day", label: "День" },
]

// Fixed "now" of the prototype so the demo data always lines up with the calendar.
export const PROTOTYPE_TODAY = new Date(2026, 11, 8)

export const HOUR_HEIGHT = 52
export const DAY_START_HOUR = 8

export const addDays = (date: Date, days: number) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days)
export const addMonths = (date: Date, months: number) => {
  const target = new Date(date.getFullYear(), date.getMonth() + months, 1)
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate()
  return new Date(target.getFullYear(), target.getMonth(), Math.min(date.getDate(), lastDay))
}
export const startOfWeek = (date: Date) => addDays(date, -((date.getDay() + 6) % 7))
export const isSameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()

const pad = (value: number) => String(value).padStart(2, "0")
export const toIsoDay = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
export const minutesOf = (time: string) => {
  const [hours, minutes] = time.split(":").map(Number)
  return (hours || 0) * 60 + (minutes || 0)
}
export const timeOfMinutes = (total: number) => {
  const clamped = Math.max(0, Math.min(total, 24 * 60 - 1))
  return `${pad(Math.floor(clamped / 60))}:${pad(clamped % 60)}`
}

export function daysForView(view: CalendarView, selected: Date): Date[] {
  if (view === "day") return [selected]
  if (view === "3days") return [0, 1, 2].map((offset) => addDays(selected, offset))
  const start = startOfWeek(selected)
  return Array.from({ length: 7 }, (_, index) => addDays(start, index))
}

export function monthGridDays(selected: Date): Date[] {
  const first = new Date(selected.getFullYear(), selected.getMonth(), 1)
  const last = new Date(selected.getFullYear(), selected.getMonth() + 1, 0)
  const start = startOfWeek(first)
  const weeks = Math.ceil(((startOfWeek(last).getTime() - start.getTime()) / 86_400_000 + 7) / 7)
  return Array.from({ length: weeks * 7 }, (_, index) => addDays(start, index))
}

export function shiftSelected(view: CalendarView, selected: Date, direction: 1 | -1): Date {
  if (view === "month") return addMonths(selected, direction)
  if (view === "week") return addDays(selected, 7 * direction)
  if (view === "3days") return addDays(selected, 3 * direction)
  return addDays(selected, direction)
}

const monthTitle = new Intl.DateTimeFormat("ru-RU", { month: "long", year: "numeric" })
const monthOnly = new Intl.DateTimeFormat("ru-RU", { month: "long" })
const capitalize = (text: string) => text.charAt(0).toLocaleUpperCase("ru-RU") + text.slice(1)

export function periodTitle(view: CalendarView, selected: Date): string {
  if (view === "month" || view === "day") return capitalize(monthTitle.format(selected)).replace(/\s?г\.$/, "")
  const days = daysForView(view, selected)
  const first = days[0]
  const last = days[days.length - 1]
  if (first.getFullYear() !== last.getFullYear()) return `${capitalize(monthOnly.format(first))} ${first.getFullYear()} – ${monthOnly.format(last)} ${last.getFullYear()}`
  if (first.getMonth() !== last.getMonth()) return `${capitalize(monthOnly.format(first))} – ${monthOnly.format(last)} ${last.getFullYear()}`
  return capitalize(monthTitle.format(first)).replace(/\s?г\.$/, "")
}

const fullDay = new Intl.DateTimeFormat("ru-RU", { weekday: "long", day: "numeric", month: "long" })
export const formatFullDay = (date: Date) => capitalize(fullDay.format(date))
export const weekdayShortNames = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"]
export const monthNames = Array.from({ length: 12 }, (_, month) => capitalize(monthOnly.format(new Date(2026, month, 1))))

export function tasksOnDay(rows: TaskRow[], day: Date): TaskRow[] {
  const result: TaskRow[] = []
  for (const row of rows) {
    if (row.recurrence) {
      // Every occurrence is its own chip on its own day, never one long event.
      if (row.occursOn ? row.occursOn(day) : occursOn(row.recurrence, day)) result.push({ ...row, occurrenceDate: toIsoDay(day) })
      continue
    }
    const due = parseDay(row.dueDate)
    if (due !== null && isSameDay(due, day)) result.push(row)
  }
  return result
}

export function meetingsOnDay(meetings: Meeting[], day: Date): Meeting[] {
  const iso = toIsoDay(day)
  return meetings.filter((meeting) => meeting.date === iso).sort((a, b) => minutesOf(a.start) - minutesOf(b.start) || minutesOf(a.end) - minutesOf(b.end))
}

export type PositionedMeeting<T extends { start: string; end: string } = Meeting> = { meeting: T; column: number; columns: number }

// Overlapping items of one day (own meetings and other employees' busy blocks alike) are split into side-by-side columns inside their overlap cluster.
export function layoutMeetings<T extends { start: string; end: string }>(meetings: T[]): PositionedMeeting<T>[] {
  const sorted = [...meetings].sort((a, b) => minutesOf(a.start) - minutesOf(b.start) || minutesOf(b.end) - minutesOf(a.end))
  const result: PositionedMeeting<T>[] = []
  let cluster: { meeting: T; column: number }[] = []
  let clusterEnd = -1
  let columnEnds: number[] = []

  const flush = () => {
    for (const item of cluster) result.push({ ...item, columns: columnEnds.length })
    cluster = []
    columnEnds = []
  }

  for (const meeting of sorted) {
    const start = minutesOf(meeting.start)
    const end = Math.max(minutesOf(meeting.end), start + 15)
    if (cluster.length > 0 && start >= clusterEnd) flush()
    let column = columnEnds.findIndex((columnEnd) => columnEnd <= start)
    if (column === -1) {
      column = columnEnds.length
      columnEnds.push(end)
    } else columnEnds[column] = end
    cluster.push({ meeting, column })
    clusterEnd = cluster.length === 1 ? end : Math.max(clusterEnd, end)
  }
  flush()
  return result
}

export const seedMeetings: Meeting[] = [
  { id: "m-1", title: "Планёрка отдела продаж", date: "2026-12-01", start: "09:30", end: "10:15", participants: ["Андрей Лапшинов", "Игорь Токарев"], location: "Переговорная 2", description: "Итоги ноября и план на декабрь." },
  { id: "m-2", title: "Созвон с заказчиком по ТЗ", date: "2026-12-02", start: "14:00", end: "15:00", participants: ["Леонид Случевский"], location: "https://meet.example.com/tz-review", description: "Уточнение технического задания." },
  { id: "m-3", title: "Выезд на объект", date: "2026-12-03", start: "11:00", end: "14:30", participants: ["Алексей Тютюнков", "Ринат Желетдинов"], location: "Объект заказчика, Казань", description: "Предварительный осмотр, замеры, фотофиксация." },
  { id: "m-4", title: "Планёрка отдела продаж", date: "2026-12-08", start: "09:30", end: "10:15", participants: ["Андрей Лапшинов", "Игорь Токарев", "Муслим Саидгариев"], location: "Переговорная 2", description: "Статус по активным сделкам." },
  { id: "m-5", title: "Презентация КП", date: "2026-12-08", start: "11:00", end: "12:30", participants: ["Муслим Саидгариев", "Леонид Случевский"], location: "https://meet.example.com/kp-demo", description: "Показ коммерческого предложения клиенту." },
  { id: "m-6", title: "Обед с партнёрами", date: "2026-12-08", start: "12:00", end: "13:00", participants: ["Игорь Боблак"], location: "Ресторан «Волга»", description: "" },
  { id: "m-7", title: "Согласование договора", date: "2026-12-08", start: "16:00", end: "17:00", participants: ["Муслим Саидгариев"], location: "Кабинет юриста", description: "Правки по разделу об оплате." },
  { id: "m-8", title: "Совещание по проекту", date: "2026-12-09", start: "10:00", end: "11:30", participants: ["Андрей Лапшинов", "Алексей Тютюнков", "Игорь Токарев"], location: "Переговорная 1", description: "Распределение задач на этап проектирования." },
  { id: "m-9", title: "Звонок поставщику", date: "2026-12-09", start: "10:30", end: "11:00", participants: ["Ринат Желетдинов"], location: "Телефон", description: "Сроки поставки оборудования." },
  { id: "m-10", title: "Ревью задач недели", date: "2026-12-09", start: "10:45", end: "12:00", participants: ["Муслим Саидгариев", "Игорь Боблак"], location: "Переговорная 3", description: "" },
  { id: "m-11", title: "Обучение: новый регламент", date: "2026-12-10", start: "15:00", end: "16:30", participants: ["Леонид Случевский", "Игорь Токарев", "Ринат Желетдинов"], location: "Учебный класс", description: "Регламент работы с лидами." },
  { id: "m-12", title: "1:1 с руководителем", date: "2026-12-11", start: "12:00", end: "12:30", participants: ["Андрей Лапшинов"], location: "Кабинет директора", description: "" },
  { id: "m-13", title: "Демонстрация объекта клиенту", date: "2026-12-14", start: "13:00", end: "15:00", participants: ["Муслим Саидгариев", "Алексей Тютюнков"], location: "Объект заказчика, Набережные Челны", description: "" },
  { id: "m-14", title: "Планёрка отдела продаж", date: "2026-12-15", start: "09:30", end: "10:15", participants: ["Андрей Лапшинов", "Игорь Токарев"], location: "Переговорная 2", description: "" },
  { id: "m-15", title: "Встреча по бюджету 2027", date: "2026-12-16", start: "11:00", end: "13:00", participants: ["Андрей Лапшинов", "Игорь Боблак", "Муслим Саидгариев"], location: "Переговорная 1", description: "Планирование бюджета отдела на следующий год." },
  { id: "m-16", title: "Созвон с подрядчиком", date: "2026-12-17", start: "16:30", end: "17:15", participants: ["Ринат Желетдинов"], location: "https://meet.example.com/contractor", description: "" },
  { id: "m-17", title: "Корпоративный завтрак", date: "2026-12-18", start: "09:00", end: "10:00", participants: ["Андрей Лапшинов", "Леонид Случевский", "Игорь Токарев", "Алексей Тютюнков"], location: "Кухня, 2 этаж", description: "" },
  { id: "m-18", title: "Подведение итогов года", date: "2026-12-22", start: "14:00", end: "16:00", participants: ["Андрей Лапшинов", "Муслим Саидгариев", "Игорь Боблак"], location: "Большой зал", description: "Итоги 2026 и цели на 2027." },
  { id: "m-19", title: "Новогодний корпоратив", date: "2026-12-25", start: "18:00", end: "21:00", participants: [], location: "Банкетный зал «Кремлёвский»", description: "" },
  { id: "m-20", title: "Планирование января", date: "2026-12-29", start: "10:00", end: "11:00", participants: ["Андрей Лапшинов", "Муслим Саидгариев"], location: "Переговорная 2", description: "" },
]
