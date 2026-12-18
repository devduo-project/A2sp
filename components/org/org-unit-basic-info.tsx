"use client"

import { useState, type ReactNode } from "react"
import { Pencil, Repeat2, UserMinus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { EmployeePicker } from "@/components/org/employee-picker"
import { EmployeeAvatar } from "@/components/org/employee-avatar"
import { saveUnit, setUnitDeputy } from "@/app/actions/org-structure"
import { formatDate } from "@/lib/org/stats"
import { isLeadershipType, unitTypeLabel, type OrgEmployee, type OrgPermission, type OrgSubstitution, type OrgUnit } from "@/lib/org/types"
import type { RunAction } from "@/components/org/org-dialogs"

type Props = {
  unit: OrgUnit
  parent: OrgUnit | undefined
  employees: OrgEmployee[]
  employeeById: Map<number, OrgEmployee>
  activeSubstitution: OrgSubstitution | undefined
  permissions: OrgPermission[]
  photos: Record<number, number | null>
  run: RunAction
  onSelectUnit: (unitId: number) => void
  onOpenEmployee: (employeeId: number) => void
  onSubstitute: () => void
}

export function OrgUnitBasicInfo({ unit, parent, employees, employeeById, activeSubstitution, permissions, photos, run, onSelectUnit, onOpenEmployee, onSubstitute }: Props) {
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [name, setName] = useState(unit.name)
  const [number, setNumber] = useState(unit.number ?? "")
  const [headId, setHeadId] = useState<number | null>(unit.headEmployeeId)
  const [deputyId, setDeputyId] = useState<number | null>(unit.deputyEmployeeId)
  const [confirmRemoval, setConfirmRemoval] = useState(false)

  const can = (permission: OrgPermission) => permissions.includes(permission)
  const leadership = isLeadershipType(unit.type)
  const canEdit = can("structure") || can("heads")
  const head = unit.headEmployeeId !== null ? employeeById.get(unit.headEmployeeId) : undefined
  const deputy = unit.deputyEmployeeId !== null ? employeeById.get(unit.deputyEmployeeId) : undefined

  const startEditing = () => {
    setName(unit.name)
    setNumber(unit.number ?? "")
    setHeadId(unit.headEmployeeId)
    setDeputyId(unit.deputyEmployeeId)
    setEditing(true)
  }

  const person = (employee: OrgEmployee | undefined, label?: string): ReactNode =>
    employee ? (
      <button type="button" className="org-link emp-ref" onClick={() => onOpenEmployee(employee.id)}>
        <EmployeeAvatar employeeId={employee.id} fullName={employee.fullName} photoVersion={photos[employee.id]} size="xs" />
        <span>{employee.fullName}</span>
        {label ? <span className="org-deputy-label">{label}</span> : null}
      </button>
    ) : null

  const persist = async () => {
    setSaving(true)
    let ok = true
    const structureChanged = name.trim() !== unit.name || number.trim() !== (unit.number ?? "") || (!leadership && headId !== unit.headEmployeeId)
    if (structureChanged) {
      ok = await run(
        saveUnit({
          id: unit.id,
          name,
          number,
          type: unit.type,
          parentId: unit.parentId,
          ckp: unit.ckp ?? "",
          headEmployeeId: leadership ? unit.headEmployeeId : headId,
        }),
        "Основная информация сохранена",
      )
    }
    if (ok && deputyId !== unit.deputyEmployeeId) {
      ok = await run(setUnitDeputy(unit.id, deputyId), deputyId === null ? "Заместитель снят" : "Заместитель назначен")
    }
    setSaving(false)
    if (ok) setEditing(false)
  }

  const submit = () => {
    if (!name.trim()) return
    if (unit.deputyEmployeeId !== null && deputyId === null) setConfirmRemoval(true)
    else void persist()
  }

  const selectable = (excludeId: number | null) => employees.filter((employee) => employee.id !== excludeId)

  return (
    <section className="org-block">
      <header className="org-block-head">
        <h3>
          Основная информация
          {canEdit && !editing ? (
            <Button type="button" variant="ghost" size="icon-sm" aria-label="Редактировать основную информацию" title="Редактировать" onClick={startEditing}>
              <Pencil />
            </Button>
          ) : null}
        </h3>
        {!editing && can("substitutions") && head ? (
          <Button size="sm" variant="outline" onClick={onSubstitute}><Repeat2 data-icon="inline-start" /> Оформить замещение</Button>
        ) : null}
      </header>

      {editing ? (
        <form className="org-form" onSubmit={(event) => { event.preventDefault(); submit() }}>
          <div className="org-form-row">
            <label className="org-field">
              <span className="org-field-label">Название</span>
              <Input value={name} onChange={(event) => setName(event.target.value)} maxLength={200} required disabled={!can("structure")} />
            </label>
            <label className="org-field">
              <span className="org-field-label">Номер</span>
              <Input value={number} onChange={(event) => setNumber(event.target.value)} maxLength={20} placeholder="Не предусмотрен" disabled={!can("structure")} />
            </label>
          </div>
          <div className="org-field">
            <span className="org-field-label">Руководитель</span>
            {leadership ? (
              <p className="org-field-hint">Руководитель узла меняется в блоке «Ключевой сотрудник» ниже.</p>
            ) : (
              <EmployeePicker employees={selectable(deputyId)} value={headId} onChange={setHeadId} photos={photos} clearable disabled={!can("heads")} placeholder="Найдите сотрудника" ariaLabel="Руководитель" />
            )}
          </div>
          <div className="org-field">
            <span className="org-field-label">Заместитель <span className="org-muted">(необязательно)</span></span>
            <EmployeePicker employees={selectable(headId)} value={deputyId} onChange={setDeputyId} photos={photos} clearable disabled={!can("heads")} placeholder="Заместитель не назначен" ariaLabel="Заместитель" />
          </div>
          <div className="org-row-actions">
            <Button type="submit" size="sm" disabled={saving || !name.trim()}>{saving ? "Сохранение…" : "Сохранить"}</Button>
            <Button type="button" size="sm" variant="ghost" disabled={saving} onClick={() => setEditing(false)}>Отмена</Button>
          </div>
        </form>
      ) : (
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
            <dd>{head ? person(head) : <span className="org-muted">Руководитель не назначен</span>}</dd>
          </div>
          {deputy ? <div><dt>Заместитель</dt><dd>{person(deputy)}</dd></div> : null}
          {activeSubstitution ? (
            <div className="org-info-wide">
              <dt>Замещение</dt>
              <dd className="org-substitute-card">
                <Repeat2 aria-hidden />
                <span>
                  {person(employeeById.get(activeSubstitution.substituteEmployeeId), "Замещает")}
                  <span className="org-muted org-small"> {formatDate(activeSubstitution.startDate)} — {formatDate(activeSubstitution.endDate)}{activeSubstitution.basis ? ` · ${activeSubstitution.basis}` : ""}</span>
                </span>
              </dd>
            </div>
          ) : null}
        </dl>
      )}

      <AlertDialog open={confirmRemoval} onOpenChange={setConfirmRemoval}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Снять заместителя?</AlertDialogTitle>
            <AlertDialogDescription>
              {deputy?.fullName ?? "Сотрудник"} перестанет быть заместителем «{unit.name}». Должность и назначения сотрудника не изменятся.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Отмена</AlertDialogCancel>
            <AlertDialogAction onClick={() => { setConfirmRemoval(false); void persist() }}>
              <UserMinus data-icon="inline-start" /> Снять
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  )
}
