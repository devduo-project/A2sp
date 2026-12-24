"use client"

import { Building2, Check, ChevronDown, Crown, UserRound, Users } from "lucide-react"
import { plural } from "@/lib/org/unit-picker"
import { unitTypeLabel, type OrgUnit } from "@/lib/org/types"
import { cn } from "@/lib/utils"

export type PickerContext = {
  selected: Set<number>
  covered: Set<number>
  employeeCount: (unit: OrgUnit) => number
  childrenOf: (unit: OrgUnit) => OrgUnit[]
  totalChildren: (unit: OrgUnit) => number
  isOpen: (unit: OrgUnit) => boolean
  canToggle: (unit: OrgUnit) => boolean
  toggleOpen: (unit: OrgUnit) => void
  toggleSelect: (unit: OrgUnit) => void
}

const employeesText = (count: number) => `${count} ${plural(count, "сотрудник", "сотрудника", "сотрудников")}`

function SelectMark({ selected }: { selected: boolean }) {
  return (
    <span className={cn("up-mark", selected && "is-on")} aria-hidden="true">
      {selected && <Check />}
    </span>
  )
}

function ChevronToggle({ unit, ctx, label }: { unit: OrgUnit; ctx: PickerContext; label: string }) {
  if (!ctx.canToggle(unit)) return null
  const open = ctx.isOpen(unit)
  return (
    <button type="button" className="up-chevron" aria-expanded={open} aria-label={`${open ? "Свернуть" : "Развернуть"}: ${label}`} onClick={() => ctx.toggleOpen(unit)}>
      <ChevronDown aria-hidden="true" className={cn(open && "is-open")} />
    </button>
  )
}

export function ManagementCard({ unit, ctx, kind }: { unit: OrgUnit; ctx: PickerContext; kind: "owner" | "general" | "director" }) {
  const selected = ctx.selected.has(unit.id)
  const covered = !selected && ctx.covered.has(unit.id)
  const open = ctx.isOpen(unit)
  const total = ctx.totalChildren(unit)
  const Icon = kind === "owner" ? Crown : UserRound
  const subtitle = !open && total > 0 ? `${total} ${plural(total, "подразделение", "подразделения", "подразделений")} скрыто` : employeesText(ctx.employeeCount(unit))
  return (
    <div className={cn("up-mgmt", `up-mgmt-${kind}`, selected && "is-selected", covered && "is-covered")}>
      <button type="button" className="up-mgmt-main" aria-pressed={selected} onClick={() => ctx.toggleSelect(unit)}>
        <span className="up-icon" aria-hidden="true"><Icon /></span>
        <span className="up-mgmt-text">
          <span className="up-name">{unit.name}</span>
          <span className="up-meta">{subtitle}</span>
        </span>
        <SelectMark selected={selected} />
      </button>
      <ChevronToggle unit={unit} ctx={ctx} label={unit.name} />
    </div>
  )
}

export function UnitBranch({ unit, ctx, depth }: { unit: OrgUnit; ctx: PickerContext; depth: number }) {
  const selected = ctx.selected.has(unit.id)
  const covered = !selected && ctx.covered.has(unit.id)
  const children = ctx.childrenOf(unit)
  const open = ctx.isOpen(unit) && children.length > 0
  return (
    <div className="up-branch">
      <div className={cn("up-card", depth > 1 && "is-compact", selected && "is-selected", covered && "is-covered")}>
        <button type="button" className="up-card-main" aria-pressed={selected} onClick={() => ctx.toggleSelect(unit)}>
          <span className="up-icon" aria-hidden="true"><Building2 /></span>
          <span className="up-card-text">
            <span className="up-name">{unit.name}</span>
            <span className="up-meta">{unit.number ? `№ ${unit.number}` : unitTypeLabel(unit.type)}</span>
            <span className="up-meta up-meta-count"><Users aria-hidden="true" />{employeesText(ctx.employeeCount(unit))}</span>
          </span>
          <SelectMark selected={selected} />
        </button>
        <ChevronToggle unit={unit} ctx={ctx} label={unit.name} />
      </div>
      {open && (
        <div className="up-children">
          {children.map((child) => <UnitBranch key={child.id} unit={child} ctx={ctx} depth={depth + 1} />)}
        </div>
      )}
    </div>
  )
}
