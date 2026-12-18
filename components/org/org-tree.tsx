"use client"

import { Fragment } from "react"
import { Building2, ChevronRight, Crown, Folder, Gavel, Landmark, Layers, LayoutGrid, Repeat2, Users, Wrench, Briefcase, Building } from "lucide-react"
import { cn } from "@/lib/utils"
import { EmployeeAvatar } from "@/components/org/employee-avatar"
import { isSubstitutionLive, substitutionStatus, unitStats, type OrgIndex } from "@/lib/org/stats"
import { isLeadershipType, unitTypeLabel, type OrgSnapshot, type OrgUnit } from "@/lib/org/types"

const typeIcons: Record<string, typeof Folder> = {
  company: Building2,
  owner: Crown,
  general_director: Crown,
  director: Briefcase,
  department: Landmark,
  office: Building,
  service: Wrench,
  division: Layers,
  section: LayoutGrid,
  council: Gavel,
}

export function TypeIcon({ type, className }: { type: string; className?: string }) {
  const Icon = typeIcons[type] ?? Folder
  return <Icon className={className} aria-hidden />
}

type Props = {
  index: OrgIndex
  snapshot: OrgSnapshot
  expanded: Set<number>
  selectedUnitId: number | null
  selectedPositionId: number | null
  photos: Record<number, number | null>
  onToggle: (unitId: number) => void
  onSelectUnit: (unitId: number) => void
  onSelectPosition: (unitId: number, positionId: number) => void
}

export function OrgTree(props: Props) {
  const roots = props.index.childrenByUnit.get(null) ?? []
  return (
    <ul className="org-tree" role="tree" aria-label="Организационная структура">
      {roots.map((unit) => <TreeNode key={unit.id} unit={unit} depth={0} {...props} />)}
    </ul>
  )
}

function TreeNode({ unit, depth, ...props }: Props & { unit: OrgUnit; depth: number }) {
  const { index, snapshot, expanded, selectedUnitId, selectedPositionId } = props
  const children = index.childrenByUnit.get(unit.id) ?? []
  // The position of a leadership node is shown only in the node's card, never as a separate tree row.
  const positions = isLeadershipType(unit.type) ? [] : index.positionsByUnit.get(unit.id) ?? []
  const hasContent = children.length + positions.length > 0
  const isOpen = expanded.has(unit.id)
  const stats = unitStats(index, unit.id)
  const isSelected = selectedUnitId === unit.id && selectedPositionId === null
  const head = unit.headEmployeeId !== null ? index.employeeById.get(unit.headEmployeeId) : undefined
  const liveSubstitution = snapshot.substitutions.some((item) => item.unitId === unit.id && substitutionStatus(item, snapshot.today) === "active")

  return (
    <li role="treeitem" aria-expanded={hasContent ? isOpen : undefined} aria-selected={isSelected}>
      <div className={cn("org-tree-row", isSelected && "is-selected")} style={{ paddingLeft: 6 + depth * 16 }}>
        <button type="button" className="org-tree-chevron" onClick={() => props.onToggle(unit.id)} disabled={!hasContent} aria-label={isOpen ? "Свернуть" : "Развернуть"}>
          <ChevronRight className={cn(isOpen && "is-open", !hasContent && "is-hidden")} aria-hidden />
        </button>
        <button type="button" className="org-tree-label" onClick={() => props.onSelectUnit(unit.id)} title={unitTypeLabel(unit.type)}>
          <TypeIcon type={unit.type} className={cn("org-tree-icon", `type-${unit.type}`)} />
          <span className="org-tree-text">
            <span className="org-tree-title">
              {unit.number ? <span className="org-tree-number">{unit.number}</span> : null}
              <span className="org-tree-name">{unit.name}</span>
            </span>
            {head && !isLeadershipType(unit.type) ? (
              <span className="org-tree-leader">
                <EmployeeAvatar employeeId={head.id} fullName={head.fullName} photoVersion={props.photos[head.id]} size="xs" />
                <span className="org-tree-leader-name">{head.fullName}</span>
                {liveSubstitution ? <Repeat2 className="org-tree-sub" aria-label="Руководителя замещают" /> : null}
              </span>
            ) : null}
          </span>
        </button>
        {stats.totalVacancies > 0 ? <span className="org-tree-vacant" title="Незанятых должностей">{stats.totalVacancies}</span> : null}
      </div>
      {isOpen && hasContent ? (
        <ul role="group">
          {children.map((child) => <TreeNode key={child.id} unit={child} depth={depth + 1} {...props} />)}
          {positions.map((position) => {
            const holders = index.activeByPosition.get(position.id) ?? []
            const names = holders.map((item) => index.employeeById.get(item.employeeId)?.fullName).filter(Boolean).join(", ")
            const substituted = snapshot.substitutions.some((item) => item.positionId === position.id && substitutionStatus(item, snapshot.today) === "active")
            const selected = selectedPositionId === position.id
            return (
              <Fragment key={`p${position.id}`}>
                <li role="treeitem" aria-selected={selected}>
                  <button
                    type="button"
                    className={cn("org-tree-position", selected && "is-selected")}
                    style={{ paddingLeft: 30 + (depth + 1) * 16 }}
                    onClick={() => props.onSelectPosition(unit.id, position.id)}
                  >
                    <span className={cn("org-dot", holders.length ? "is-assigned" : "is-vacant")} aria-hidden />
                    <span className="org-tree-name">{position.name}</span>
                    <span className="org-tree-person">{holders.length ? names : "Сотрудник не назначен"}</span>
                    {substituted ? <Repeat2 className="org-tree-sub" aria-label="Есть действующее замещение" /> : null}
                  </button>
                </li>
              </Fragment>
            )
          })}
        </ul>
      ) : null}
    </li>
  )
}

export { Users, isSubstitutionLive }
