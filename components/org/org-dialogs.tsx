"use client"

import { useMemo, useState, type ReactNode } from "react"
import useSWR from "swr"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Checkbox } from "@/components/ui/checkbox"
import { getOrgHistory, saveSubstitution, saveUnit } from "@/app/actions/org-structure"
import {
  buildIndex,
  descendantIds,
  findSubstitutionConflicts,
  formatDate,
  substitutionStatus,
  unitPath,
  type OrgIndex,
} from "@/lib/org/stats"
import {
  historyEventLabels,
  substitutionStatusLabels,
  unitTypeLabel,
  unitTypes,
  type OrgPermission,
  type OrgPosition,
  type OrgResult,
  type OrgSnapshot,
  type OrgSubstitution,
  type OrgUnit,
  isLeadershipType,
} from "@/lib/org/types"

export type RunAction = (action: Promise<OrgResult>, success?: string) => Promise<boolean>

type BaseProps = {
  snapshot: OrgSnapshot
  index: OrgIndex
  permissions: OrgPermission[]
  run: RunAction
  onClose: () => void
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="org-field">
      <span className="org-field-label">{label}</span>
      {children}
      {hint ? <span className="org-field-hint">{hint}</span> : null}
    </label>
  )
}

export function Shell({ title, description, onClose, children, wide }: { title: string; description?: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className={wide ? "org-dialog org-dialog-wide" : "org-dialog"}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description ? <DialogDescription>{description}</DialogDescription> : <DialogDescription className="sr-only">{title}</DialogDescription>}
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  )
}

export function Footer({ busy, onClose, submitLabel, disabled }: { busy: boolean; onClose: () => void; submitLabel: string; disabled?: boolean }) {
  return (
    <DialogFooter className="org-dialog-footer">
      <Button type="button" variant="ghost" onClick={onClose} disabled={busy}>Отмена</Button>
      <Button type="submit" disabled={busy || disabled}>{busy ? "Сохранение..." : submitLabel}</Button>
    </DialogFooter>
  )
}

const NONE = "none"

export function employeeOptions(snapshot: OrgSnapshot, exclude: Set<number> = new Set()) {
  return snapshot.employees.filter((employee) => employee.status === "active" && !exclude.has(employee.id))
}

export function UnitDialog({ mode, unit, parentId, snapshot, index, permissions, run, onClose }: BaseProps & { mode: "create" | "edit"; unit?: OrgUnit; parentId?: number | null }) {
  const [name, setName] = useState(unit?.name ?? "")
  const [number, setNumber] = useState(unit?.number ?? "")
  const [type, setType] = useState<string>(unit?.type ?? "division")
  const [parent, setParent] = useState<string>(String(unit?.parentId ?? parentId ?? NONE))
  const [ckp, setCkp] = useState(unit?.ckp ?? "")
  const [head, setHead] = useState<string>(String(unit?.headEmployeeId ?? NONE))
  const [comment, setComment] = useState("")
  const [busy, setBusy] = useState(false)
  const canStructure = permissions.includes("structure")
  const isRoot = mode === "edit" && unit?.parentId === null

  const parentOptions = useMemo(() => {
    const blocked = new Set<number>(unit ? [unit.id, ...descendantIds(index, unit.id)] : [])
    const list: { unit: OrgUnit; depth: number }[] = []
    const walk = (parentKey: number | null, depth: number) => {
      for (const child of index.childrenByUnit.get(parentKey) ?? []) {
        if (blocked.has(child.id)) continue
        list.push({ unit: child, depth })
        walk(child.id, depth + 1)
      }
    }
    walk(null, 0)
    return list
  }, [index, unit])

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    const ok = await run(
      saveUnit({
        id: unit?.id,
        name,
        number,
        type,
        parentId: parent === NONE ? null : Number(parent),
        ckp,
        headEmployeeId: head === NONE ? null : Number(head),
        comment,
      }),
      mode === "create" ? "Организационная единица создана" : "Изменения сохранены",
    )
    setBusy(false)
    if (ok) onClose()
  }

  return (
    <Shell title={mode === "create" ? "Новая организационная единица" : "Редактирование единицы"} onClose={onClose}>
      <form className="org-form" onSubmit={submit}>
        <Field label="Название">
          <Input value={name} onChange={(event) => setName(event.target.value)} maxLength={200} required disabled={!canStructure} autoFocus />
        </Field>
        <div className="org-form-row">
          <Field label="Тип">
            <Select value={type} onValueChange={setType} disabled={!canStructure}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{unitTypes.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
          <Field label="Номер" hint="Если предусмотрен схемой">
            <Input value={number} onChange={(event) => setNumber(event.target.value)} maxLength={20} disabled={!canStructure} />
          </Field>
        </div>
        {!isRoot ? (
          <Field label="Родительское подразделение" hint={mode === "edit" ? "Единицу нельзя перенести внутрь себя или своих потомков" : undefined}>
            <Select value={parent} onValueChange={setParent} disabled={!canStructure}>
              <SelectTrigger><SelectValue placeholder="Выберите родителя" /></SelectTrigger>
              <SelectContent>
                {parentOptions.map(({ unit: option, depth }) => (
                  <SelectItem key={option.id} value={String(option.id)}>{`${"— ".repeat(depth)}${option.number ? `${option.number}. ` : ""}${option.name}`}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        ) : null}
        {isLeadershipType(type) ? (
          <p className="org-note">Это руководящая позиция: ключевой сотрудник назначается в карточке единицы, отдельная должность создаётся автоматически.</p>
        ) : (
          <Field label="Руководитель">
            <Select value={head} onValueChange={setHead} disabled={!permissions.includes("heads")}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE}>Не назначен</SelectItem>
                {employeeOptions(snapshot).map((employee) => <SelectItem key={employee.id} value={String(employee.id)}>{employee.fullName}</SelectItem>)}
              </SelectContent>
            </Select>
          </Field>
        )}
        <Field label="ЦКП" hint="Только утверждённая формулировка. Система не заполняет это поле сама.">
          <Textarea value={ckp} onChange={(event) => setCkp(event.target.value)} rows={4} maxLength={4000} disabled={!permissions.includes("ckp")} />
        </Field>
        <Field label="Основание или комментарий (необязательно)">
          <Input value={comment} onChange={(event) => setComment(event.target.value)} maxLength={500} />
        </Field>
        <Footer busy={busy} onClose={onClose} submitLabel={mode === "create" ? "Создать" : "Сохранить"} disabled={!name.trim() || (parent === NONE && !isRoot)} />
      </form>
    </Shell>
  )
}

export function SubstitutionDialog({ unit, substitution, initialPositionId, snapshot, index, run, onClose }: Omit<BaseProps, "permissions"> & { unit: OrgUnit; substitution?: OrgSubstitution; initialPositionId?: number }) {
  const positions = (index.positionsByUnit.get(unit.id) ?? []).filter((position) => (index.activeByPosition.get(position.id) ?? []).length > 0)
  const [positionId, setPositionId] = useState(String(substitution?.positionId ?? initialPositionId ?? ""))
  const [substitutedId, setSubstitutedId] = useState(String(substitution?.substitutedEmployeeId ?? ""))
  const [substituteId, setSubstituteId] = useState(String(substitution?.substituteEmployeeId ?? ""))
  const [startDate, setStartDate] = useState(substitution?.startDate ?? snapshot.today)
  const [endDate, setEndDate] = useState(substitution?.endDate ?? snapshot.today)
  const [basis, setBasis] = useState(substitution?.basis ?? "")
  const [comment, setComment] = useState(substitution?.comment ?? "")
  const [busy, setBusy] = useState(false)

  const holders = (index.activeByPosition.get(Number(positionId)) ?? []).map((item) => index.employeeById.get(item.employeeId)!).filter(Boolean)
  const effectiveSubstituted = substitutedId || (holders.length === 1 ? String(holders[0].id) : "")
  const candidates = employeeOptions(snapshot, new Set(effectiveSubstituted ? [Number(effectiveSubstituted)] : []))
  const datesInvalid = !startDate || !endDate || endDate < startDate

  const conflicts = useMemo(() => {
    if (!positionId || !effectiveSubstituted || !substituteId || datesInvalid) return []
    return findSubstitutionConflicts(
      snapshot.substitutions,
      { id: substitution?.id ?? 0, positionId: Number(positionId), substitutedEmployeeId: Number(effectiveSubstituted), substituteEmployeeId: Number(substituteId), startDate, endDate },
      snapshot.today,
    )
  }, [snapshot, substitution?.id, positionId, effectiveSubstituted, substituteId, startDate, endDate, datesInvalid])

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    const ok = await run(
      saveSubstitution({
        id: substitution?.id,
        positionId: Number(positionId),
        substitutedEmployeeId: Number(effectiveSubstituted),
        substituteEmployeeId: Number(substituteId),
        startDate,
        endDate,
        basis,
        comment,
      }),
      substitution ? "Замещение обновлено" : "Замещение оформлено",
    )
    setBusy(false)
    if (ok) onClose()
  }

  return (
    <Shell title={substitution ? "Изменение замещения" : "Новое замещение"} description={unit.name} onClose={onClose}>
      <form className="org-form" onSubmit={submit}>
        {positions.length === 0 ? <p className="org-note org-note-warn">В этом подразделении нет должностей с назначенными сотрудниками, замещать некого.</p> : null}
        <Field label="Замещаемая должность">
          <Select value={positionId} onValueChange={(value) => { setPositionId(value); setSubstitutedId("") }}>
            <SelectTrigger><SelectValue placeholder="Выберите должность" /></SelectTrigger>
            <SelectContent>{positions.map((position) => <SelectItem key={position.id} value={String(position.id)}>{position.name}</SelectItem>)}</SelectContent>
          </Select>
        </Field>
        <Field label="Замещаемый сотрудник">
          <Select value={effectiveSubstituted} onValueChange={setSubstitutedId} disabled={!positionId}>
            <SelectTrigger><SelectValue placeholder="Выберите сотрудника" /></SelectTrigger>
            <SelectContent>{holders.map((employee) => <SelectItem key={employee.id} value={String(employee.id)}>{employee.fullName}</SelectItem>)}</SelectContent>
          </Select>
        </Field>
        <Field label="Замещающий сотрудник">
          <Select value={substituteId} onValueChange={setSubstituteId}>
            <SelectTrigger><SelectValue placeholder="Выберите сотрудника" /></SelectTrigger>
            <SelectContent>{candidates.map((employee) => <SelectItem key={employee.id} value={String(employee.id)}>{employee.fullName}</SelectItem>)}</SelectContent>
          </Select>
        </Field>
        <div className="org-form-row">
          <Field label="Начало"><Input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} required /></Field>
          <Field label="Окончание"><Input type="date" value={endDate} min={startDate} onChange={(event) => setEndDate(event.target.value)} required /></Field>
        </div>
        {startDate && endDate && endDate < startDate ? <p className="org-note org-note-warn">Дата окончания не может быть раньше даты начала.</p> : null}
        <Field label="Основание"><Input value={basis} onChange={(event) => setBasis(event.target.value)} maxLength={500} placeholder="Например, приказ или отпуск" /></Field>
        <Field label="Комментарий"><Textarea value={comment} onChange={(event) => setComment(event.target.value)} rows={2} maxLength={1000} /></Field>
        {conflicts.length ? (
          <div className="org-note org-note-warn">
            <strong>Возможное пересечение</strong>
            <ul>{conflicts.map((reason) => <li key={reason}>{reason}</li>)}</ul>
            <span>Правила пересекающихся замещений не утверждены, поэтому сохранение не блокируется.</span>
          </div>
        ) : null}
        <p className="org-note">Замещение не меняет постоянное назначение, не освобождает должность и не передаёт права доступа.</p>
        <Footer busy={busy} onClose={onClose} submitLabel={substitution ? "Сохранить" : "Оформить"} disabled={!positionId || !effectiveSubstituted || !substituteId || datesInvalid} />
      </form>
    </Shell>
  )
}

export type ConfirmState = { title: string; text: string; confirmLabel: string; askComment?: boolean; destructive?: boolean; action: (comment: string) => Promise<boolean> }

export function ConfirmDialog({ state, onClose }: { state: ConfirmState; onClose: () => void }) {
  const [comment, setComment] = useState("")
  const [busy, setBusy] = useState(false)
  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    const ok = await state.action(comment)
    setBusy(false)
    if (ok) onClose()
  }
  return (
    <Shell title={state.title} description={state.text} onClose={onClose}>
      <form className="org-form" onSubmit={submit}>
        {state.askComment ? <Field label="Комментарий (необязательно)"><Input value={comment} onChange={(event) => setComment(event.target.value)} maxLength={500} /></Field> : null}
        <DialogFooter className="org-dialog-footer">
          <Button type="button" variant="ghost" onClick={onClose} disabled={busy}>Назад</Button>
          <Button type="submit" variant={state.destructive ? "destructive" : "default"} disabled={busy}>{busy ? "Выполнение..." : state.confirmLabel}</Button>
        </DialogFooter>
      </form>
    </Shell>
  )
}

export function EmployeeCardStub({ employeeId, snapshot, index, onClose }: Pick<BaseProps, "snapshot" | "index" | "onClose"> & { employeeId: number }) {
  const employee = index.employeeById.get(employeeId)
  if (!employee) return null
  const assignments = (index.activeByEmployee.get(employeeId) ?? []).map((assignment) => {
    const position = index.positionById.get(assignment.positionId)
    return { assignment, position, path: position ? unitPath(index, position.unitId).map((unit) => unit.name).join(" / ") : "" }
  })
  const related = snapshot.substitutions.filter((item) => item.substitutedEmployeeId === employeeId || item.substituteEmployeeId === employeeId)
  return (
    <Shell title={employee.fullName} description="Индивидуальная карточка сотрудника" onClose={onClose} wide>
      <div className="org-stub">
        <div className="org-stub-badges">
          <span className={`org-pill ${employee.isKey ? "is-key" : ""}`}>{employee.isKey ? "Ключевой сотрудник" : "Не ключевой сотрудник"}</span>
          <span className="org-pill">{employee.status === "active" ? "Активен" : "Неактивен"}</span>
        </div>
        <section>
          <h4>Назначения</h4>
          {assignments.length ? (
            <ul className="org-plain-list">
              {assignments.map(({ assignment, position, path }) => (
                <li key={assignment.id}><strong>{position?.name}</strong><span>{path}</span><span>с {formatDate(assignment.startedAt)}</span></li>
              ))}
            </ul>
          ) : <p className="org-muted">Действующих назначений нет</p>}
          <p className="org-muted org-small">Основное назначение не определено: правило выбора ещё не утверждено.</p>
        </section>
        <section>
          <h4>Замещения</h4>
          {related.length ? (
            <ul className="org-plain-list">
              {related.map((item) => {
                const status = substitutionStatus(item, snapshot.today)
                const position = snapshot.positions.find((p) => p.id === item.positionId)
                const nameOf = (id: number) => snapshot.employees.find((e) => e.id === id)?.fullName
                const role = item.substituteEmployeeId === employeeId ? `Замещает: ${nameOf(item.substitutedEmployeeId)}` : `Замещается: ${nameOf(item.substituteEmployeeId)}`
                return <li key={item.id}><strong>{role}</strong><span>{position?.name}</span><span>{formatDate(item.startDate)} — {formatDate(item.endDate)} · {substitutionStatusLabels[status]}</span></li>
              })}
            </ul>
          ) : <p className="org-muted">Замещений нет</p>}
        </section>
        <p className="org-note">Полная карточка сотрудника разрабатывается отдельно. Здесь будет переход к ней по идентификатору сотрудника (ID {employee.id}).</p>
      </div>
    </Shell>
  )
}

export function HistoryDialog({ unit, onClose }: { unit: OrgUnit | null; onClose: () => void }) {
  const { data, isLoading } = useSWR(["org-history", unit?.id ?? 0], () => getOrgHistory(unit?.id ?? null), { revalidateOnFocus: false })
  return (
    <Shell title="История изменений" description={unit ? `${unit.name} и вложенные подразделения` : "Вся организационная структура"} onClose={onClose} wide>
      <div className="org-history">
        {isLoading ? <p className="org-muted">Загрузка...</p> : null}
        {data && !data.ok ? <p className="org-note org-note-warn">{data.error}</p> : null}
        {data?.ok && data.events.length === 0 ? <p className="org-muted">Изменений пока нет</p> : null}
        {data?.ok ? (
          <ul>
            {data.events.map((event) => (
              <li key={event.id}>
                <div className="org-history-head">
                  <strong>{historyEventLabels[event.eventType] ?? event.eventType}</strong>
                  <time dateTime={event.createdAt}>{new Date(event.createdAt).toLocaleString("ru-RU", { dateStyle: "short", timeStyle: "short" })}</time>
                </div>
                {event.oldValue || event.newValue ? (
                  <p>{event.oldValue ? <span className="org-old">{event.oldValue}</span> : null}{event.oldValue && event.newValue ? " → " : ""}{event.newValue ? <span>{event.newValue}</span> : null}</p>
                ) : null}
                <p className="org-muted org-small">{event.actor}{event.comment ? ` · ${event.comment}` : ""}</p>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </Shell>
  )
}

export { buildIndex, unitTypeLabel }
