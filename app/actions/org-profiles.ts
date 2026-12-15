"use server"

import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { orgEmployeeProfiles } from "@/lib/db/schema"
import { OrgError, getOrgActor, requirePermission } from "@/lib/org/permissions"
import {
  MAX_MESSENGERS,
  MAX_PHOTO_CHARS,
  isValidEmail,
  isValidPhone,
  normalizeMessengerUrl,
  registrationFields,
  type EmployeeMessenger,
  type EmployeeProfile,
  type ProfileResult,
} from "@/lib/org/profile"

let ready: Promise<void> | undefined

function ensureTable() {
  ready ??= db
    .execute(sql`CREATE TABLE IF NOT EXISTS org_employee_profiles (
      employee_id integer PRIMARY KEY,
      email text NOT NULL DEFAULT '',
      phone text NOT NULL DEFAULT '',
      messengers jsonb NOT NULL DEFAULT '[]'::jsonb,
      registration jsonb NOT NULL DEFAULT '{}'::jsonb,
      photo_data text,
      photo_updated_at timestamptz,
      updated_at timestamptz NOT NULL DEFAULT now()
    )`)
    .then(() => undefined)
    .catch((error) => {
      ready = undefined
      throw error
    })
  return ready
}

async function loadProfiles(): Promise<EmployeeProfile[]> {
  const rows = await db
    .select({
      employeeId: orgEmployeeProfiles.employeeId,
      email: orgEmployeeProfiles.email,
      phone: orgEmployeeProfiles.phone,
      messengers: orgEmployeeProfiles.messengers,
      registration: orgEmployeeProfiles.registration,
      photoUpdatedAt: orgEmployeeProfiles.photoUpdatedAt,
      hasPhoto: sql<boolean>`${orgEmployeeProfiles.photoData} IS NOT NULL`,
    })
    .from(orgEmployeeProfiles)
  return rows.map((row) => ({
    employeeId: row.employeeId,
    email: row.email,
    phone: row.phone,
    messengers: row.messengers ?? [],
    registration: row.registration ?? {},
    photoVersion: row.hasPhoto && row.photoUpdatedAt ? row.photoUpdatedAt.getTime() : null,
  }))
}

export async function getEmployeeProfiles(): Promise<EmployeeProfile[]> {
  await ensureTable()
  return loadProfiles()
}

async function mutateProfile(employeeId: number, values: Partial<typeof orgEmployeeProfiles.$inferInsert>): Promise<ProfileResult> {
  try {
    await ensureTable()
    const actor = await getOrgActor()
    requirePermission(actor, "assignments")
    if (!Number.isInteger(employeeId) || employeeId <= 0) throw new OrgError("Сотрудник не найден")
    const exists = await db.execute(sql`SELECT 1 FROM org_employees WHERE id = ${employeeId}`)
    if (exists.rows.length === 0) throw new OrgError("Сотрудник не найден")
    const now = new Date()
    await db
      .insert(orgEmployeeProfiles)
      .values({ employeeId, ...values, updatedAt: now })
      .onConflictDoUpdate({ target: orgEmployeeProfiles.employeeId, set: { ...values, updatedAt: now } })
    return { ok: true, profiles: await loadProfiles() }
  } catch (error) {
    if (error instanceof OrgError) return { ok: false, error: error.message }
    console.error("Employee profile mutation failed:", error)
    return { ok: false, error: "Не удалось сохранить изменения" }
  }
}

const clean = (value: unknown, max: number) => (typeof value === "string" ? value.trim().replace(/\s+/g, " ").slice(0, max) : "")

export async function saveEmployeeContacts(input: { employeeId: number; email: string; phone: string }): Promise<ProfileResult> {
  const email = clean(input.email, 200)
  const phone = clean(input.phone, 40)
  if (!isValidEmail(email)) return { ok: false, error: "Укажите корректный адрес электронной почты" }
  if (!isValidPhone(phone)) return { ok: false, error: "Укажите корректный номер телефона" }
  return mutateProfile(input.employeeId, { email, phone })
}

export async function saveEmployeeMessengers(input: { employeeId: number; messengers: EmployeeMessenger[] }): Promise<ProfileResult> {
  const source = Array.isArray(input.messengers) ? input.messengers.slice(0, MAX_MESSENGERS) : []
  const messengers: EmployeeMessenger[] = []
  for (const item of source) {
    const name = clean(item?.name, 60)
    const rawUrl = clean(item?.url, 300)
    if (!name && !rawUrl) continue
    if (!name) return { ok: false, error: "Укажите название мессенджера" }
    const url = normalizeMessengerUrl(rawUrl)
    if (!url) return { ok: false, error: `Некорректная ссылка для «${name}»` }
    messengers.push({ id: clean(item?.id, 40) || crypto.randomUUID(), name, url })
  }
  return mutateProfile(input.employeeId, { messengers })
}

export async function saveEmployeeRegistration(input: { employeeId: number; values: Record<string, string> }): Promise<ProfileResult> {
  const values: Record<string, string> = {}
  for (const field of registrationFields) {
    const value = clean(input.values?.[field.key], 300)
    if (field.type === "date" && value && !/^\d{4}-\d{2}-\d{2}$/.test(value)) return { ok: false, error: `Некорректная дата: ${field.label}` }
    if (value) values[field.key] = value
  }
  return mutateProfile(input.employeeId, { registration: values })
}

export async function saveEmployeePhoto(input: { employeeId: number; dataUrl: string }): Promise<ProfileResult> {
  const dataUrl = typeof input.dataUrl === "string" ? input.dataUrl : ""
  if (!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(dataUrl)) return { ok: false, error: "Поддерживаются только изображения JPG, PNG и WebP" }
  if (dataUrl.length > MAX_PHOTO_CHARS) return { ok: false, error: "Фотография слишком большая" }
  return mutateProfile(input.employeeId, { photoData: dataUrl, photoUpdatedAt: new Date() })
}

export async function removeEmployeePhoto(employeeId: number): Promise<ProfileResult> {
  return mutateProfile(employeeId, { photoData: null, photoUpdatedAt: null })
}
