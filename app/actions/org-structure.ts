"use server"

import { and, asc, desc, eq, inArray, sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { orgAssignments, orgEmployees, orgHistory, orgPositions, orgSubstitutions, orgUnits } from "@/lib/db/schema"
import { approvedStructure } from "@/lib/org/seed"
import { OrgError, allOrgPermissions, getOrgActor, requirePermission, toAccess, type OrgActor } from "@/lib/org/permissions"
import { formatDate, isIsoDate, isSubstitutionLive, substitutionStatus, wouldCreateCycle } from "@/lib/org/stats"
import {
  isLeadershipType,
  unitTypeValues,
  type OrgAccess,
  type OrgHistoryEvent,
  type OrgResult,
  type OrgSnapshot,
  type OrgSubstitution,
  type UnitType,
} from "@/lib/org/types"

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0]
type Executor = Pick<typeof db, "select">

let ready: Promise<void> | undefined

async function createTables() {
  await db.execute(sql`CREATE TABLE IF NOT EXISTS org_units (
    id serial PRIMARY KEY,
    name text NOT NULL,
    number text,
    type text NOT NULL,
    parent_id integer REFERENCES org_units(id),
    ckp text,
    head_employee_id integer,
    status text NOT NULL DEFAULT 'active',
    sort_order integer NOT NULL DEFAULT 0,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
  )`)
  await db.execute(sql`CREATE TABLE IF NOT EXISTS org_employees (
    id serial PRIMARY KEY,
    full_name text NOT NULL,
    status text NOT NULL DEFAULT 'active',
    is_key boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
  )`)
  await db.execute(sql`CREATE TABLE IF NOT EXISTS org_positions (
    id serial PRIMARY KEY,
    unit_id integer NOT NULL REFERENCES org_units(id),
    name text NOT NULL,
    headcount integer,
    status text NOT NULL DEFAULT 'active',
    sort_order integer NOT NULL DEFAULT 0,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
  )`)
  await db.execute(sql`CREATE TABLE IF NOT EXISTS org_assignments (
    id serial PRIMARY KEY,
    employee_id integer NOT NULL REFERENCES org_employees(id),
    position_id integer NOT NULL REFERENCES org_positions(id),
    started_at date NOT NULL,
    ended_at date,
    is_primary boolean,
    created_by text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now()
  )`)
  await db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS org_assignments_one_active_idx ON org_assignments (employee_id, position_id) WHERE ended_at IS NULL`)
  await db.execute(sql`CREATE TABLE IF NOT EXISTS org_substitutions (
    id serial PRIMARY KEY,
    substituted_employee_id integer NOT NULL REFERENCES org_employees(id),
    substitute_employee_id integer NOT NULL REFERENCES org_employees(id),
    position_id integer NOT NULL REFERENCES org_positions(id),
    unit_id integer NOT NULL REFERENCES org_units(id),
    start_date date NOT NULL,
    end_date date NOT NULL,
    basis text NOT NULL DEFAULT '',
    comment text NOT NULL DEFAULT '',
    manual_status text,
    created_by text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_by text NOT NULL DEFAULT '',
    updated_at timestamptz NOT NULL DEFAULT now()
  )`)
  await db.execute(sql`ALTER TABLE org_units ADD COLUMN IF NOT EXISTS deputy_employee_id integer`)
  await db.execute(sql`ALTER TABLE org_substitutions ALTER COLUMN position_id DROP NOT NULL`)
  await db.execute(sql`CREATE TABLE IF NOT EXISTS org_history (
    id serial PRIMARY KEY,
    object_type text NOT NULL,
    object_id text NOT NULL,
    unit_id integer,
    event_type text NOT NULL,
    old_value text,
    new_value text,
    actor text NOT NULL,
    comment text,
    created_at timestamptz NOT NULL DEFAULT now()
  )`)
  await db.execute(sql`CREATE INDEX IF NOT EXISTS org_history_unit_idx ON org_history (unit_id, created_at DESC)`)
  await db.execute(sql`CREATE TABLE IF NOT EXISTS org_meta (
    key text PRIMARY KEY,
    value text NOT NULL
  )`)
}

// Bump when seed.ts changes: the structure is reconciled once per version, so later manual edits are never overwritten.
const STRUCTURE_VERSION = "2"

// Brings the stored structure in line with seed.ts without deleting anything:
// missing units are added, an empty CKP is filled, a changed number is updated, positions and employees are untouched.
async function syncApprovedStructure() {
  await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(724001)`)
    const marker = await tx.execute(sql`SELECT value FROM org_meta WHERE key = 'structure_version'`)
    if (marker.rows[0]?.value === STRUCTURE_VERSION) return

    const actor: OrgActor = { name: "Система", permissions: new Set(allOrgPermissions), canView: true }
    const normalize = (text: string) => text.trim().toLowerCase().replaceAll("ё", "е")
    const stored = await tx.select().from(orgUnits)
    let [{ next }] = await tx.select({ next: sql<number>`coalesce(max(${orgUnits.sortOrder}), -1) + 1` }).from(orgUnits)
    const ids = new Map<string, number>()

    for (const item of approvedStructure) {
      const parentId = item.parent ? ids.get(item.parent)! : null
      const found = stored.find((unit) =>
        unit.parentId === parentId && (item.type === "company" ? unit.type === "company" : normalize(unit.name) === normalize(item.name)),
      )
      if (!found) {
        const [created] = await tx
          .insert(orgUnits)
          .values({ name: item.name, number: item.number ?? null, type: item.type, parentId, ckp: item.ckp ?? null, sortOrder: next++ })
          .returning()
        stored.push(created)
        ids.set(item.key, created.id)
        continue
      }
      ids.set(item.key, found.id)
      if (found.status !== "active") continue

      const changes: Partial<typeof orgUnits.$inferInsert> = {}
      if (item.number && found.number !== item.number) changes.number = item.number
      if (item.ckp && !found.ckp?.trim()) changes.ckp = item.ckp
      if (Object.keys(changes).length === 0) continue
      await tx.update(orgUnits).set({ ...changes, updatedAt: new Date() }).where(eq(orgUnits.id, found.id))
      if (changes.number) {
        await log(tx, actor, { objectType: "unit", objectId: found.id, unitId: found.id, eventType: "unit_number_changed", oldValue: found.number, newValue: changes.number, comment: "Обновление утверждённой структуры" })
      }
    }

    await tx.execute(sql`INSERT INTO org_meta (key, value) VALUES ('structure_version', ${STRUCTURE_VERSION}) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`)
  })
}

// Leadership nodes (owner, directors) hold exactly one position named after the node and one key employee.
// Idempotent: creates the missing position and, for older prototype data, collapses extra positions and employees without deleting any records.
async function syncLeadership(tx: Tx, actor: OrgActor, unitId: number) {
  const [unit] = await tx.select().from(orgUnits).where(eq(orgUnits.id, unitId)).limit(1)
  if (!unit || unit.status !== "active" || !isLeadershipType(unit.type)) return
  const today = todayInCompanyZone()
  const positions = await tx.select().from(orgPositions).where(and(eq(orgPositions.unitId, unit.id), eq(orgPositions.status, "active"))).orderBy(asc(orgPositions.id))
  const positionIds = positions.map((position) => position.id)
  const active = positionIds.length
    ? await tx.select().from(orgAssignments).where(and(inArray(orgAssignments.positionId, positionIds), sql`${orgAssignments.endedAt} IS NULL`)).orderBy(asc(orgAssignments.id))
    : []
  const employees = new Map((await tx.select().from(orgEmployees)).map((employee) => [employee.id, employee]))
  const main = positions.find((position) => same(position.name, unit.name)) ?? positions[0]
  const mainHolders = main ? active.filter((assignment) => assignment.positionId === main.id) : []
  const headId = unit.headEmployeeId !== null && employees.get(unit.headEmployeeId)?.status === "active" ? unit.headEmployeeId : null
  const holderIds = [...new Set(active.map((assignment) => assignment.employeeId))]

  let keyId: number | null
  if (positions.length === 1 && mainHolders.length <= 1) keyId = mainHolders[0]?.employeeId ?? headId
  else keyId = headId ?? holderIds.find((id) => employees.get(id)?.isKey) ?? (holderIds.length === 1 ? holderIds[0] : null)

  const note = "Автоматическая корректировка: у руководящей позиции один сотрудник"
  let mainId: number
  if (!main) {
    const [{ next }] = await tx.select({ next: sql<number>`coalesce(max(${orgPositions.sortOrder}), 0) + 1` }).from(orgPositions)
    const [created] = await tx.insert(orgPositions).values({ unitId: unit.id, name: unit.name, headcount: 1, sortOrder: next }).returning({ id: orgPositions.id })
    mainId = created.id
    await log(tx, actor, { objectType: "position", objectId: mainId, unitId: unit.id, eventType: "position_created", newValue: unit.name, comment: "Руководящая позиция создана автоматически" })
  } else {
    mainId = main.id
    if (main.name !== unit.name || main.headcount !== 1) {
      await tx.update(orgPositions).set({ name: unit.name, headcount: 1, updatedAt: new Date() }).where(eq(orgPositions.id, main.id))
      if (main.name !== unit.name) await log(tx, actor, { objectType: "position", objectId: main.id, unitId: unit.id, eventType: "position_renamed", oldValue: main.name, newValue: unit.name })
      if (main.headcount !== 1) await log(tx, actor, { objectType: "position", objectId: main.id, unitId: unit.id, eventType: "position_headcount_changed", oldValue: main.headcount === null ? null : String(main.headcount), newValue: "1" })
    }
  }

  let keyHeld = false
  let keyStartedAt: string | null = null
  for (const assignment of active) {
    const onMain = assignment.positionId === mainId
    if (onMain && assignment.employeeId === keyId) {
      keyHeld = true
      continue
    }
    if (!onMain && assignment.employeeId === keyId) keyStartedAt ??= assignment.startedAt
    const end = today < assignment.startedAt ? assignment.startedAt : today
    await tx.update(orgAssignments).set({ endedAt: end }).where(eq(orgAssignments.id, assignment.id))
    const position = positions.find((item) => item.id === assignment.positionId)
    await log(tx, actor, { objectType: "assignment", objectId: assignment.id, unitId: unit.id, eventType: "unassigned", oldValue: `${employees.get(assignment.employeeId)?.fullName ?? ""} — ${position?.name ?? ""}`, comment: note })
  }
  if (keyId !== null && !keyHeld) {
    const [created] = await tx.insert(orgAssignments).values({ employeeId: keyId, positionId: mainId, startedAt: keyStartedAt ?? today, createdBy: actor.name }).returning({ id: orgAssignments.id })
    await log(tx, actor, { objectType: "assignment", objectId: created.id, unitId: unit.id, eventType: "assigned", newValue: `${employees.get(keyId)?.fullName ?? ""} — ${unit.name}`, comment: note })
  }

  if (positionIds.length) {
    const substitutions = await tx.select().from(orgSubstitutions).where(inArray(orgSubstitutions.positionId, positionIds))
    for (const row of substitutions) {
      if (!isSubstitutionLive(substitutionStatus(toSubstitution(row), today))) continue
      if (row.positionId === mainId && row.substitutedEmployeeId === keyId) continue
      await tx.update(orgSubstitutions).set({ manualStatus: "cancelled", updatedBy: actor.name, updatedAt: new Date() }).where(eq(orgSubstitutions.id, row.id))
      await log(tx, actor, { objectType: "substitution", objectId: row.id, unitId: unit.id, eventType: "substitution_cancelled", comment: note })
    }
  }
  for (const extra of positions.filter((position) => position.id !== mainId)) {
    await tx.update(orgPositions).set({ status: "archived", updatedAt: new Date() }).where(eq(orgPositions.id, extra.id))
    await log(tx, actor, { objectType: "position", objectId: extra.id, unitId: unit.id, eventType: "position_archived", oldValue: extra.name, comment: note })
  }

  if (unit.headEmployeeId !== keyId) {
    await tx.update(orgUnits).set({ headEmployeeId: keyId, updatedAt: new Date() }).where(eq(orgUnits.id, unit.id))
    const nameOf = (id: number | null) => (id === null ? null : employees.get(id)?.fullName ?? null)
    await log(tx, actor, { objectType: "unit", objectId: unit.id, unitId: unit.id, eventType: "head_changed", oldValue: nameOf(unit.headEmployeeId), newValue: nameOf(keyId), comment: note })
  }
}

async function syncAllLeadership() {
  await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(724002)`)
    const actor: OrgActor = { name: "Система", permissions: new Set(allOrgPermissions), canView: true }
    const units = await tx.select({ id: orgUnits.id }).from(orgUnits).where(and(eq(orgUnits.status, "active"), inArray(orgUnits.type, ["owner", "general_director", "director"])))
    for (const unit of units) await syncLeadership(tx, actor, unit.id)
  })
}

function ensureOrg() {
  ready ??= createTables()
    .catch(async (error) => {
      // Concurrent CREATE ... IF NOT EXISTS can race on the catalog; the objects exist once the winner finishes.
      const code = (error as { code?: string })?.code
      if (code !== "23505" && code !== "42P07") throw error
      await createTables()
    })
    .then(syncApprovedStructure)
    .then(syncAllLeadership)
    .catch((error) => {
      ready = undefined
      throw error
    })
  return ready
}

function todayInCompanyZone() {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Moscow" }).format(new Date())
}

async function loadSnapshot(executor: Executor): Promise<OrgSnapshot> {
  const [units, positions, employees, assignments, substitutions] = await Promise.all([
    executor.select().from(orgUnits).orderBy(asc(orgUnits.sortOrder), asc(orgUnits.id)),
    executor.select().from(orgPositions).orderBy(asc(orgPositions.sortOrder), asc(orgPositions.id)),
    executor.select().from(orgEmployees).orderBy(asc(orgEmployees.fullName)),
    executor.select().from(orgAssignments).orderBy(asc(orgAssignments.id)),
    executor.select().from(orgSubstitutions).orderBy(desc(orgSubstitutions.startDate), desc(orgSubstitutions.id)),
  ])
  return {
    today: todayInCompanyZone(),
    units: units.map((row) => ({
      id: row.id,
      name: row.name,
      number: row.number,
      type: row.type as UnitType,
      parentId: row.parentId,
      ckp: row.ckp,
      headEmployeeId: row.headEmployeeId,
      deputyEmployeeId: row.deputyEmployeeId,
      status: row.status === "archived" ? "archived" : "active",
      sortOrder: row.sortOrder,
    })),
    positions: positions.map((row) => ({
      id: row.id,
      unitId: row.unitId,
      name: row.name,
      headcount: row.headcount,
      status: row.status === "archived" ? "archived" : "active",
      sortOrder: row.sortOrder,
    })),
    employees: employees.map((row) => ({ id: row.id, fullName: row.fullName, status: row.status === "inactive" ? "inactive" : "active", isKey: row.isKey })),
    assignments: assignments.map((row) => ({
      id: row.id,
      employeeId: row.employeeId,
      positionId: row.positionId,
      startedAt: row.startedAt,
      endedAt: row.endedAt,
      isPrimary: row.isPrimary,
    })),
    substitutions: substitutions.map(toSubstitution),
  }
}

function toSubstitution(row: typeof orgSubstitutions.$inferSelect): OrgSubstitution {
  return {
    id: row.id,
    substitutedEmployeeId: row.substitutedEmployeeId,
    substituteEmployeeId: row.substituteEmployeeId,
    positionId: row.positionId,
    unitId: row.unitId,
    startDate: row.startDate,
    endDate: row.endDate,
    basis: row.basis,
    comment: row.comment,
    manualStatus: row.manualStatus === "completed" || row.manualStatus === "cancelled" ? row.manualStatus : null,
    createdBy: row.createdBy,
    createdAt: row.createdAt.toISOString(),
    updatedBy: row.updatedBy,
    updatedAt: row.updatedAt.toISOString(),
  }
}

type HistoryInput = {
  objectType: "unit" | "position" | "employee" | "assignment" | "substitution"
  objectId: number
  unitId: number | null
  eventType: string
  oldValue?: string | null
  newValue?: string | null
  comment?: string | null
}

async function log(tx: Tx, actor: OrgActor, event: HistoryInput) {
  await tx.insert(orgHistory).values({
    objectType: event.objectType,
    objectId: String(event.objectId),
    unitId: event.unitId,
    eventType: event.eventType,
    oldValue: event.oldValue ?? null,
    newValue: event.newValue ?? null,
    actor: actor.name,
    comment: event.comment || null,
  })
}

async function mutate(work: (tx: Tx, actor: OrgActor) => Promise<void>): Promise<OrgResult> {
  try {
    await ensureOrg()
    const actor = await getOrgActor()
    await db.transaction((tx) => work(tx, actor))
    return { ok: true, snapshot: await loadSnapshot(db) }
  } catch (error) {
    if (error instanceof OrgError) return { ok: false, error: error.message }
    const code = (error as { code?: string; cause?: { code?: string } })?.code ?? (error as { cause?: { code?: string } })?.cause?.code
    if (code === "23505") return { ok: false, error: "Такая запись уже существует" }
    console.error("Org structure mutation failed:", error)
    return { ok: false, error: "Не удалось сохранить изменения" }
  }
}

const str = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "")
const idOrNull = (value: unknown) => (typeof value === "number" && Number.isInteger(value) && value > 0 ? value : null)
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

async function activeUnit(tx: Tx, id: number) {
  const [unit] = await tx.select().from(orgUnits).where(eq(orgUnits.id, id)).limit(1)
  if (!unit || unit.status !== "active") throw new OrgError("Организационная единица не найдена")
  return unit
}

async function assertOrdinaryUnit(tx: Tx, unitId: number) {
  const [unit] = await tx.select({ type: orgUnits.type }).from(orgUnits).where(eq(orgUnits.id, unitId)).limit(1)
  if (unit && isLeadershipType(unit.type)) throw new OrgError("Это руководящая позиция: сотрудник назначается в разделе «Ключевой сотрудник»")
}

async function employeeName(tx: Tx, id: number) {
  const [employee] = await tx.select().from(orgEmployees).where(eq(orgEmployees.id, id)).limit(1)
  if (!employee) throw new OrgError("Сотрудник не найден")
  return employee
}

export async function getOrgData(): Promise<{ snapshot: OrgSnapshot; access: OrgAccess }> {
  await ensureOrg()
  const actor = await getOrgActor()
  return { snapshot: await loadSnapshot(db), access: toAccess(actor) }
}

export type UnitInput = {
  id?: number
  name: string
  number: string
  type: string
  parentId: number | null
  ckp: string
  headEmployeeId: number | null
  comment?: string
}

export async function saveUnit(input: UnitInput): Promise<OrgResult> {
  return mutate(async (tx, actor) => {
    const name = str(input.name, 200)
    const number = str(input.number, 20) || null
    const ckp = str(input.ckp, 4000) || null
    const comment = str(input.comment, 500)
    const parentId = idOrNull(input.parentId)
    let headEmployeeId = idOrNull(input.headEmployeeId)
    if (!name) throw new OrgError("Укажите название")
    if (!unitTypeValues.includes(input.type as UnitType)) throw new OrgError("Недопустимый тип организационной единицы")
    const type = input.type as UnitType
    const leadership = isLeadershipType(type)
    // The head of a leadership node is always its key employee and changes only through setLeadershipEmployee.
    if (leadership) headEmployeeId = input.id ? (await tx.select({ head: orgUnits.headEmployeeId }).from(orgUnits).where(eq(orgUnits.id, input.id)).limit(1))[0]?.head ?? null : null
    if (headEmployeeId !== null) await employeeName(tx, headEmployeeId)

    const allUnits = await tx.select().from(orgUnits)
    const siblingsOf = (parent: number | null, exceptId?: number) =>
      allUnits.filter((unit) => unit.status === "active" && unit.parentId === parent && unit.id !== exceptId)

    const existing = input.id ? allUnits.find((unit) => unit.id === input.id) : undefined
    if (input.id && (!existing || existing.status !== "active")) throw new OrgError("Организационная единица не найдена")

    if (!existing) {
      if (parentId === null) throw new OrgError("Укажите родительское подразделение")
      await activeUnit(tx, parentId)
      if (siblingsOf(parentId).some((unit) => same(unit.name, name))) throw new OrgError("В этом подразделении уже есть единица с таким названием")
      requirePermission(actor, "structure")
      if (ckp) requirePermission(actor, "ckp")
      if (headEmployeeId !== null) requirePermission(actor, "heads")
      const [{ next }] = await tx.select({ next: sql<number>`coalesce(max(${orgUnits.sortOrder}), 0) + 1` }).from(orgUnits)
      const [created] = await tx.insert(orgUnits).values({ name, number, type, parentId, ckp, headEmployeeId, sortOrder: next }).returning({ id: orgUnits.id })
      await log(tx, actor, { objectType: "unit", objectId: created.id, unitId: created.id, eventType: "unit_created", newValue: `${name}${number ? ` (№ ${number})` : ""}`, comment })
      if (ckp) await log(tx, actor, { objectType: "unit", objectId: created.id, unitId: created.id, eventType: "ckp_changed", newValue: ckp })
      if (headEmployeeId !== null) await log(tx, actor, { objectType: "unit", objectId: created.id, unitId: created.id, eventType: "head_changed", newValue: (await employeeName(tx, headEmployeeId)).fullName })
      await syncLeadership(tx, actor, created.id)
      return
    }

    // The root stays the root; every other unit must keep a parent.
    if (existing.parentId === null && parentId !== null) throw new OrgError("Корневую единицу нельзя перемещать")
    if (existing.parentId !== null && parentId === null) throw new OrgError("Укажите родительское подразделение")
    if (parentId !== null) {
      await activeUnit(tx, parentId)
      if (wouldCreateCycle(allUnits, existing.id, parentId)) throw new OrgError("Нельзя назначить родителем саму единицу или её потомка")
    }
    if (siblingsOf(parentId, existing.id).some((unit) => same(unit.name, name))) throw new OrgError("В этом подразделении уже есть единица с таким названием")

    const changes = {
      structure: name !== existing.name || number !== existing.number || type !== existing.type || parentId !== existing.parentId,
      ckp: ckp !== existing.ckp,
      head: headEmployeeId !== existing.headEmployeeId,
    }
    if (changes.structure) requirePermission(actor, "structure")
    if (changes.ckp) requirePermission(actor, "ckp")
    if (changes.head) requirePermission(actor, "heads")
    if (!changes.structure && !changes.ckp && !changes.head) return
    if (changes.head) {
      if (headEmployeeId !== null && headEmployeeId === existing.deputyEmployeeId) throw new OrgError("Этот сотрудник назначен заместителем. Сначала снимите заместителя")
      if (existing.headEmployeeId !== null) {
        const related = (await tx.select().from(orgSubstitutions).where(and(eq(orgSubstitutions.unitId, existing.id), eq(orgSubstitutions.substitutedEmployeeId, existing.headEmployeeId)))).map(toSubstitution)
        if (related.some((item) => isSubstitutionLive(substitutionStatus(item, todayInCompanyZone())))) throw new OrgError("У руководителя оформлено замещение. Сначала завершите или отмените его")
      }
    }

    await tx.update(orgUnits).set({ name, number, type, parentId, ckp, headEmployeeId, updatedAt: new Date() }).where(eq(orgUnits.id, existing.id))
    const event = (eventType: string, oldValue: string | null, newValue: string | null) =>
      log(tx, actor, { objectType: "unit", objectId: existing.id, unitId: existing.id, eventType, oldValue, newValue, comment })
    if (name !== existing.name) await event("unit_renamed", existing.name, name)
    if (number !== existing.number) await event("unit_number_changed", existing.number, number)
    if (type !== existing.type) await event("unit_type_changed", existing.type, type)
    if (parentId !== existing.parentId) {
      const nameOf = (id: number | null) => allUnits.find((unit) => unit.id === id)?.name ?? null
      await event("unit_moved", nameOf(existing.parentId), nameOf(parentId))
    }
    if (changes.ckp) await event("ckp_changed", existing.ckp, ckp)
    if (changes.head) {
      const oldHead = existing.headEmployeeId !== null ? (await tx.select().from(orgEmployees).where(eq(orgEmployees.id, existing.headEmployeeId)).limit(1))[0]?.fullName ?? null : null
      const newHead = headEmployeeId !== null ? (await employeeName(tx, headEmployeeId)).fullName : null
      await event("head_changed", oldHead, newHead)
    }
    await syncLeadership(tx, actor, existing.id)
  })
}

export async function archiveUnit(id: number, comment?: string): Promise<OrgResult> {
  return mutate(async (tx, actor) => {
    requirePermission(actor, "structure")
    const unit = await activeUnit(tx, id)
    if (unit.parentId === null) throw new OrgError("Корневую единицу нельзя архивировать")
    const children = await tx.select({ id: orgUnits.id }).from(orgUnits).where(and(eq(orgUnits.parentId, id), eq(orgUnits.status, "active")))
    if (children.length) throw new OrgError("Сначала перенесите или архивируйте вложенные подразделения")
    const positions = await tx.select().from(orgPositions).where(and(eq(orgPositions.unitId, id), eq(orgPositions.status, "active")))
    const positionIds = positions.map((position) => position.id)
    if (positionIds.length) {
      const active = await tx.select({ id: orgAssignments.id }).from(orgAssignments).where(and(inArray(orgAssignments.positionId, positionIds), sql`${orgAssignments.endedAt} IS NULL`))
      if (active.length) throw new OrgError("В подразделении есть действующие назначения. Сначала снимите сотрудников с должностей")
    }
    const today = todayInCompanyZone()
    const substitutions = (await tx.select().from(orgSubstitutions).where(eq(orgSubstitutions.unitId, id))).map(toSubstitution)
    if (substitutions.some((item) => ["active", "planned"].includes(substitutionStatus(item, today)))) throw new OrgError("В подразделении есть действующие или запланированные замещения")
    await tx.update(orgUnits).set({ status: "archived", updatedAt: new Date() }).where(eq(orgUnits.id, id))
    if (positionIds.length) await tx.update(orgPositions).set({ status: "archived", updatedAt: new Date() }).where(inArray(orgPositions.id, positionIds))
    await log(tx, actor, { objectType: "unit", objectId: id, unitId: id, eventType: "unit_archived", oldValue: unit.name, comment: str(comment, 500) })
  })
}

export type PendingAssignment = { employeeId?: number; newEmployeeName?: string }

function normalizeName(value: unknown) {
  return str(value, 200).replace(/\s+/g, " ")
}

async function createEmployeeRecord(tx: Tx, actor: OrgActor, fullName: string, isKey: boolean) {
  if (fullName.split(" ").length < 2) throw new OrgError("Укажите фамилию и имя сотрудника")
  const all = await tx.select().from(orgEmployees)
  if (all.some((employee) => same(employee.fullName, fullName))) throw new OrgError(`Сотрудник «${fullName}» уже есть в системе. Выберите его из списка`)
  if (isKey) requirePermission(actor, "key_employees")
  const [created] = await tx.insert(orgEmployees).values({ fullName, isKey }).returning({ id: orgEmployees.id })
  await log(tx, actor, { objectType: "employee", objectId: created.id, unitId: null, eventType: "employee_created", newValue: fullName })
  if (isKey) await log(tx, actor, { objectType: "employee", objectId: created.id, unitId: null, eventType: "key_changed", oldValue: "нет", newValue: "да" })
  return { id: created.id, fullName }
}

async function createAssignmentRecord(tx: Tx, actor: OrgActor, employee: { id: number; fullName: string }, position: { id: number; unitId: number; name: string }, startedAt: string) {
  const active = await tx.select().from(orgAssignments).where(and(eq(orgAssignments.positionId, position.id), sql`${orgAssignments.endedAt} IS NULL`))
  if (active.some((item) => item.employeeId === employee.id)) throw new OrgError(`«${employee.fullName}» уже назначен на эту должность`)
  const [created] = await tx.insert(orgAssignments).values({ employeeId: employee.id, positionId: position.id, startedAt, createdBy: actor.name }).returning({ id: orgAssignments.id })
  await log(tx, actor, { objectType: "assignment", objectId: created.id, unitId: position.unitId, eventType: "assigned", newValue: `${employee.fullName} — ${position.name}`, comment: `с ${formatDate(startedAt)}` })
}

function checkStartDate(startedAt: string) {
  if (!isIsoDate(startedAt)) throw new OrgError("Укажите корректную дату назначения")
  if (startedAt > todayInCompanyZone()) throw new OrgError("Дата назначения не может быть в будущем")
}

export async function savePosition(input: { id?: number; unitId: number; name: string; headcount: number | null; assignments?: PendingAssignment[]; startedAt?: string }): Promise<OrgResult> {
  return mutate(async (tx, actor) => {
    requirePermission(actor, "positions")
    const name = str(input.name, 200)
    if (!name) throw new OrgError("Укажите название должности")
    const headcount = input.headcount === null || input.headcount === undefined ? null : input.headcount
    if (headcount !== null && (!Number.isInteger(headcount) || headcount < 0 || headcount > 1000)) throw new OrgError("Количество штатных позиций — целое число от 0 до 1000")
    const unit = await activeUnit(tx, input.unitId)
    if (isLeadershipType(unit.type)) throw new OrgError("Должность руководящего узла создаётся автоматически и не редактируется")
    const positions = await tx.select().from(orgPositions).where(and(eq(orgPositions.unitId, unit.id), eq(orgPositions.status, "active")))

    if (!input.id) {
      if (positions.some((position) => same(position.name, name))) throw new OrgError("В этом подразделении уже есть должность с таким названием")
      const pending = Array.isArray(input.assignments) ? input.assignments.slice(0, 100) : []
      if (headcount !== null && pending.length > headcount) throw new OrgError(`Назначено сотрудников (${pending.length}) больше, чем штатных позиций (${headcount})`)
      const startedAt = input.startedAt || todayInCompanyZone()
      if (pending.length) {
        requirePermission(actor, "assignments")
        checkStartDate(startedAt)
      }
      const [{ next }] = await tx.select({ next: sql<number>`coalesce(max(${orgPositions.sortOrder}), 0) + 1` }).from(orgPositions)
      const [created] = await tx.insert(orgPositions).values({ unitId: unit.id, name, headcount, sortOrder: next }).returning({ id: orgPositions.id })
      await log(tx, actor, { objectType: "position", objectId: created.id, unitId: unit.id, eventType: "position_created", newValue: name })
      const seen = new Set<string>()
      for (const item of pending) {
        let employee: { id: number; fullName: string }
        if (idOrNull(item.employeeId) !== null) {
          const found = await employeeName(tx, item.employeeId as number)
          if (found.status !== "active") throw new OrgError("Сотрудник неактивен")
          employee = { id: found.id, fullName: found.fullName }
        } else {
          employee = await createEmployeeRecord(tx, actor, normalizeName(item.newEmployeeName), false)
        }
        const key = employee.fullName.toLowerCase()
        if (seen.has(key)) throw new OrgError(`Сотрудник «${employee.fullName}» указан дважды`)
        seen.add(key)
        await createAssignmentRecord(tx, actor, employee, { id: created.id, unitId: unit.id, name }, startedAt)
      }
      return
    }

    const position = positions.find((item) => item.id === input.id)
    if (!position) throw new OrgError("Должность не найдена")
    if (positions.some((item) => item.id !== position.id && same(item.name, name))) throw new OrgError("В этом подразделении уже есть должность с таким названием")
    if (headcount !== null) {
      const active = await tx.select({ id: orgAssignments.id }).from(orgAssignments).where(and(eq(orgAssignments.positionId, position.id), sql`${orgAssignments.endedAt} IS NULL`))
      if (headcount < active.length) throw new OrgError(`На должности уже ${active.length} действующих назначений, штат не может быть меньше`)
    }
    await tx.update(orgPositions).set({ name, headcount, updatedAt: new Date() }).where(eq(orgPositions.id, position.id))
    if (name !== position.name) await log(tx, actor, { objectType: "position", objectId: position.id, unitId: unit.id, eventType: "position_renamed", oldValue: position.name, newValue: name })
    if (headcount !== position.headcount) {
      await log(tx, actor, { objectType: "position", objectId: position.id, unitId: unit.id, eventType: "position_headcount_changed", oldValue: position.headcount === null ? null : String(position.headcount), newValue: headcount === null ? null : String(headcount) })
    }
  })
}

export async function archivePosition(id: number): Promise<OrgResult> {
  return mutate(async (tx, actor) => {
    requirePermission(actor, "positions")
    const [position] = await tx.select().from(orgPositions).where(eq(orgPositions.id, id)).limit(1)
    if (!position || position.status !== "active") throw new OrgError("Должность не найдена")
    await assertOrdinaryUnit(tx, position.unitId)
    const active = await tx.select({ id: orgAssignments.id }).from(orgAssignments).where(and(eq(orgAssignments.positionId, id), sql`${orgAssignments.endedAt} IS NULL`))
    if (active.length) throw new OrgError("На должности есть действующие назначения. Сначала снимите сотрудников")
    const today = todayInCompanyZone()
    const substitutions = (await tx.select().from(orgSubstitutions).where(eq(orgSubstitutions.positionId, id))).map(toSubstitution)
    if (substitutions.some((item) => ["active", "planned"].includes(substitutionStatus(item, today)))) throw new OrgError("По должности есть действующие или запланированные замещения")
    await tx.update(orgPositions).set({ status: "archived", updatedAt: new Date() }).where(eq(orgPositions.id, id))
    await log(tx, actor, { objectType: "position", objectId: id, unitId: position.unitId, eventType: "position_archived", oldValue: position.name })
  })
}

export async function saveEmployee(input: { id?: number; fullName: string; isKey: boolean }): Promise<OrgResult> {
  return mutate(async (tx, actor) => {
    const fullName = str(input.fullName, 200).replace(/\s+/g, " ")
    if (fullName.split(" ").length < 2) throw new OrgError("Укажите фамилию и имя сотрудника")
    const all = await tx.select().from(orgEmployees)
    if (all.some((employee) => employee.id !== input.id && same(employee.fullName, fullName))) throw new OrgError("Сотрудник с таким ФИО уже есть")
    const isKey = Boolean(input.isKey)
    if (!input.id) {
      requirePermission(actor, "assignments")
      if (isKey) requirePermission(actor, "key_employees")
      const [created] = await tx.insert(orgEmployees).values({ fullName, isKey }).returning({ id: orgEmployees.id })
      await log(tx, actor, { objectType: "employee", objectId: created.id, unitId: null, eventType: "employee_created", newValue: fullName })
      if (isKey) await log(tx, actor, { objectType: "employee", objectId: created.id, unitId: null, eventType: "key_changed", oldValue: "нет", newValue: "да" })
      return
    }
    const employee = all.find((item) => item.id === input.id)
    if (!employee) throw new OrgError("Сотрудник не найден")
    if (fullName !== employee.fullName) requirePermission(actor, "assignments")
    if (isKey !== employee.isKey) requirePermission(actor, "key_employees")
    await tx.update(orgEmployees).set({ fullName, isKey, updatedAt: new Date() }).where(eq(orgEmployees.id, employee.id))
    if (isKey !== employee.isKey) await log(tx, actor, { objectType: "employee", objectId: employee.id, unitId: null, eventType: "key_changed", oldValue: employee.isKey ? "да" : "нет", newValue: isKey ? "да" : "нет" })
  })
}

export async function setEmployeeKey(id: number, isKey: boolean): Promise<OrgResult> {
  return mutate(async (tx, actor) => {
    requirePermission(actor, "key_employees")
    const employee = await employeeName(tx, id)
    if (employee.isKey === isKey) return
    await tx.update(orgEmployees).set({ isKey, updatedAt: new Date() }).where(eq(orgEmployees.id, id))
    await log(tx, actor, { objectType: "employee", objectId: id, unitId: null, eventType: "key_changed", oldValue: employee.isKey ? "да" : "нет", newValue: isKey ? "да" : "нет", comment: employee.fullName })
  })
}

export async function assignEmployee(input: { employeeId: number; positionId: number; startedAt: string }): Promise<OrgResult> {
  return mutate(async (tx, actor) => {
    requirePermission(actor, "assignments")
    const employee = await employeeName(tx, input.employeeId)
    if (employee.status !== "active") throw new OrgError("Сотрудник неактивен")
    const [position] = await tx.select().from(orgPositions).where(eq(orgPositions.id, input.positionId)).limit(1)
    if (!position || position.status !== "active") throw new OrgError("Должность не найдена")
    await assertOrdinaryUnit(tx, position.unitId)
    if (!isIsoDate(input.startedAt)) throw new OrgError("Укажите корректную дату назначения")
    if (input.startedAt > todayInCompanyZone()) throw new OrgError("Дата назначения не может быть в будущем")
    const active = await tx.select().from(orgAssignments).where(and(eq(orgAssignments.positionId, position.id), sql`${orgAssignments.endedAt} IS NULL`))
    if (active.some((item) => item.employeeId === employee.id)) throw new OrgError("Сотрудник уже назначен на эту должность")
    const [created] = await tx.insert(orgAssignments).values({ employeeId: employee.id, positionId: position.id, startedAt: input.startedAt, createdBy: actor.name }).returning({ id: orgAssignments.id })
    await log(tx, actor, { objectType: "assignment", objectId: created.id, unitId: position.unitId, eventType: "assigned", newValue: `${employee.fullName} — ${position.name}`, comment: `с ${formatDate(input.startedAt)}` })
  })
}

export async function createEmployeeWithAssignment(input: { fullName: string; isKey?: boolean; positionId: number; startedAt: string }): Promise<OrgResult> {
  return mutate(async (tx, actor) => {
    requirePermission(actor, "assignments")
    const fullName = normalizeName(input.fullName)
    const [position] = await tx.select().from(orgPositions).where(eq(orgPositions.id, input.positionId)).limit(1)
    if (!position || position.status !== "active") throw new OrgError("Выберите должность")
    await assertOrdinaryUnit(tx, position.unitId)
    checkStartDate(input.startedAt)
    const employee = await createEmployeeRecord(tx, actor, fullName, Boolean(input.isKey))
    await createAssignmentRecord(tx, actor, employee, position, input.startedAt)
  })
}

export async function unassignEmployee(assignmentId: number, endedAt?: string): Promise<OrgResult> {
  return mutate(async (tx, actor) => {
    requirePermission(actor, "assignments")
    const [assignment] = await tx.select().from(orgAssignments).where(eq(orgAssignments.id, assignmentId)).limit(1)
    if (!assignment || assignment.endedAt !== null) throw new OrgError("Действующее назначение не найдено")
    const today = todayInCompanyZone()
    const end = endedAt ?? today
    if (!isIsoDate(end) || end < assignment.startedAt || end > today) throw new OrgError("Дата окончания должна быть между датой назначения и сегодняшним днём")
    const [position] = await tx.select().from(orgPositions).where(eq(orgPositions.id, assignment.positionId)).limit(1)
    const substitutions = (await tx.select().from(orgSubstitutions).where(and(eq(orgSubstitutions.positionId, assignment.positionId), eq(orgSubstitutions.substitutedEmployeeId, assignment.employeeId)))).map(toSubstitution)
    if (substitutions.some((item) => ["active", "planned"].includes(substitutionStatus(item, today)))) throw new OrgError("По этой должности оформлено замещение. Сначала завершите или отмените его")
    const employee = await employeeName(tx, assignment.employeeId)
    await tx.update(orgAssignments).set({ endedAt: end }).where(eq(orgAssignments.id, assignment.id))
    await log(tx, actor, { objectType: "assignment", objectId: assignment.id, unitId: position?.unitId ?? null, eventType: "unassigned", oldValue: `${employee.fullName} — ${position?.name ?? ""}`, comment: `до ${formatDate(end)}` })
    if (position) {
      const [unit] = await tx.select().from(orgUnits).where(eq(orgUnits.id, position.unitId)).limit(1)
      if (unit && isLeadershipType(unit.type) && unit.headEmployeeId === employee.id) {
        await tx.update(orgUnits).set({ headEmployeeId: null, updatedAt: new Date() }).where(eq(orgUnits.id, unit.id))
        await log(tx, actor, { objectType: "unit", objectId: unit.id, unitId: unit.id, eventType: "head_changed", oldValue: employee.fullName, newValue: null })
      }
    }
  })
}

// Appoints or replaces the single key employee of a leadership node. The previous assignment is closed, never deleted.
export async function setLeadershipEmployee(input: { unitId: number; employeeId?: number; newEmployeeName?: string; startedAt: string }): Promise<OrgResult> {
  return mutate(async (tx, actor) => {
    requirePermission(actor, "assignments")
    const unit = await activeUnit(tx, input.unitId)
    if (!isLeadershipType(unit.type)) throw new OrgError("Эта единица не является руководящей позицией")
    checkStartDate(input.startedAt)
    await syncLeadership(tx, actor, unit.id)
    const [position] = await tx.select().from(orgPositions).where(and(eq(orgPositions.unitId, unit.id), eq(orgPositions.status, "active"))).limit(1)
    if (!position) throw new OrgError("Руководящая позиция не найдена")
    const current = await tx.select().from(orgAssignments).where(and(eq(orgAssignments.positionId, position.id), sql`${orgAssignments.endedAt} IS NULL`))

    let employee: { id: number; fullName: string }
    if (idOrNull(input.employeeId) !== null) {
      const found = await employeeName(tx, input.employeeId as number)
      if (found.status !== "active") throw new OrgError("Сотрудник неактивен")
      employee = { id: found.id, fullName: found.fullName }
    } else {
      employee = await createEmployeeRecord(tx, actor, normalizeName(input.newEmployeeName), false)
    }
    if (current.some((item) => item.employeeId === employee.id)) throw new OrgError(`«${employee.fullName}» уже занимает эту позицию`)

    const today = todayInCompanyZone()
    for (const previous of current) {
      if (input.startedAt < previous.startedAt) throw new OrgError("Дата назначения не может быть раньше начала действующего назначения")
      const substitutions = (await tx.select().from(orgSubstitutions).where(and(eq(orgSubstitutions.positionId, position.id), eq(orgSubstitutions.substitutedEmployeeId, previous.employeeId)))).map(toSubstitution)
      if (substitutions.some((item) => isSubstitutionLive(substitutionStatus(item, today)))) throw new OrgError("По этой позиции оформлено замещение. Сначала завершите или отмените его")
      const old = await employeeName(tx, previous.employeeId)
      await tx.update(orgAssignments).set({ endedAt: input.startedAt }).where(eq(orgAssignments.id, previous.id))
      await log(tx, actor, { objectType: "assignment", objectId: previous.id, unitId: unit.id, eventType: "unassigned", oldValue: `${old.fullName} — ${position.name}`, comment: `до ${formatDate(input.startedAt)}` })
    }
    await createAssignmentRecord(tx, actor, employee, position, input.startedAt)

    const previousHead = unit.headEmployeeId !== null ? (await tx.select().from(orgEmployees).where(eq(orgEmployees.id, unit.headEmployeeId)).limit(1))[0]?.fullName ?? null : null
    await tx.update(orgUnits).set({ headEmployeeId: employee.id, updatedAt: new Date() }).where(eq(orgUnits.id, unit.id))
    await log(tx, actor, { objectType: "unit", objectId: unit.id, unitId: unit.id, eventType: "head_changed", oldValue: previousHead, newValue: employee.fullName })
  })
}

export async function setUnitDeputy(unitId: number, employeeId: number | null, comment?: string): Promise<OrgResult> {
  return mutate(async (tx, actor) => {
    requirePermission(actor, "heads")
    const unit = await activeUnit(tx, unitId)
    const next = idOrNull(employeeId)
    if (next !== null) {
      const employee = await employeeName(tx, next)
      if (employee.status !== "active") throw new OrgError("Сотрудник неактивен")
      if (unit.headEmployeeId === next) throw new OrgError("Руководитель не может быть своим заместителем")
    }
    if (next === unit.deputyEmployeeId) return
    const nameOf = async (id: number | null) => (id === null ? null : (await employeeName(tx, id)).fullName)
    await tx.update(orgUnits).set({ deputyEmployeeId: next, updatedAt: new Date() }).where(eq(orgUnits.id, unit.id))
    await log(tx, actor, { objectType: "unit", objectId: unit.id, unitId: unit.id, eventType: "deputy_changed", oldValue: await nameOf(unit.deputyEmployeeId), newValue: await nameOf(next), comment: str(comment, 500) })
  })
}

export type SubstitutionInput = {
  id?: number
  substitutedEmployeeId: number
  substituteEmployeeId: number
  unitId: number
  startDate: string
  endDate: string
  basis: string
  comment: string
}

export async function saveSubstitution(input: SubstitutionInput): Promise<OrgResult> {
  return mutate(async (tx, actor) => {
    requirePermission(actor, "substitutions")
    if (!isIsoDate(input.startDate) || !isIsoDate(input.endDate)) throw new OrgError("Укажите даты начала и окончания замещения")
    if (input.endDate < input.startDate) throw new OrgError("Дата окончания не может быть раньше даты начала")
    if (input.substitutedEmployeeId === input.substituteEmployeeId) throw new OrgError("Сотрудник не может замещать сам себя")
    const substituted = await employeeName(tx, input.substitutedEmployeeId)
    const substitute = await employeeName(tx, input.substituteEmployeeId)
    if (substitute.status !== "active") throw new OrgError("Замещающий сотрудник неактивен")
    const unit = await activeUnit(tx, input.unitId)
    // A formal substitution covers the manager of a unit; the manager is whoever the unit head field points to.
    if (unit.headEmployeeId === null || unit.headEmployeeId !== substituted.id) throw new OrgError("Формальное замещение оформляется только для руководителя подразделения")
    const unitPositions = await tx.select().from(orgPositions).where(and(eq(orgPositions.unitId, unit.id), eq(orgPositions.status, "active")))
    const positionIds = unitPositions.map((item) => item.id)
    const held = positionIds.length
      ? await tx.select().from(orgAssignments).where(and(inArray(orgAssignments.positionId, positionIds), eq(orgAssignments.employeeId, substituted.id), sql`${orgAssignments.endedAt} IS NULL`))
      : []
    const position = unitPositions.find((item) => item.id === held[0]?.positionId) ?? null
    const basis = str(input.basis, 500)
    const comment = str(input.comment, 1000)
    const summary = `${substitute.fullName} замещает руководителя ${substituted.fullName} (${position?.name ?? unit.name})`
    const period = `${formatDate(input.startDate)} — ${formatDate(input.endDate)}`

    if (!input.id) {
      const [created] = await tx
        .insert(orgSubstitutions)
        .values({ substitutedEmployeeId: substituted.id, substituteEmployeeId: substitute.id, positionId: position?.id ?? null, unitId: unit.id, startDate: input.startDate, endDate: input.endDate, basis, comment, createdBy: actor.name, updatedBy: actor.name })
        .returning({ id: orgSubstitutions.id })
      await log(tx, actor, { objectType: "substitution", objectId: created.id, unitId: unit.id, eventType: "substitution_created", newValue: `${summary}, ${period}`, comment: basis })
      return
    }

    const [current] = await tx.select().from(orgSubstitutions).where(eq(orgSubstitutions.id, input.id)).limit(1)
    if (!current) throw new OrgError("Замещение не найдено")
    const status = substitutionStatus(toSubstitution(current), todayInCompanyZone())
    if (status === "completed" || status === "cancelled") throw new OrgError("Завершённое или отменённое замещение изменять нельзя")
    await tx
      .update(orgSubstitutions)
      .set({ substitutedEmployeeId: substituted.id, substituteEmployeeId: substitute.id, positionId: position?.id ?? null, unitId: unit.id, startDate: input.startDate, endDate: input.endDate, basis, comment, updatedBy: actor.name, updatedAt: new Date() })
      .where(eq(orgSubstitutions.id, current.id))
    await log(tx, actor, {
      objectType: "substitution",
      objectId: current.id,
      unitId: unit.id,
      eventType: "substitution_updated",
      oldValue: `${formatDate(current.startDate)} — ${formatDate(current.endDate)}`,
      newValue: `${summary}, ${period}`,
      comment: basis,
    })
  })
}

async function closeSubstitution(id: number, kind: "completed" | "cancelled", comment?: string) {
  return mutate(async (tx, actor) => {
    requirePermission(actor, "substitutions")
    const [current] = await tx.select().from(orgSubstitutions).where(eq(orgSubstitutions.id, id)).limit(1)
    if (!current) throw new OrgError("Замещение не найдено")
    const today = todayInCompanyZone()
    const status = substitutionStatus(toSubstitution(current), today)
    if (kind === "completed" && status !== "active") throw new OrgError("Завершить можно только действующее замещение")
    if (kind === "cancelled" && status !== "active" && status !== "planned") throw new OrgError("Отменить можно только действующее или запланированное замещение")
    // The permanent assignment is untouched: only the substitution row changes.
    await tx
      .update(orgSubstitutions)
      .set({ manualStatus: kind, endDate: kind === "completed" && today < current.endDate ? today : current.endDate, updatedBy: actor.name, updatedAt: new Date() })
      .where(eq(orgSubstitutions.id, id))
    await log(tx, actor, {
      objectType: "substitution",
      objectId: id,
      unitId: current.unitId,
      eventType: kind === "completed" ? "substitution_ended" : "substitution_cancelled",
      oldValue: `${formatDate(current.startDate)} — ${formatDate(current.endDate)}`,
      comment: str(comment, 500),
    })
  })
}

export async function endSubstitution(id: number, comment?: string) {
  return closeSubstitution(id, "completed", comment)
}

export async function cancelSubstitution(id: number, comment?: string) {
  return closeSubstitution(id, "cancelled", comment)
}

export async function getOrgHistory(unitId: number | null): Promise<{ ok: true; events: OrgHistoryEvent[] } | { ok: false; error: string }> {
  try {
    await ensureOrg()
    const actor = await getOrgActor()
    requirePermission(actor, "history")
    let rows
    if (unitId === null) {
      rows = await db.select().from(orgHistory).orderBy(desc(orgHistory.createdAt), desc(orgHistory.id)).limit(300)
    } else {
      const units = await db.select({ id: orgUnits.id, parentId: orgUnits.parentId }).from(orgUnits)
      const ids = new Set([unitId])
      for (let grew = true; grew; ) {
        grew = false
        for (const unit of units) {
          if (unit.parentId !== null && ids.has(unit.parentId) && !ids.has(unit.id)) {
            ids.add(unit.id)
            grew = true
          }
        }
      }
      rows = await db.select().from(orgHistory).where(inArray(orgHistory.unitId, [...ids])).orderBy(desc(orgHistory.createdAt), desc(orgHistory.id)).limit(300)
    }
    return {
      ok: true,
      events: rows.map((row) => ({
        id: row.id,
        objectType: row.objectType,
        objectId: row.objectId,
        unitId: row.unitId,
        eventType: row.eventType,
        oldValue: row.oldValue,
        newValue: row.newValue,
        actor: row.actor,
        comment: row.comment,
        createdAt: row.createdAt.toISOString(),
      })),
    }
  } catch (error) {
    if (error instanceof OrgError) return { ok: false, error: error.message }
    console.error("Org history failed:", error)
    return { ok: false, error: "Не удалось загрузить историю" }
  }
}
