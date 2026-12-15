import { muslim } from "@/lib/employees"
import type { OrgAccess, OrgPermission } from "./types"

export const allOrgPermissions: OrgPermission[] = ["structure", "positions", "assignments", "heads", "ckp", "key_employees", "substitutions", "history"]

export type OrgActor = { name: string; permissions: ReadonlySet<OrgPermission>; canView: boolean }

// The CRM has no authentication yet, so every visitor gets full rights as the demo user.
// When auth appears, resolve the session and map the CRM role to permissions here; every server action already goes through it.
export async function getOrgActor(): Promise<OrgActor> {
  return { name: muslim, permissions: new Set(allOrgPermissions), canView: true }
}

export function toAccess(actor: OrgActor): OrgAccess {
  return { canView: actor.canView, permissions: [...actor.permissions] }
}

export function requirePermission(actor: OrgActor, permission: OrgPermission) {
  if (!actor.permissions.has(permission)) throw new OrgError("Недостаточно прав для этого действия")
}

export class OrgError extends Error {}
