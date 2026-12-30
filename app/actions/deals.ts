"use server"

import { asc, eq, sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { crmDeals, leadTasks, leads, type DealData } from "@/lib/db/schema"
import { INITIAL_DEAL_STAGE, dealBasisOptions, normalizeDealStage } from "@/lib/deal-stages"
import { COMPLETED_STATUS, appendHistory, historyEntry } from "@/lib/lead-details"
import type { Lead } from "@/components/lead-card"

export type DealRecord = {
  id: string
  leadId: string
  stage: string
  basis: string
  createdAt: string
} & DealData

const FIRST_DEAL_NUMBER = 25001

async function ensureDealsTable() {
  const create = () =>
    db.execute(sql`CREATE TABLE IF NOT EXISTS crm_deals (
      id text PRIMARY KEY,
      lead_id text NOT NULL UNIQUE,
      stage text NOT NULL,
      position integer NOT NULL DEFAULT 0,
      basis text NOT NULL,
      data jsonb NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    )`)
  try {
    await create()
  } catch (error) {
    // Concurrent CREATE TABLE IF NOT EXISTS can race on the Postgres catalog; the table exists once the winner finishes.
    const code = (error as { code?: string })?.code
    if (code !== "23505" && code !== "42P07") throw error
    await create()
  }
}

const toRecord = (row: typeof crmDeals.$inferSelect): DealRecord => ({
  ...row.data,
  id: row.id,
  leadId: row.leadId,
  stage: normalizeDealStage(row.stage),
  basis: row.basis,
  createdAt: row.createdAt.toISOString(),
})

export async function getDeals(): Promise<DealRecord[]> {
  await ensureDealsTable()
  const rows = await db.select().from(crmDeals).orderBy(asc(crmDeals.position), asc(crmDeals.createdAt))
  return rows.map(toRecord)
}

export type ConvertToDealResult =
  | { ok: true; deal: DealRecord; lead: Lead }
  | { ok: false; error: string }

// Completes the "choose the basis" task and turns its lead into a deal in one transaction.
export async function convertTaskToDeal(taskId: number, basisId: string): Promise<ConvertToDealResult> {
  const basis = dealBasisOptions.find((option) => option.id === basisId)
  if (!Number.isInteger(taskId) || !basis) return { ok: false, error: "Выберите основание для перехода в сделку" }

  try {
    await ensureDealsTable()
    return await db.transaction(async (tx) => {
      const [task] = await tx.select().from(leadTasks).where(eq(leadTasks.id, taskId))
      if (!task) return { ok: false as const, error: "Задача не найдена" }

      const [lead] = await tx.select().from(leads).where(eq(leads.id, task.leadId)).for("update")
      if (!lead) return { ok: false as const, error: "Лид не найден" }

      const key = String(taskId)
      const meta = lead.data.details?.taskMeta?.[key]
      if (meta?.kind !== "deal-basis") return { ok: false as const, error: "Эта задача не связана с переходом в сделку" }

      const existing = await tx.select().from(crmDeals).where(eq(crmDeals.leadId, lead.id))
      if (existing[0] || lead.data.dealId) return { ok: false as const, error: "Лид уже переведён в сделку" }

      const [{ next }] = (await tx.execute(
        sql`SELECT COALESCE(MAX(NULLIF(regexp_replace(id, '\D', '', 'g'), '')::int), ${FIRST_DEAL_NUMBER - 1}) + 1 AS next FROM crm_deals`,
      )).rows as { next: number }[]
      const [{ position }] = (await tx.execute(
        sql`SELECT COALESCE(MAX(position), -1) + 1 AS position FROM crm_deals WHERE stage = ${INITIAL_DEAL_STAGE}`,
      )).rows as { position: number }[]

      const data: DealData = {
        company: lead.data.company,
        objectName: lead.data.objectName ?? "",
        service: lead.data.request ?? "",
        value: lead.data.value ?? "",
        owner: lead.data.owner ?? "",
        city: lead.data.city ?? "",
        direction: lead.data.direction,
      }
      const [created] = await tx
        .insert(crmDeals)
        .values({ id: `СД-${next}`, leadId: lead.id, stage: INITIAL_DEAL_STAGE, position: Number(position), basis: basis.id, data })
        .returning()

      const details = appendHistory(
        {
          ...lead.data.details,
          taskMeta: {
            ...lead.data.details?.taskMeta,
            [key]: { ...meta, status: COMPLETED_STATUS, dealBasis: basis.id, dealId: created.id },
          },
        },
        [historyEntry(`Лид переведён в сделку ${created.id}. Основание: ${basis.label}`)],
      )
      const nextData = { ...lead.data, dealId: created.id, details }
      await tx.update(leads).set({ data: nextData, updatedAt: sql`now()` }).where(eq(leads.id, lead.id))

      return {
        ok: true as const,
        deal: toRecord(created),
        lead: { ...nextData, id: lead.id, stage: lead.stage, createdAt: lead.createdAt } as Lead,
      }
    })
  } catch (error) {
    console.error("[deals] convert failed:", error)
    return { ok: false, error: "Не удалось перевести лид в сделку" }
  }
}
