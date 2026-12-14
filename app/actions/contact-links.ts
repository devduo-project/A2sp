"use server"

import { and, asc, eq, isNull, ne, sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { contactCompanyLinks, leadContacts, leads } from "@/lib/db/schema"
import { demoCompanies } from "@/lib/company-registry-demo"
import type { ContactLink, ContactLinkResult } from "@/lib/contact-links"

type Executor = Pick<typeof db, "select" | "insert" | "update" | "execute">

let tableReady: Promise<void> | undefined

async function createTable() {
  await db.execute(sql`CREATE TABLE IF NOT EXISTS contact_company_links (
    id serial PRIMARY KEY,
    contact_key text NOT NULL,
    company_name text NOT NULL,
    started_at timestamptz,
    ended_at timestamptz,
    is_primary boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now()
  )`)
  await db.execute(sql`CREATE INDEX IF NOT EXISTS contact_company_links_contact_idx ON contact_company_links (contact_key)`)
  // A contact has at most one active company at a time; the database enforces it even for concurrent requests.
  await db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS contact_company_links_one_active_idx ON contact_company_links (contact_key) WHERE ended_at IS NULL`)
}

function ensureTable() {
  tableReady ??= createTable().catch(async (error) => {
    tableReady = undefined
    // Two concurrent CREATE ... IF NOT EXISTS can race on the Postgres catalog; the objects exist once the winner finishes.
    const code = (error as { code?: string })?.code
    if (code !== "23505" && code !== "42P07") throw error
    await createTable()
  })
  return tableReady
}

const text = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "")

function toLink(row: typeof contactCompanyLinks.$inferSelect): ContactLink {
  return {
    id: row.id,
    contactKey: row.contactKey,
    companyName: row.companyName,
    startedAt: row.startedAt?.toISOString() ?? null,
    endedAt: row.endedAt?.toISOString() ?? null,
    isPrimary: row.isPrimary,
  }
}

async function loadAll(executor: Executor) {
  const rows = await executor.select().from(contactCompanyLinks).orderBy(asc(contactCompanyLinks.id))
  return rows.map(toLink)
}

export async function getContactLinks(): Promise<ContactLink[]> {
  await ensureTable()
  return loadAll(db)
}

// The company a contact belongs to before any relationship change was recorded.
async function resolveBaseCompany(executor: Executor, contactKey: string): Promise<string | null> {
  const saved = contactKey.match(/^saved-(\d+)$/)
  if (saved) {
    const [row] = await executor.select({ company: sql<string | null>`${leads.data}->>'company'` })
      .from(leadContacts)
      .innerJoin(leads, eq(leads.id, leadContacts.leadId))
      .where(eq(leadContacts.id, Number(saved[1])))
      .limit(1)
    return row?.company?.trim() || null
  }
  if (contactKey.startsWith("lead-contact-")) {
    const [row] = await executor.select({ company: sql<string | null>`${leads.data}->>'company'` })
      .from(leads)
      .where(eq(leads.id, contactKey.slice("lead-contact-".length)))
      .limit(1)
    return row?.company?.trim() || null
  }
  return demoCompanies.find((company) => company.contacts.some((contact) => contact.id === contactKey))?.legalName ?? null
}

async function companyExists(executor: Executor, name: string) {
  if (demoCompanies.some((company) => company.legalName === name)) return true
  const [lead] = await executor.select({ id: leads.id }).from(leads).where(sql`btrim(${leads.data}->>'company') = ${name}`).limit(1)
  if (lead) return true
  const result = await executor.execute(sql`SELECT 1 FROM companies WHERE legal_name = ${name} LIMIT 1`)
  return result.rows.length > 0
}

async function lockContact(executor: Executor, contactKey: string) {
  await executor.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${contactKey}))`)
}

// Turns the implicit relationship with the lead's company into a stored row so every later change is explicit.
async function materialize(executor: Executor, contactKey: string) {
  const existing = await executor.select({ id: contactCompanyLinks.id }).from(contactCompanyLinks).where(eq(contactCompanyLinks.contactKey, contactKey)).limit(1)
  if (existing.length) return
  const base = await resolveBaseCompany(executor, contactKey)
  if (!base) throw new Error("Контакт не найден")
  await executor.insert(contactCompanyLinks).values({ contactKey, companyName: base })
}

async function activeLink(executor: Executor, contactKey: string) {
  const [row] = await executor.select().from(contactCompanyLinks).where(and(eq(contactCompanyLinks.contactKey, contactKey), isNull(contactCompanyLinks.endedAt))).limit(1)
  return row
}

function failure(error: unknown, fallback: string): ContactLinkResult {
  console.error("[contact-links]", error)
  const message = error instanceof ExpectedError ? error.message : fallback
  return { ok: false, error: message }
}

class ExpectedError extends Error {}

function validKey(value: unknown) {
  const key = text(value, 200)
  if (!key) throw new ExpectedError("Некорректный контакт")
  return key
}

function validCompany(value: unknown) {
  const name = text(value, 300)
  if (!name) throw new ExpectedError("Не указана компания")
  return name
}

export async function disconnectContactFromCompany(contactKeyInput: string, companyInput: string): Promise<ContactLinkResult> {
  try {
    const contactKey = validKey(contactKeyInput)
    const companyName = validCompany(companyInput)
    await ensureTable()
    const links = await db.transaction(async (tx) => {
      await lockContact(tx, contactKey)
      await materialize(tx, contactKey)
      const active = await activeLink(tx, contactKey)
      if (active && active.companyName === companyName) {
        await tx.update(contactCompanyLinks).set({ endedAt: new Date(), isPrimary: false }).where(eq(contactCompanyLinks.id, active.id))
      }
      return loadAll(tx)
    })
    return { ok: true, links }
  } catch (error) {
    return failure(error, "Не удалось отвязать контакт. Попробуйте ещё раз")
  }
}

export async function connectContactToCompany(contactKeyInput: string, companyInput: string, replaceActive: boolean): Promise<ContactLinkResult> {
  try {
    const contactKey = validKey(contactKeyInput)
    const companyName = validCompany(companyInput)
    await ensureTable()
    const links = await db.transaction(async (tx) => {
      await lockContact(tx, contactKey)
      if (!(await companyExists(tx, companyName))) throw new ExpectedError("Компания не найдена")
      await materialize(tx, contactKey)
      const active = await activeLink(tx, contactKey)
      if (active?.companyName === companyName) return loadAll(tx)
      if (active) {
        if (!replaceActive) throw new ExpectedError(`Контакт сейчас привязан к «${active.companyName}». Подтвердите смену компании`)
        await tx.update(contactCompanyLinks).set({ endedAt: new Date(), isPrimary: false }).where(eq(contactCompanyLinks.id, active.id))
      }
      const now = new Date()
      await tx.insert(contactCompanyLinks).values({ contactKey, companyName, startedAt: now })
      return loadAll(tx)
    })
    return { ok: true, links }
  } catch (error) {
    return failure(error, "Не удалось привязать контакт. Попробуйте ещё раз")
  }
}

export async function setPrimaryContact(contactKeyInput: string, companyInput: string): Promise<ContactLinkResult> {
  try {
    const contactKey = validKey(contactKeyInput)
    const companyName = validCompany(companyInput)
    await ensureTable()
    const links = await db.transaction(async (tx) => {
      await lockContact(tx, contactKey)
      await materialize(tx, contactKey)
      const active = await activeLink(tx, contactKey)
      if (!active || active.companyName !== companyName) throw new ExpectedError("Контакт больше не связан с этой компанией")
      await tx.update(contactCompanyLinks).set({ isPrimary: false })
        .where(and(eq(contactCompanyLinks.companyName, companyName), isNull(contactCompanyLinks.endedAt), ne(contactCompanyLinks.id, active.id)))
      await tx.update(contactCompanyLinks).set({ isPrimary: true }).where(eq(contactCompanyLinks.id, active.id))
      return loadAll(tx)
    })
    return { ok: true, links }
  } catch (error) {
    return failure(error, "Не удалось назначить основной контакт. Попробуйте ещё раз")
  }
}
