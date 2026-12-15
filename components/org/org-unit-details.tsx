"use client"

import { useId, useState, type ReactNode } from "react"
import { Archive, ChevronDown, History, ListChecks, Pencil, Plus, Repeat2, Star, UserMinus, UserPlus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { TypeIcon } from "@/components/org/org-tree"
import { EmployeeAvatar } from "@/components/org/employee-avatar"
import { formatDate, isSubstitutionLive, leadershipPosition, positionVacancies, substitutionStatus, unitPath, unitStats, type OrgIndex, type UnitStats } from "@/lib/org/stats"
import {
  isLeadershipType,
  substitutionStatusLabels,
  unitTypeLabel,
  type OrgPermission,
  type OrgPosition,
  type OrgSnapshot,
  type OrgSubstitution,
  type OrgUnit,
} from "@/lib/org/types"

export type OrgDialog =
  | { kind: "unit"; mode: "create" | "edit"; unit?: OrgUnit; parentId?: number }
  | { kind: "position"; unit: OrgUnit; position?: OrgPosition }
  | { kind: "employee"; unitId?: number; positionId?: number }
  | { kind: "assign"; unitId?: number; positionId?: number; employeeId?: number }
  | { kind: "keyEmployee"; unit: OrgUnit }
  | { kind: "substitution"; unit: OrgUnit; substitution?: OrgSubstitution; positionId?: number }
  | { kind: "employeeCard"; employeeId: number }
  | { kind: "history"; unit: OrgUnit | null }
  | { kind: "archiveUnit"; unit: OrgUnit }
  | { kind: "archivePosition"; position: OrgPosition }
  | { kind: "unassign"; assignmentId: number; label: string }
  | { kind: "endSubstitution"; substitution: OrgSubstitution }
  | { kind: "cancelSubstitution"; substitution: OrgSubstitution }

type Props = {
  snapshot: OrgSnapshot
  index: OrgIndex
  unit: OrgUnit
  focusPositionId: number | null
  permissions: OrgPermission[]
  onSelectUnit: (unitId: number) => void
  onOpen: (dialog: OrgDialog) => void
  onToggleKey: (employeeId: number, isKey: boolean) => void
  onOpenTasks: (unitId: number) => void
  photos: Record<number, number | null>
}

function Block({ title, count, action, children }: { title: string; count?: number; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="org-block">
      <header className="org-block-head">
        <h3>{title}{count !== undefined ? <span className="org-count">{count}</span> : null}</h3>
        {action}
      </header>
      {children}
    </section>
  )
}

function Stat({ label, value, sub }: { label: string; value: number | string; sub?: string }) {
  return (
    <div className="org-stat">
      <span className="org-stat-value">{value}</span>
      <span className="org-stat-label">{label}</span>
      {sub ? <span className="org-stat-sub">{sub}</span> : null}
    </div>
  )
}

function StatsPanel({ stats }: { stats: UnitStats }) {
  const [open, setOpen] = useState(false)
  const panelId = useId()
  return (
    <section className="org-stats-panel" data-open={open}>
      <button type="button" className="org-stats-toggle" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen((value) => !value)}>
        <span className="org-stats-title">Количественные показатели</span>
        <span className="org-stats-summary" aria-hidden={open}>
          <span><b>{stats.totalEmployees}</b> сотр.</span>
          <span><b>{stats.totalAssignments}</b> назнач.</span>
          <span><b>{stats.totalVacancies}</b> вакантно</span>
          <span><b>{stats.childCount}</b> подразд.</span>
        </span>
        <ChevronDown className="org-stats-chevron" aria-hidden />
      </button>
      <div id={panelId} className="org-stats-body" aria-hidden={!open} inert={!open}>
        <div className="org-stats-inner">
          <div className="org-stats">
            <Stat label="Сотрудников" value={stats.totalEmployees} sub={`в единице ${stats.directEmployees} · во вложенных ${stats.nestedEmployees}`} />
            <Stat label="Назначений" value={stats.totalAssignments} sub={`в единице ${stats.directAssignments}`} />
            <Stat label="Незанятых должностей" value={stats.totalVacancies} sub={`в единице ${stats.directVacancies}`} />
            <Stat label="Вложенных подразделений" value={stats.childCount} sub={stats.descendantCount !== stats.childCount ? `всего ${stats.descendantCount}` : undefined} />
            <Stat label="Штатных позиций" value={stats.plannedHeadcount ?? "Не задано"} />
          </div>
          <p className="org-muted org-small">Один сотрудник считается один раз, даже если назначен на несколько должностей. Незанятые должности в численность не входят.</p>
        </div>
      </div>
    </section>
  )
}

function StatusPill({ assigned }: { assigned: boolean }) {
  return <span className={cn("org-status", assigned ? "is-assigned" : "is-vacant")}>{assigned ? "Сотрудник назначен" : "Сотрудник не назначен"}</span>
}

export function OrgUnitDetails({ snapshot, index, unit, focusPositionId, permissions, onSelectUnit, onOpen, onToggleKey, onOpenTasks, photos }: Props) {
  const [showClosed, setShowClosed] = useState(false)
  const can = (permission: OrgPermission) => permissions.includes(permission)
  const stats = unitStats(index, unit.id)
  const path = unitPath(index, unit.id)
  const parent = unit.parentId !== null ? index.unitById.get(unit.parentId) : undefined
  const head = unit.headEmployeeId !== null ? index.employeeById.get(unit.headEmployeeId) : undefined
  const children = index.childrenByUnit.get(unit.id) ?? []
  const positions = index.positionsByUnit.get(unit.id) ?? []
  const leadership = isLeadershipType(unit.type)
  const leaderPosition = leadership ? leadershipPosition(index, unit) : undefined
  const leaderHolder = leaderPosition ? (index.activeByPosition.get(leaderPosition.id) ?? [])[0] : undefined

  const employeeButton = (employeeId: number) => {
    const employee = index.employeeById.get(employeeId)
    if (!employee) return null
    return (
      <button type="button" className="org-link emp-ref" onClick={() => onOpen({ kind: "employeeCard", employeeId })}>
        <EmployeeAvatar employeeId={employeeId} fullName={employee.fullName} photoVersion={photos[employeeId]} size="xs" />
        <span>{employee.fullName}</span>
      </button>
    )
  }

  const addEmployeeButton = (target: { unitId: number; positionId?: number } = { unitId: unit.id }, compact = false) =>
    can("assignments") ? (
      <Button size="sm" variant={compact ? "ghost" : "outline"} onClick={() => onOpen({ kind: "assign", ...target })}>
        <UserPlus data-icon="inline-start" /> Сотрудник
      </Button>
    ) : null

  // Key employees cover the unit and everything below it; "other" employees are those assigned directly in the unit.
  const unitIds = new Set([unit.id])
  const stack = [...children]
  while (stack.length) {
    const next = stack.pop()!
    unitIds.add(next.id)
    stack.push(...(index.childrenByUnit.get(next.id) ?? []))
  }
  const placed = new Map<number, { positions: string[]; direct: boolean; unitName: string }>()
  for (const position of index.positions) {
    if (!unitIds.has(position.unitId)) continue
    for (const assignment of index.activeByPosition.get(position.id) ?? []) {
      const entry = placed.get(assignment.employeeId) ?? { positions: [], direct: false, unitName: index.unitById.get(position.unitId)?.name ?? "" }
      entry.positions.push(position.name)
      if (position.unitId === unit.id) entry.direct = true
      placed.set(assignment.employeeId, entry)
    }
  }
  const keyEmployees = [...placed.entries()].filter(([id]) => index.employeeById.get(id)?.isKey)
  const otherEmployees = [...placed.entries()].filter(([id, value]) => value.direct && !index.employeeById.get(id)?.isKey)

  const unitSubstitutions = snapshot.substitutions
    .filter((item) => item.unitId === unit.id)
    .map((item) => ({ item, status: substitutionStatus(item, snapshot.today) }))
  const liveSubstitutions = unitSubstitutions.filter(({ status }) => isSubstitutionLive(status))
  const closedSubstitutions = unitSubstitutions.filter(({ status }) => !isSubstitutionLive(status))

  const substitutionRow = ({ item, status }: { item: OrgSubstitution; status: ReturnType<typeof substitutionStatus> }) => {
    const position = snapshot.positions.find((p) => p.id === item.positionId)
    return (
      <li key={item.id} className="org-sub-row">
        <div>
          <p>
            {employeeButton(item.substituteEmployeeId)} <span className="org-muted">замещает</span> {employeeButton(item.substitutedEmployeeId)}
          </p>
          <p className="org-muted org-small">
            {position?.name} · {formatDate(item.startDate)} — {formatDate(item.endDate)}
            {item.basis ? ` · ${item.basis}` : ""}
          </p>
        </div>
        <span className={cn("org-sub-status", `is-${status}`)}>{substitutionStatusLabels[status]}</span>
        {can("substitutions") && isSubstitutionLive(status) ? (
          <div className="org-row-actions">
            <Button size="sm" variant="ghost" onClick={() => onOpen({ kind: "substitution", unit, substitution: item })}>Изменить</Button>
            {status === "active" ? <Button size="sm" variant="ghost" onClick={() => onOpen({ kind: "endSubstitution", substitution: item })}>Завершить</Button> : null}
            <Button size="sm" variant="ghost" onClick={() => onOpen({ kind: "cancelSubstitution", substitution: item })}>Отменить</Button>
          </div>
        ) : null}
      </li>
    )
  }

  return (
    <div className="org-details">
      <header className="org-details-head">
        <div className="org-crumbs" aria-label="Положение в структуре">
          {path.map((step, i) => (
            <span key={step.id}>
              {i > 0 ? <span aria-hidden> / </span> : null}
              {step.id === unit.id ? <span>{step.name}</span> : <button type="button" onClick={() => onSelectUnit(step.id)}>{step.name}</button>}
            </span>
          ))}
        </div>
        <div className="org-title-row">
          <div className="org-title">
            <TypeIcon type={unit.type} className={cn("org-title-icon", `type-${unit.type}`)} />
            <h2>{unit.number ? `${unit.number}. ` : ""}{unit.name}</h2>
            {leadership ? <span className="org-leader-badge">Руководящая позиция</span> : null}
            {can("structure") || can("ckp") || can("heads") ? (
              <Button variant="outline" size="sm" onClick={() => onOpen({ kind: "unit", mode: "edit", unit })}><Pencil data-icon="inline-start" /> Изменить</Button>
            ) : null}
          </div>
          <div className="org-title-actions">
            {permissions.includes("history") ? (
              <Button variant="ghost" size="icon" aria-label="История изменений" title="История изменений" onClick={() => onOpen({ kind: "history", unit })}><History /></Button>
            ) : null}
            <Button variant="outline" size="sm" onClick={() => onOpenTasks(unit.id)}><ListChecks data-icon="inline-start" /> Задачи</Button>
          </div>
        </div>
        <StatsPanel key={unit.id} stats={stats} />
      </header>

      <Block title="Основная информация">
        <dl className="org-info">
          <div><dt>Название</dt><dd>{unit.name}</dd></div>
          <div><dt>Тип</dt><dd>{unitTypeLabel(unit.type)}</dd></div>
          <div><dt>Номер</dt><dd>{unit.number ?? <span className="org-muted">Не предусмотрен</span>}</dd></div>
          <div>
            <dt>Родительское подразделение</dt>
            <dd>{parent ? <button type="button" className="org-link" onClick={() => onSelectUnit(parent.id)}>{parent.number ? `${parent.number}. ` : ""}{parent.name}</button> : <span className="org-muted">Верхний уровень</span>}</dd>
          </div>
          <div>
            <dt>Руководитель</dt>
            <dd>{head ? employeeButton(head.id) : <span className="org-muted">Руководитель не назначен</span>}</dd>
          </div>
          <div className="org-info-wide">
            <dt>ЦКП</dt>
            <dd>{unit.ckp ? <p className="org-ckp">{unit.ckp}</p> : <span className="org-muted">ЦКП не заполнен (ожидает утверждённой формулировки)</span>}</dd>
          </div>
        </dl>
      </Block>

      {leadership ? (
        <Block
          title="Ключевой сотрудник"
          action={can("assignments") && leaderPosition ? <Button size="sm" variant="outline" onClick={() => onOpen({ kind: "keyEmployee", unit })}><UserPlus data-icon="inline-start" /> {leaderHolder ? "Заменить" : "Назначить"}</Button> : null}
        >
          {leaderPosition ? (() => {
            const activeSub = unitSubstitutions.find(({ item, status }) => item.positionId === leaderPosition.id && status === "active")
            return (
              <div className={cn("org-position org-leader-position", focusPositionId === leaderPosition.id && "is-focused")}>
                <div className="org-position-main">
                  <div className="org-position-title">
                    <strong>{leaderPosition.name}</strong>
                    <StatusPill assigned={Boolean(leaderHolder)} />
                    <span className="org-capacity">{leaderHolder ? "1/1" : "0/1"}</span>
                    {activeSub ? <span className="org-sub-chip"><Repeat2 aria-hidden /> Замещение</span> : null}
                  </div>
                  <p className="org-leader-person">
                    {leaderHolder ? (
                      <>
                        {employeeButton(leaderHolder.employeeId)}
                        <span className="org-muted org-small">с {formatDate(leaderHolder.startedAt)}</span>
                      </>
                    ) : <span className="org-muted">Сотрудник не назначен</span>}
                  </p>
                  {activeSub ? <p className="org-sub-line">Исполняет обязанности: {employeeButton(activeSub.item.substituteEmployeeId)} до {formatDate(activeSub.item.endDate)}</p> : null}
                </div>
                {can("substitutions") && leaderHolder ? (
                  <div className="org-row-actions">
                    <Button size="sm" variant="ghost" onClick={() => onOpen({ kind: "substitution", unit, positionId: leaderPosition.id })}><Repeat2 data-icon="inline-start" /> Замещение</Button>
                  </div>
                ) : null}
              </div>
            )
          })() : <p className="org-muted">Руководящая позиция будет создана автоматически</p>}
        </Block>
      ) : (
      <>
      <Block title="Ключевые сотрудники" count={keyEmployees.length} action={addEmployeeButton()}>
        {keyEmployees.length ? (
          <ul className="org-people">
            {keyEmployees.map(([id, value]) => (
              <li key={id}>
                <span className="org-person">{employeeButton(id)}<span className="org-muted org-small">{value.positions.join(", ")}{value.unitName && !value.direct ? ` · ${value.unitName}` : ""}</span></span>
                {can("key_employees") ? <Button size="sm" variant="ghost" onClick={() => onToggleKey(id, false)}><Star data-icon="inline-start" className="org-star-on" /> Снять отметку</Button> : <Star className="org-star-on" aria-label="Ключевой сотрудник" />}
              </li>
            ))}
          </ul>
        ) : <p className="org-muted">Ключевые сотрудники не отмечены</p>}
      </Block>

      <Block title="Остальные сотрудники" count={otherEmployees.length} action={addEmployeeButton()}>
        {otherEmployees.length ? (
          <ul className="org-people">
            {otherEmployees.map(([id, value]) => (
              <li key={id}>
                <span className="org-person">{employeeButton(id)}<span className="org-muted org-small">{value.positions.join(", ")}</span></span>
                {can("key_employees") ? <Button size="sm" variant="ghost" onClick={() => onToggleKey(id, true)}><Star data-icon="inline-start" /> Ключевой</Button> : null}
              </li>
            ))}
          </ul>
        ) : <p className="org-muted">В самой единице нет назначенных сотрудников{stats.nestedEmployees ? `. Во вложенных подразделениях: ${stats.nestedEmployees}` : ""}</p>}
      </Block>

      <Block
        title="Должности"
        count={positions.length}
        action={can("positions") ? <Button size="sm" variant="outline" onClick={() => onOpen({ kind: "position", unit })}><Plus data-icon="inline-start" /> Должность</Button> : null}
      >
        {positions.length ? (
          <ul className="org-positions">
            {positions.map((position) => {
              const holders = index.activeByPosition.get(position.id) ?? []
              const vacancies = positionVacancies(position, holders.length)
              const activeSub = unitSubstitutions.find(({ item, status }) => item.positionId === position.id && status === "active")
              return (
                <li key={position.id} className={cn("org-position", focusPositionId === position.id && "is-focused")}>
                  <div className="org-position-main">
                    <div className="org-position-title">
                      <strong>{position.name}</strong>
                      <StatusPill assigned={holders.length > 0} />
                      {activeSub ? <span className="org-sub-chip"><Repeat2 aria-hidden /> Замещение</span> : null}
                    </div>
                    <p className="org-position-meta">
                      {position.headcount !== null ? `Занято ${holders.length} из ${position.headcount}` : holders.length ? `Назначено: ${holders.length}` : "Штат не задан"}
                      {position.headcount !== null && vacancies > 0 ? ` · свободно ${vacancies}` : ""}
                    </p>
                    {holders.length ? (
                      <ul className="org-holders">
                        {holders.map((assignment) => (
                          <li key={assignment.id}>
                            {employeeButton(assignment.employeeId)}
                            <span className="org-muted org-small">с {formatDate(assignment.startedAt)}</span>
                            {can("assignments") ? (
                              <Button size="sm" variant="ghost" onClick={() => onOpen({ kind: "unassign", assignmentId: assignment.id, label: `${index.employeeById.get(assignment.employeeId)?.fullName ?? ""} — ${position.name}` })}>
                                <UserMinus data-icon="inline-start" /> Снять
                              </Button>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                    {activeSub ? (
                      <p className="org-sub-line">Исполняет обязанности: {employeeButton(activeSub.item.substituteEmployeeId)} до {formatDate(activeSub.item.endDate)}</p>
                    ) : null}
                  </div>
                  <div className="org-row-actions">
                    {addEmployeeButton({ unitId: unit.id, positionId: position.id })}
                    {can("substitutions") && holders.length ? <Button size="sm" variant="ghost" onClick={() => onOpen({ kind: "substitution", unit, positionId: position.id })}><Repeat2 data-icon="inline-start" /> Замещение</Button> : null}
                    {can("positions") ? <Button size="sm" variant="ghost" onClick={() => onOpen({ kind: "position", unit, position })}><Pencil data-icon="inline-start" /> Изменить</Button> : null}
                    {can("positions") ? <Button size="sm" variant="ghost" onClick={() => onOpen({ kind: "archivePosition", position })}><Archive data-icon="inline-start" /> В архив</Button> : null}
                  </div>
                </li>
              )
            })}
          </ul>
        ) : <p className="org-muted">Должности не внесены. Данные появятся после заполнения утверждённой схемой.</p>}
      </Block>
      </>
      )}

      <Block
        title="Вложенные подразделения"
        count={children.length}
        action={can("structure") ? <Button size="sm" variant="outline" onClick={() => onOpen({ kind: "unit", mode: "create", parentId: unit.id })}><Plus data-icon="inline-start" /> Подразделение</Button> : null}
      >
        {children.length ? (
          <ul className="org-children">
            {children.map((child) => {
              const childStats = unitStats(index, child.id)
              return (
                <li key={child.id}>
                  <button type="button" onClick={() => onSelectUnit(child.id)}>
                    <TypeIcon type={child.type} className={cn("org-tree-icon", `type-${child.type}`)} />
                    <span className="org-child-name">{child.number ? `${child.number}. ` : ""}{child.name}</span>
                    <span className="org-muted org-small">{unitTypeLabel(child.type)} · {childStats.totalEmployees} сотр.{childStats.totalVacancies ? ` · вакантно ${childStats.totalVacancies}` : ""}</span>
                  </button>
                  {!isLeadershipType(child.type) && (index.positionsByUnit.get(child.id) ?? []).length ? addEmployeeButton({ unitId: child.id }, true) : null}
                </li>
              )
            })}
          </ul>
        ) : <p className="org-muted">Вложенных подразделений нет</p>}
      </Block>

      <Block
        title="Действующие замещения"
        count={liveSubstitutions.length}
        action={
          <div className="org-block-actions">
            {closedSubstitutions.length ? <Button size="sm" variant="ghost" onClick={() => setShowClosed((value) => !value)}>{showClosed ? "Скрыть завершённые" : `История (${closedSubstitutions.length})`}</Button> : null}
            {can("substitutions") ? <Button size="sm" variant="outline" onClick={() => onOpen({ kind: "substitution", unit })}><Plus data-icon="inline-start" /> Замещение</Button> : null}
          </div>
        }
      >
        {liveSubstitutions.length ? <ul className="org-subs">{liveSubstitutions.map(substitutionRow)}</ul> : <p className="org-muted">Действующих и запланированных замещений нет</p>}
        {showClosed && closedSubstitutions.length ? <ul className="org-subs org-subs-closed">{closedSubstitutions.map(substitutionRow)}</ul> : null}
      </Block>

      {can("structure") && unit.parentId !== null ? (
        <div className="org-danger-zone">
          <Button size="sm" variant="ghost" onClick={() => onOpen({ kind: "archiveUnit", unit })}><Archive data-icon="inline-start" /> Архивировать единицу</Button>
        </div>
      ) : null}
    </div>
  )
}
