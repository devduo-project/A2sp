import { addDays, addWeeks, format, parseISO, startOfWeek } from "date-fns"
import type { WeekRelation } from "./types"

const MONTHS_GEN = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"]
const MONTHS_SHORT = ["янв", "фев", "мар", "апр", "мая", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"]
export const MONTHS_NOM = ["Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"]
export const WEEKDAYS = ["Понедельник", "Вторник", "Среда", "Четверг", "Пятница"]
export const WEEKDAYS_SHORT = ["Пн", "Вт", "Ср", "Чт", "Пт"]

export const toKey = (date: Date) => format(date, "yyyy-MM-dd")
export const parseKey = (key: string) => parseISO(key)
export const weekKeyOf = (date: Date) => toKey(startOfWeek(date, { weekStartsOn: 1 }))
export const shiftWeek = (key: string, count: number) => toKey(addWeeks(parseKey(key), count))
export const dayDate = (key: string, day: number) => addDays(parseKey(key), day)

export function formatWeekRange(key: string) {
  const start = parseKey(key)
  const end = addDays(start, 6)
  const sameMonth = start.getMonth() === end.getMonth()
  if (sameMonth) return `${start.getDate()} – ${end.getDate()} ${MONTHS_GEN[end.getMonth()]} ${end.getFullYear()}`
  const sameYear = start.getFullYear() === end.getFullYear()
  const left = `${start.getDate()} ${MONTHS_SHORT[start.getMonth()]}${sameYear ? "" : ` ${start.getFullYear()}`}`
  return `${left} – ${end.getDate()} ${MONTHS_SHORT[end.getMonth()]} ${end.getFullYear()}`
}

export function dayHeader(key: string, day: number) {
  const date = dayDate(key, day)
  return `${WEEKDAYS_SHORT[day]}, ${date.getDate()} ${MONTHS_SHORT[date.getMonth()]}`
}

export function dayLong(key: string, day: number) {
  const date = dayDate(key, day)
  return `${WEEKDAYS[day]}, ${date.getDate()} ${MONTHS_GEN[date.getMonth()]}`
}

export function dayShortDate(key: string, day: number) {
  const date = dayDate(key, day)
  return `${date.getDate()} ${MONTHS_SHORT[date.getMonth()]}`
}

export function formatDue(date: Date) {
  return `${date.getDate()} ${MONTHS_SHORT[date.getMonth()]}`
}

export function weekRelation(key: string, todayKey: string): WeekRelation {
  if (key === todayKey) return "current"
  return key < todayKey ? "past" : "future"
}

export function todayDayIndex(now = new Date()) {
  const js = now.getDay()
  return js === 0 ? 4 : Math.min(js - 1, 4)
}

export function weekOverlapsMonth(key: string, year: number, month: number | null) {
  const start = parseKey(key)
  const end = addDays(start, 6)
  const hits = (d: Date) => d.getFullYear() === year && (month === null || d.getMonth() === month)
  return hits(start) || hits(end)
}
