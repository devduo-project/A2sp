"use client"

import { useCallback, useMemo, useState } from "react"
import { toast } from "sonner"
import useSWR from "swr"
import { ArrowLeft, ChevronsDownUp, ChevronsUpDown, History } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { archivePosition, archiveUnit, cancelSubstitution, endSubstitution, setEmployeeKey, unassignEmployee } from "@/app/actions/org-structure"
import { getEmployeeProfiles } from "@/app/actions/org-profiles"
import { EmployeeProfile } from "@/components/org/employee-profile"
import { emptyProfile } from "@/lib/org/profile"
import { OrgTree } from "@/components/org/org-tree"
import { OrgUnitDetails, type OrgDialog } from "@/components/org/org-unit-details"
import { EmployeeAssignDialog, KeyEmployeeDialog, PositionDialog } from "@/components/org/org-employee-dialogs"
import { EmployeeEmptyState, EmployeeList } from "@/components/org/org-employee-directory"
import { OrgViewSwitcher, type OrgView } from "@/components/org/org-view-switcher"
import {
  ConfirmDialog,
  HistoryDialog,
  SubstitutionDialog,
  UnitDialog,
  type ConfirmState,
  type RunAction,
} from "@/components/org/org-dialogs"
import { buildDirectory, buildIndex } from "@/lib/org/stats"
import type { OrgAccess, OrgResult, OrgSnapshot } from "@/lib/org/types"
import "@/components/org/org-page.css"

type Props = {
  initial: { snapshot: OrgSnapshot; access: OrgAccess } | null
  onOpenTasks: (unitId: number) => void
  onOpenTask: (taskId: number) => void
  onSnapshotChange: (snapshot: OrgSnapshot) => void
}

export function OrgPage({ initial, onOpenTasks, onOpenTask, onSnapshotChange }: Props) {
  const [snapshot, setSnapshot] = useState<OrgSnapshot | null>(initial?.snapshot ?? null)
  const access = initial?.access
  const index = useMemo(() => (snapshot ? buildIndex(snapshot) : null), [snapshot])
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [focusPositionId, setFocusPositionId] = useState<number | null>(null)
  const [view, setView] = useState<OrgView>("departments")
  const [deptDetailOpen, setDeptDetailOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [employeeId, setEmployeeId] = useState<number | null>(null)
  const [dialog, setDialog] = useState<OrgDialog | null>(null)
  const { data: profiles, mutate: mutateProfiles } = useSWR("employee-profiles", () => getEmployeeProfiles())
  const photos = useMemo(() => Object.fromEntries((profiles ?? []).map((item) => [item.employeeId, item.photoVersion])) as Record<number, number | null>, [profiles])
  const [expanded, setExpanded] = useState<Set<number>>(() => {
    const roots = initial?.snapshot.units.filter((unit) => unit.parentId === null).map((unit) => unit.id) ?? []
    const second = initial?.snapshot.units.filter((unit) => unit.parentId !== null && roots.includes(unit.parentId)).map((unit) => unit.id) ?? []
    return new Set([...roots, ...second])
  })

  const run: RunAction = useCallback(async (action: Promise<OrgResult>, success?: string) => {
    const result = await action
    if (!result.ok) {
      toast.error(result.error)
      return false
    }
    setSnapshot(result.snapshot)
    onSnapshotChange(result.snapshot)
    if (success) toast.success(success)
    return true
  }, [onSnapshotChange])

  if (!snapshot || !index || !access) {
    return (
      <div className="placeholder">
        <h2>Не удалось загрузить структуру</h2>
        <p>Обновите страницу. Если ошибка повторяется, проверьте подключение к базе данных.</p>
      </div>
    )
  }

  const roots = index.childrenByUnit.get(null) ?? []
  const effectiveSelected = selectedId !== null && index.unitById.has(selectedId) ? selectedId : roots[0]?.id ?? null
  const unit = effectiveSelected !== null ? index.unitById.get(effectiveSelected) : undefined
  const directory = buildDirectory(index)

  const toggle = (id: number) =>
    setExpanded((current) => {
      const next = new Set(current)
      if (!next.delete(id)) next.add(id)
      return next
    })

  const revealAndSelect = (id: number) => {
    setSelectedId(id)
    setFocusPositionId(null)
    setDeptDetailOpen(true)
    setExpanded((current) => {
      const next = new Set(current)
      let cursor = index.unitById.get(id)
      while (cursor) {
        next.add(cursor.id)
        cursor = cursor.parentId !== null ? index.unitById.get(cursor.parentId) : undefined
      }
      return next
    })
  }

  const confirm: ConfirmState | null = (() => {
    if (!dialog) return null
    switch (dialog.kind) {
      case "archiveUnit":
        return { title: "Архивировать единицу?", text: `«${dialog.unit.name}» и её должности исчезнут из дерева, но останутся в истории.`, confirmLabel: "Архивировать", destructive: true, askComment: true, action: (comment) => run(archiveUnit(dialog.unit.id, comment), "Единица архивирована") }
      case "archivePosition":
        return { title: "Архивировать должность?", text: `«${dialog.position.name}» исчезнет из структуры, история сохранится.`, confirmLabel: "Архивировать", destructive: true, action: () => run(archivePosition(dialog.position.id), "Должность архивирована") }
      case "unassign":
        return { title: "Снять назначение?", text: `${dialog.label}. Сотрудник останется в системе, запись о назначении сохранится в истории.`, confirmLabel: "Снять", destructive: true, action: () => run(unassignEmployee(dialog.assignmentId), "Назначение снято") }
      case "endSubstitution":
        return { title: "Завершить замещение?", text: "Постоянное назначение замещаемого сотрудника не изменится.", confirmLabel: "Завершить", askComment: true, action: (comment) => run(endSubstitution(dialog.substitution.id, comment), "Замещение завершено") }
      case "cancelSubstitution":
        return { title: "Отменить замещение?", text: "Запись останется в истории со статусом «Отменено».", confirmLabel: "Отменить замещение", destructive: true, askComment: true, action: (comment) => run(cancelSubstitution(dialog.substitution.id, comment), "Замещение отменено") }
      default:
        return null
    }
  })()

  const close = () => setDialog(null)
  const openDialog = (next: OrgDialog) => {
    if (next.kind === "employeeCard") {
      setDialog(null)
      setEmployeeId(next.employeeId)
      setView("employees")
      return
    }
    setDialog(next)
  }
  const openUnitFromProfile = (id: number) => {
    setView("departments")
    revealAndSelect(id)
  }
  const detailOpen = view === "employees" ? employeeId !== null : deptDetailOpen
  const profileEmployee = employeeId !== null ? index.employeeById.get(employeeId) : undefined
  const shared = { snapshot, index, permissions: access.permissions, run, onClose: close }

  return (
    <div className="org-page">
      <OrgViewSwitcher value={view} onChange={setView} />
      <div className={cn("org-panes", detailOpen && "is-detail-open")}>
      {view === "employees" ? (
        <EmployeeList
          entries={directory}
          index={index}
          query={query}
          selectedId={employeeId}
          canCreate={access.permissions.includes("assignments")}
          photos={photos}
          onQuery={setQuery}
          onSelect={setEmployeeId}
          onCreate={() => setDialog({ kind: "employee" })}
        />
      ) : (
      <aside className="org-tree-pane" aria-label="Дерево структуры">
        <div className="org-pane-head">
          <div className="org-pane-title">
            <h2>Структура</h2>
            {access.permissions.includes("history") ? (
              <Button variant="ghost" size="icon" aria-label="Вся история структуры" title="Вся история структуры" onClick={() => setDialog({ kind: "history", unit: null })}><History /></Button>
            ) : null}
          </div>
          <div className="org-pane-tools">
            <Button variant="ghost" size="icon" aria-label="Развернуть всё" title="Развернуть всё" onClick={() => setExpanded(new Set(index.units.map((item) => item.id)))}><ChevronsUpDown /></Button>
            <Button variant="ghost" size="icon" aria-label="Свернуть всё" title="Свернуть всё" onClick={() => setExpanded(new Set(roots.map((item) => item.id)))}><ChevronsDownUp /></Button>
          </div>
        </div>
        <div className="org-tree-scroll">
          <OrgTree
            index={index}
            snapshot={snapshot}
            expanded={expanded}
            selectedUnitId={employeeId === null ? effectiveSelected : null}
            selectedPositionId={focusPositionId}
            photos={photos}
            onToggle={toggle}
            onSelectUnit={revealAndSelect}
            onSelectPosition={(unitId, positionId) => {
              setEmployeeId(null)
              setSelectedId(unitId)
              setFocusPositionId(positionId)
            }}
          />
        </div>
        <div className="org-legend" aria-hidden>
          <span><i className="org-dot is-assigned" /> Сотрудник назначен</span>
          <span><i className="org-dot is-vacant" /> Не назначен</span>
        </div>
      </aside>
      )}

      <section className="org-detail-pane" aria-label={view === "employees" ? "Профиль сотрудника" : "Информация о подразделении"}>
        {view === "departments" && unit ? (
          <button type="button" className="org-mobile-back" onClick={() => setDeptDetailOpen(false)}><ArrowLeft aria-hidden /> К структуре</button>
        ) : null}
        {view === "employees" && !profileEmployee ? (
          <EmployeeEmptyState />
        ) : view === "employees" && profileEmployee ? (
          <EmployeeProfile
            key={profileEmployee.id}
            employee={profileEmployee}
            profile={(profiles ?? []).find((item) => item.employeeId === profileEmployee.id) ?? emptyProfile(profileEmployee.id)}
            snapshot={snapshot}
            index={index}
            canEdit={access.permissions.includes("assignments")}
            run={run}
            backLabel="К списку"
            onBack={() => setEmployeeId(null)}
            onProfiles={(next) => void mutateProfiles(next, false)}
            onOpenEmployee={setEmployeeId}
            onOpenUnit={openUnitFromProfile}
            onOpenDialog={openDialog}
            onOpenTask={onOpenTask}
          />
        ) : unit ? (
          <OrgUnitDetails
            snapshot={snapshot}
            index={index}
            unit={unit}
            focusPositionId={focusPositionId}
            permissions={access.permissions}
            onSelectUnit={revealAndSelect}
            onOpen={openDialog}
            photos={photos}
            run={run}
            onOpenTasks={onOpenTasks}
            onToggleKey={(employeeId, isKey) => void run(setEmployeeKey(employeeId, isKey), isKey ? "Сотрудник отмечен как ключевой" : "Отметка снята")}
          />
        ) : (
          <div className="placeholder"><h2>Структура пока пуста</h2></div>
        )}
      </section>
      </div>

      {dialog?.kind === "unit" ? <UnitDialog key={dialog.unit?.id ?? `new-${dialog.parentId}`} mode={dialog.mode} unit={dialog.unit} parentId={dialog.parentId} {...shared} /> : null}
      {dialog?.kind === "position" ? <PositionDialog key={dialog.position?.id ?? `new-${dialog.unit.id}`} unit={dialog.unit} position={dialog.position} snapshot={snapshot} index={index} run={run} onClose={close} /> : null}
      {dialog?.kind === "employee" ? <EmployeeAssignDialog newOnly unitId={dialog.unitId} positionId={dialog.positionId} {...shared} /> : null}
      {dialog?.kind === "assign" ? <EmployeeAssignDialog unitId={dialog.unitId} positionId={dialog.positionId} employeeId={dialog.employeeId} {...shared} /> : null}
      {dialog?.kind === "keyEmployee" ? <KeyEmployeeDialog key={dialog.unit.id} unit={dialog.unit} snapshot={snapshot} index={index} run={run} onClose={close} /> : null}
      {dialog?.kind === "substitution" ? <SubstitutionDialog unit={dialog.unit} substitution={dialog.substitution} snapshot={snapshot} index={index} photos={photos} run={run} onClose={close} /> : null}
      {dialog?.kind === "history" ? <HistoryDialog unit={dialog.unit} onClose={close} /> : null}
      {confirm ? <ConfirmDialog state={confirm} onClose={close} /> : null}
    </div>
  )
}
