"use client"

import { useCallback, useMemo, useState } from "react"
import { toast } from "sonner"
import { ChevronsDownUp, ChevronsUpDown, History, Pencil, UserPlus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { archivePosition, archiveUnit, cancelSubstitution, endSubstitution, setEmployeeKey, unassignEmployee } from "@/app/actions/org-structure"
import { OrgTree } from "@/components/org/org-tree"
import { OrgUnitDetails, type OrgDialog } from "@/components/org/org-unit-details"
import {
  AssignDialog,
  ConfirmDialog,
  EmployeeCardStub,
  EmployeeDialog,
  HistoryDialog,
  PositionDialog,
  SubstitutionDialog,
  UnitDialog,
  type ConfirmState,
  type RunAction,
} from "@/components/org/org-dialogs"
import { buildIndex } from "@/lib/org/stats"
import type { OrgAccess, OrgResult, OrgSnapshot } from "@/lib/org/types"
import "@/components/org/org-page.css"

type Props = { initial: { snapshot: OrgSnapshot; access: OrgAccess } | null }

export function OrgPage({ initial }: Props) {
  const [snapshot, setSnapshot] = useState<OrgSnapshot | null>(initial?.snapshot ?? null)
  const access = initial?.access
  const index = useMemo(() => (snapshot ? buildIndex(snapshot) : null), [snapshot])
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [focusPositionId, setFocusPositionId] = useState<number | null>(null)
  const [editMode, setEditMode] = useState(false)
  const [dialog, setDialog] = useState<OrgDialog | null>(null)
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
    if (success) toast.success(success)
    return true
  }, [])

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
  const canEdit = access.permissions.some((permission) => permission !== "history")

  const toggle = (id: number) =>
    setExpanded((current) => {
      const next = new Set(current)
      if (!next.delete(id)) next.add(id)
      return next
    })

  const revealAndSelect = (id: number) => {
    setSelectedId(id)
    setFocusPositionId(null)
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
  const shared = { snapshot, index, permissions: access.permissions, run, onClose: close }

  return (
    <div className="org-page">
      <aside className="org-tree-pane" aria-label="Дерево структуры">
        <div className="org-pane-head">
          <h2>Структура</h2>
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
            selectedUnitId={effectiveSelected}
            selectedPositionId={focusPositionId}
            onToggle={toggle}
            onSelectUnit={revealAndSelect}
            onSelectPosition={(unitId, positionId) => {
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

      <section className="org-detail-pane" aria-label="Информация о подразделении">
        <div className="org-toolbar">
          <p className="org-toolbar-mode">{editMode ? "Режим редактирования" : "Просмотр"}</p>
          <div className="org-title-actions">
            {editMode && access.permissions.includes("assignments") ? <Button variant="outline" size="sm" onClick={() => setDialog({ kind: "employee" })}><UserPlus data-icon="inline-start" /> Сотрудник</Button> : null}
            {access.permissions.includes("history") ? <Button variant="outline" size="sm" onClick={() => setDialog({ kind: "history", unit: null })}><History data-icon="inline-start" /> Вся история</Button> : null}
            {canEdit ? (
              <Button size="sm" variant={editMode ? "default" : "outline"} onClick={() => setEditMode((value) => !value)}>
                <Pencil data-icon="inline-start" /> {editMode ? "Готово" : "Редактировать"}
              </Button>
            ) : null}
          </div>
        </div>
        {unit ? (
          <OrgUnitDetails
            snapshot={snapshot}
            index={index}
            unit={unit}
            focusPositionId={focusPositionId}
            editMode={editMode}
            permissions={access.permissions}
            onSelectUnit={revealAndSelect}
            onOpen={setDialog}
            onToggleKey={(employeeId, isKey) => void run(setEmployeeKey(employeeId, isKey), isKey ? "Сотрудник отмечен как ключевой" : "Отметка снята")}
          />
        ) : (
          <div className="placeholder"><h2>Структура пока пуста</h2></div>
        )}
      </section>

      {dialog?.kind === "unit" ? <UnitDialog key={dialog.unit?.id ?? `new-${dialog.parentId}`} mode={dialog.mode} unit={dialog.unit} parentId={dialog.parentId} {...shared} /> : null}
      {dialog?.kind === "position" ? <PositionDialog unit={dialog.unit} position={dialog.position} run={run} onClose={close} /> : null}
      {dialog?.kind === "employee" ? <EmployeeDialog permissions={access.permissions} run={run} onClose={close} /> : null}
      {dialog?.kind === "assign" ? <AssignDialog position={dialog.position} snapshot={snapshot} index={index} run={run} onClose={close} /> : null}
      {dialog?.kind === "substitution" ? <SubstitutionDialog unit={dialog.unit} substitution={dialog.substitution} initialPositionId={dialog.positionId} snapshot={snapshot} index={index} run={run} onClose={close} /> : null}
      {dialog?.kind === "employeeCard" ? <EmployeeCardStub employeeId={dialog.employeeId} snapshot={snapshot} index={index} onClose={close} /> : null}
      {dialog?.kind === "history" ? <HistoryDialog unit={dialog.unit} onClose={close} /> : null}
      {confirm ? <ConfirmDialog state={confirm} onClose={close} /> : null}
    </div>
  )
}
