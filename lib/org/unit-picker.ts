import type { OrgIndex } from "@/lib/org/stats"
import type { OrgUnit } from "@/lib/org/types"

export type PickerModel = {
  owner: OrgUnit | null
  general: OrgUnit | null
  directors: OrgUnit[]
  // Units under the general director that are not directors, and top-level units outside the approved owner/general branches.
  generalExtras: OrgUnit[]
  others: OrgUnit[]
}

// The diagram is derived from unit types and parent links, so it follows every structure change made in the Departments section.
export function buildPickerModel(index: OrgIndex): PickerModel {
  const roots = index.childrenByUnit.get(null) ?? []
  const tops = roots.flatMap((root) => (root.type === "company" ? (index.childrenByUnit.get(root.id) ?? []) : [root]))
  const owner = tops.find((unit) => unit.type === "owner") ?? null
  const general = tops.find((unit) => unit.type === "general_director") ?? null
  const generalChildren = general ? (index.childrenByUnit.get(general.id) ?? []) : []
  return {
    owner,
    general,
    directors: generalChildren.filter((unit) => unit.type === "director"),
    generalExtras: generalChildren.filter((unit) => unit.type !== "director"),
    others: tops.filter((unit) => unit !== owner && unit !== general),
  }
}

export function ancestorIdsOf(index: OrgIndex, unitId: number) {
  const result: number[] = []
  let current = index.unitById.get(unitId)
  while (current && current.parentId !== null) {
    result.push(current.parentId)
    current = index.unitById.get(current.parentId)
  }
  return result
}

export const unitTitle = (unit: Pick<OrgUnit, "name" | "number">) => (unit.number ? `${unit.name} № ${unit.number}` : unit.name)

export function plural(count: number, one: string, few: string, many: string) {
  const mod10 = count % 10
  const mod100 = count % 100
  if (mod10 === 1 && mod100 !== 11) return one
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return few
  return many
}

export const normalizeSearch = (value: string) => value.toLocaleLowerCase("ru-RU").replace(/ё/g, "е").replace(/№/g, " ").replace(/\s+/g, " ").trim()

export function unitMatches(unit: Pick<OrgUnit, "name" | "number">, needle: string) {
  return normalizeSearch(unit.name).includes(needle) || (unit.number ?? "").toLocaleLowerCase("ru-RU").includes(needle)
}
