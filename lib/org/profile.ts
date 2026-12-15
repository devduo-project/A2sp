import type { OrgIndex } from "@/lib/org/stats"
import type { OrgEmployee, OrgUnit } from "@/lib/org/types"

export type EmployeeMessenger = { id: string; name: string; url: string }

export type EmployeeProfile = {
  employeeId: number
  email: string
  phone: string
  messengers: EmployeeMessenger[]
  registration: Record<string, string>
  photoVersion: number | null
}

export type ProfileResult = { ok: true; profiles: EmployeeProfile[] } | { ok: false; error: string }

export const emptyProfile = (employeeId: number): EmployeeProfile => ({ employeeId, email: "", phone: "", messengers: [], registration: {}, photoVersion: null })

export const registrationFields = [
  { key: "birthDate", label: "Дата рождения", type: "date" },
  { key: "hireDate", label: "Дата приёма на работу", type: "date" },
  { key: "passport", label: "Паспорт (серия и номер)", type: "text" },
  { key: "passportIssued", label: "Кем и когда выдан", type: "text" },
  { key: "registrationAddress", label: "Адрес регистрации", type: "text" },
  { key: "inn", label: "ИНН", type: "text" },
  { key: "snils", label: "СНИЛС", type: "text" },
] as const

export const messengerPresets = ["Telegram", "WhatsApp", "Viber", "Skype", "Slack", "Microsoft Teams"] as const

export const MAX_MESSENGERS = 12
export const MAX_PHOTO_CHARS = 400_000

const allowedSchemes = new Set(["http:", "https:", "tg:", "viber:", "whatsapp:", "skype:", "slack:", "msteams:"])

// Returns a safe, absolute URL or null. Bare domains such as "t.me/user" get https://; script-like schemes are rejected.
export function normalizeMessengerUrl(value: string): string | null {
  const text = value.trim()
  if (!text || text.length > 300) return null
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`
  try {
    const url = new URL(withScheme)
    if (!allowedSchemes.has(url.protocol)) return null
    if ((url.protocol === "http:" || url.protocol === "https:") && !url.hostname.includes(".")) return null
    return url.toString()
  } catch {
    return null
  }
}

export const isValidEmail = (value: string) => value === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
export const isValidPhone = (value: string) => value === "" || (/^[+\d][\d\s()\-]{4,24}$/.test(value) && value.replace(/\D/g, "").length >= 5)

// Employees are stored as one "Фамилия Имя Отчество" string; the profile edits it as separate parts.
export function splitFullName(fullName: string) {
  const [lastName = "", firstName = "", ...rest] = fullName.trim().split(/\s+/)
  return { lastName, firstName, patronymic: rest.join(" ") }
}

export const joinFullName = (parts: { lastName: string; firstName: string; patronymic: string }) =>
  [parts.lastName, parts.firstName, parts.patronymic].map((part) => part.trim()).filter(Boolean).join(" ")

export const initialsOf = (fullName: string) =>
  fullName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toLocaleUpperCase("ru-RU"))
    .join("")

export const photoUrl = (employeeId: number, version: number | null | undefined) => (version ? `/api/org/employees/${employeeId}/photo?v=${version}` : null)

export type EmployeeManager = { unit: OrgUnit; manager: OrgEmployee | null }

// The manager of an assignment is the nearest unit head, starting at the employee's own unit and moving up; the employee is never their own manager.
export function managersOf(index: OrgIndex, employeeId: number): EmployeeManager[] {
  const result: EmployeeManager[] = []
  const seenUnits = new Set<number>()
  for (const assignment of index.activeByEmployee.get(employeeId) ?? []) {
    const position = index.positionById.get(assignment.positionId)
    const unit = position ? index.unitById.get(position.unitId) : undefined
    if (!unit || seenUnits.has(unit.id)) continue
    seenUnits.add(unit.id)
    let manager: OrgEmployee | null = null
    let cursor: OrgUnit | undefined = unit
    const visited = new Set<number>()
    while (cursor && !visited.has(cursor.id)) {
      visited.add(cursor.id)
      if (cursor.headEmployeeId !== null && cursor.headEmployeeId !== employeeId) {
        manager = index.employeeById.get(cursor.headEmployeeId) ?? null
        if (manager) break
      }
      cursor = cursor.parentId !== null ? index.unitById.get(cursor.parentId) : undefined
    }
    result.push({ unit, manager })
  }
  return result
}
