"use server"

import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { isDealStage } from "@/lib/deal-stages"
import { emptyWorkplanState, workplanItemIds, workplanStageKeys, type DealWorkplanState } from "@/lib/deal-workplan"
import { employeeId, employeeNameById } from "@/lib/employees"

const DEAL_ID = /^СД-\d{3,}$/

async function ensureWorkplanTable() {
  const create = () =>
    db.execute(sql`CREATE TABLE IF NOT EXISTS crm_deal_workplans (
      deal_id text PRIMARY KEY,
      checked jsonb NOT NULL DEFAULT '{}'::jsonb,
      responsibles jsonb NOT NULL DEFAULT '{}'::jsonb,
      stage_override text,
      updated_at timestamptz NOT NULL DEFAULT now()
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

export async function getDealWorkplan(dealId: string): Promise<DealWorkplanState> {
  if (!DEAL_ID.test(dealId)) return emptyWorkplanState
  await ensureWorkplanTable()
  const { rows } = await db.execute(
    sql`SELECT checked, responsibles, stage_override FROM crm_deal_workplans WHERE deal_id = ${dealId}`,
  )
  const row = rows[0] as { checked: Record<string, boolean>; responsibles: Record<string, string[]>; stage_override: string | null } | undefined
  if (!row) return emptyWorkplanState
  return { checked: row.checked ?? {}, responsibles: row.responsibles ?? {}, stageOverride: row.stage_override }
}

export type WorkplanMutation = { ok: true } | { ok: false; error: string }

export async function setWorkplanItem(dealId: string, itemId: string, done: boolean): Promise<WorkplanMutation> {
  if (!DEAL_ID.test(dealId) || !workplanItemIds.has(itemId) || typeof done !== "boolean") {
    return { ok: false, error: "Некорректный пункт плана работ" }
  }
  try {
    await ensureWorkplanTable()
    await db.execute(sql`
      INSERT INTO crm_deal_workplans (deal_id, checked)
      VALUES (${dealId}, jsonb_build_object(${itemId}::text, ${done}::boolean))
      ON CONFLICT (deal_id) DO UPDATE SET
        checked = jsonb_set(crm_deal_workplans.checked, ARRAY[${itemId}]::text[], to_jsonb(${done}::boolean), true),
        updated_at = now()`)
    return { ok: true }
  } catch (error) {
    console.error("[deal-workplan] item update failed:", error)
    return { ok: false, error: "Не удалось сохранить отметку" }
  }
}

export async function setStageResponsibles(dealId: string, stage: string, employeeNames: string[]): Promise<WorkplanMutation> {
  if (!DEAL_ID.test(dealId) || !workplanStageKeys.has(stage) || !Array.isArray(employeeNames)) {
    return { ok: false, error: "Некорректный этап" }
  }
  const names = [...new Set(employeeNames)]
  if (names.some((name) => !employeeNameById(employeeId(name)))) return { ok: false, error: "Сотрудник не найден" }
  const ids = JSON.stringify(names.map(employeeId))
  try {
    await ensureWorkplanTable()
    await db.execute(sql`
      INSERT INTO crm_deal_workplans (deal_id, responsibles)
      VALUES (${dealId}, jsonb_build_object(${stage}::text, ${ids}::jsonb))
      ON CONFLICT (deal_id) DO UPDATE SET
        responsibles = jsonb_set(crm_deal_workplans.responsibles, ARRAY[${stage}]::text[], ${ids}::jsonb, true),
        updated_at = now()`)
    return { ok: true }
  } catch (error) {
    console.error("[deal-workplan] responsibles update failed:", error)
    return { ok: false, error: "Не удалось сохранить ответственных" }
  }
}

// Deals created from leads live in crm_deals; demo deals have no row there, so their stage is kept next to the work plan.
export async function moveDealStage(dealId: string, stage: string): Promise<WorkplanMutation> {
  if (!DEAL_ID.test(dealId) || !isDealStage(stage)) return { ok: false, error: "Некорректная стадия" }
  try {
    await ensureWorkplanTable()
    const { rows } = await db.execute(sql`
      UPDATE crm_deals
      SET stage = ${stage},
          position = (SELECT COALESCE(MAX(position), -1) + 1 FROM crm_deals WHERE stage = ${stage})
      WHERE id = ${dealId}
      RETURNING id`)
    if (rows.length === 0) {
      await db.execute(sql`
        INSERT INTO crm_deal_workplans (deal_id, stage_override) VALUES (${dealId}, ${stage})
        ON CONFLICT (deal_id) DO UPDATE SET stage_override = ${stage}, updated_at = now()`)
    }
    return { ok: true }
  } catch (error) {
    console.error("[deal-workplan] stage move failed:", error)
    return { ok: false, error: "Не удалось изменить стадию сделки" }
  }
}
