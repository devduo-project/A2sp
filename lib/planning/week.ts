export const WORK_MINUTES_PER_DAY = 8 * 60
export const WORK_DAYS = 5
export const WEEK_CAPACITY_MINUTES = WORK_MINUTES_PER_DAY * WORK_DAYS

export const DAY_SHORT = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"]
export const DAY_FULL = ["Понедельник", "Вторник", "Среда", "Четверг", "Пятница", "Суббота", "Воскресенье"]
const MONTHS_GEN = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"]
const MONTHS_SHORT = ["янв", "фев", "мар", "апр", "мая", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"]
export const MONTHS_NOM = ["Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"]

export function toKey(date: Date) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, "0")
  const d = String(date.getDate()).padStart(2, "0")
  return `${y}-${m}-${d}`
}

export function fromKey(key: string) {
  const [y, m, d] = key.split("-").map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(date: Date, days: number) {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next
}

export function weekKeyOf(date: Date) {
  const offset = (date.getDay() + 6) % 7
  return toKey(addDays(new Date(date.getFullYear(), date.getMonth(), date.getDate()), -offset))
}

export function shiftWeek(weekKey: string, weeks: number) {
  return toKey(addDays(fromKey(weekKey), weeks * 7))
}

export function dayDate(weekKey: string, day: number) {
  return addDays(fromKey(weekKey), day)
}

export function dayDateLabel(weekKey: string, day: number) {
  const date = dayDate(weekKey, day)
  return `${date.getDate()} ${MONTHS_SHORT[date.getMonth()]}`
}

export function dayFullLabel(weekKey: string, day: number) {
  const date = dayDate(weekKey, day)
  return `${DAY_FULL[day]}, ${date.getDate()} ${MONTHS_GEN[date.getMonth()]}`
}

export function weekRangeLabel(weekKey: string) {
  const start = fromKey(weekKey)
  const end = addDays(start, 6)
  if (start.getMonth() === end.getMonth()) return `${start.getDate()} – ${end.getDate()} ${MONTHS_GEN[end.getMonth()]} ${end.getFullYear()}`
  if (start.getFullYear() === end.getFullYear()) return `${start.getDate()} ${MONTHS_SHORT[start.getMonth()]} – ${end.getDate()} ${MONTHS_SHORT[end.getMonth()]} ${end.getFullYear()}`
  return `${start.getDate()} ${MONTHS_SHORT[start.getMonth()]} ${start.getFullYear()} – ${end.getDate()} ${MONTHS_SHORT[end.getMonth()]} ${end.getFullYear()}`
}

export function formatDeadline(date: Date) {
  return `${date.getDate()} ${MONTHS_GEN[date.getMonth()]}`
}

export type WeekPhase = "past" | "current" | "future"

export function weekPhase(weekKey: string, currentWeekKey: string): WeekPhase {
  if (weekKey < currentWeekKey) return "past"
  if (weekKey > currentWeekKey) return "future"
  return "current"
}

export function formatMinutes(total: number) {
  const minutes = Math.max(0, Math.round(total))
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h && m) return `${h} ч ${m} мин`
  if (h) return `${h} ч`
  if (m) return `${m} мин`
  return "0 ч"
}

export function formatHoursShort(total: number) {
  const hours = Math.round((total / 60) * 10) / 10
  return `${String(hours).replace(".", ",")} ч`
}

export function pluralRu(n: number, one: string, few: string, many: string) {
  const abs = Math.abs(n) % 100
  const last = abs % 10
  if (abs > 10 && abs < 20) return many
  if (last > 1 && last < 5) return few
  if (last === 1) return one
  return many
}

export function weeksOfMonth(year: number, month: number | "all") {
  const result: string[] = []
  const first = weekKeyOf(new Date(year, month === "all" ? 0 : month, 1))
  const cursor = fromKey(first)
  for (let guard = 0; guard < 60; guard += 1) {
    const matches = month === "all" ? cursor.getFullYear() === year : cursor.getFullYear() === year && cursor.getMonth() === month
    if (matches) result.push(toKey(cursor))
    if (cursor.getFullYear() > year || (month !== "all" && cursor.getFullYear() === year && cursor.getMonth() > month)) break
    cursor.setDate(cursor.getDate() + 7)
  }
  return result
}
