"use client"

import { useId, useState, type ReactNode } from "react"
import { ExternalLink, Pencil, Plus, UserPlus, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { saveEmployee } from "@/app/actions/org-structure"
import { saveEmployeeContacts, saveEmployeeMessengers, saveEmployeeRegistration } from "@/app/actions/org-profiles"
import type { OrgDialog } from "@/components/org/org-unit-details"
import type { RunAction } from "@/components/org/org-dialogs"
import { formatDate, unitPath, type OrgIndex } from "@/lib/org/stats"
import { isLeadershipType, type OrgEmployee, type OrgSnapshot } from "@/lib/org/types"
import { unitLabel } from "@/lib/org/task-units"
import {
  MAX_MESSENGERS,
  isValidEmail,
  isValidPhone,
  joinFullName,
  managersOf,
  messengerPresets,
  normalizeMessengerUrl,
  registrationFields,
  splitFullName,
  type EmployeeMessenger,
  type EmployeeProfile,
  type ProfileResult,
} from "@/lib/org/profile"

export type SaveProfile = (result: Promise<ProfileResult>, success: string) => Promise<boolean>

type Props = {
  employee: OrgEmployee
  profile: EmployeeProfile
  snapshot: OrgSnapshot
  index: OrgIndex
  canEdit: boolean
  run: RunAction
  save: SaveProfile
  onOpenEmployee: (id: number) => void
  onOpenUnit: (id: number) => void
  onOpenDialog: (dialog: OrgDialog) => void
}

function Block({ title, canEdit, editing, onEdit, extra, children }: { title: string; canEdit: boolean; editing: boolean; onEdit?: () => void; extra?: ReactNode; children: ReactNode }) {
  return (
    <section className="emp-block" aria-label={title}>
      <header className="emp-block-head">
        <h3>{title}</h3>
        <div className="emp-block-actions">
          {extra}
          {canEdit && onEdit && !editing ? <Button size="sm" variant="outline" onClick={onEdit}><Pencil data-icon="inline-start" /> Изменить</Button> : null}
        </div>
      </header>
      {children}
    </section>
  )
}

function EditFooter({ busy, onCancel, disabled }: { busy: boolean; onCancel: () => void; disabled?: boolean }) {
  return (
    <div className="emp-edit-footer">
      <Button type="button" variant="ghost" size="sm" onClick={onCancel} disabled={busy}>Отмена</Button>
      <Button type="submit" size="sm" disabled={busy || disabled}>{busy ? "Сохранение…" : "Сохранить"}</Button>
    </div>
  )
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="emp-row">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  )
}

const empty = <span className="org-muted">Не указано</span>

function PersonalBlock({ employee, profile, canEdit, run, save }: Pick<Props, "employee" | "profile" | "canEdit" | "run" | "save">) {
  const ids = useId()
  const parts = splitFullName(employee.fullName)
  const [editing, setEditing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [draft, setDraft] = useState({ ...parts, email: profile.email, phone: profile.phone })
  const set = (patch: Partial<typeof draft>) => setDraft((current) => ({ ...current, ...patch }))

  const fullName = joinFullName(draft)
  const nameInvalid = draft.lastName.trim() === "" || draft.firstName.trim() === ""
  const emailInvalid = !isValidEmail(draft.email.trim())
  const phoneInvalid = !isValidPhone(draft.phone.trim())

  function start() {
    setDraft({ ...splitFullName(employee.fullName), email: profile.email, phone: profile.phone })
    setEditing(true)
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    let ok = true
    if (fullName !== employee.fullName) ok = await run(saveEmployee({ id: employee.id, fullName, isKey: employee.isKey }), "Данные сотрудника сохранены")
    if (ok && (draft.email.trim() !== profile.email || draft.phone.trim() !== profile.phone)) {
      ok = await save(saveEmployeeContacts({ employeeId: employee.id, email: draft.email, phone: draft.phone }), "Данные сотрудника сохранены")
    }
    setBusy(false)
    if (ok) setEditing(false)
  }

  return (
    <Block title="Личные данные" canEdit={canEdit} editing={editing} onEdit={start}>
      {editing ? (
        <form className="emp-form" onSubmit={submit}>
          <label className="emp-field" htmlFor={`${ids}-last`}><span>Фамилия</span><Input id={`${ids}-last`} value={draft.lastName} onChange={(event) => set({ lastName: event.target.value })} maxLength={80} required autoFocus /></label>
          <label className="emp-field" htmlFor={`${ids}-first`}><span>Имя</span><Input id={`${ids}-first`} value={draft.firstName} onChange={(event) => set({ firstName: event.target.value })} maxLength={80} required /></label>
          <label className="emp-field" htmlFor={`${ids}-patr`}><span>Отчество</span><Input id={`${ids}-patr`} value={draft.patronymic} onChange={(event) => set({ patronymic: event.target.value })} maxLength={80} /></label>
          <label className="emp-field" htmlFor={`${ids}-email`}>
            <span>Электронная почта</span>
            <Input id={`${ids}-email`} type="email" value={draft.email} onChange={(event) => set({ email: event.target.value })} maxLength={200} aria-invalid={emailInvalid} />
            {emailInvalid ? <small className="emp-error">Введите адрес в формате name@company.ru</small> : null}
          </label>
          <label className="emp-field" htmlFor={`${ids}-phone`}>
            <span>Телефон</span>
            <Input id={`${ids}-phone`} type="tel" value={draft.phone} onChange={(event) => set({ phone: event.target.value })} maxLength={40} placeholder="+7 900 000-00-00" aria-invalid={phoneInvalid} />
            {phoneInvalid ? <small className="emp-error">Допустимы цифры, пробелы, скобки, дефис и знак +</small> : null}
          </label>
          <EditFooter busy={busy} onCancel={() => setEditing(false)} disabled={nameInvalid || emailInvalid || phoneInvalid} />
        </form>
      ) : (
        <dl className="emp-rows">
          <Row label="Фамилия">{parts.lastName || empty}</Row>
          <Row label="Имя">{parts.firstName || empty}</Row>
          <Row label="Отчество">{parts.patronymic || empty}</Row>
          <Row label="Электронная почта">{profile.email ? <a className="org-link" href={`mailto:${profile.email}`}>{profile.email}</a> : empty}</Row>
          <Row label="Телефон">{profile.phone ? <a className="org-link" href={`tel:${profile.phone.replace(/[^\d+]/g, "")}`}>{profile.phone}</a> : empty}</Row>
        </dl>
      )}
    </Block>
  )
}

function MessengersBlock({ employee, profile, canEdit, save }: Pick<Props, "employee" | "profile" | "canEdit" | "save">) {
  const presetsId = useId()
  const [editing, setEditing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [draft, setDraft] = useState<EmployeeMessenger[]>(profile.messengers)

  const rowError = (item: EmployeeMessenger) => {
    if (!item.name.trim() && !item.url.trim()) return null
    if (!item.name.trim()) return "Укажите название мессенджера"
    if (!normalizeMessengerUrl(item.url)) return "Введите корректную ссылку, например t.me/username"
    return null
  }
  const hasError = draft.some((item) => rowError(item) !== null)
  const update = (id: string, patch: Partial<EmployeeMessenger>) => setDraft((current) => current.map((item) => (item.id === id ? { ...item, ...patch } : item)))

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    const ok = await save(saveEmployeeMessengers({ employeeId: employee.id, messengers: draft.map((item) => ({ ...item, url: normalizeMessengerUrl(item.url) ?? item.url })) }), "Мессенджеры сохранены")
    setBusy(false)
    if (ok) setEditing(false)
  }

  return (
    <Block
      title="Мессенджеры"
      canEdit={canEdit}
      editing={editing}
      onEdit={() => {
        setDraft(profile.messengers.length ? profile.messengers : [{ id: crypto.randomUUID(), name: "", url: "" }])
        setEditing(true)
      }}
    >
      {editing ? (
        <form className="emp-form" onSubmit={submit}>
          <datalist id={presetsId}>{messengerPresets.map((name) => <option key={name} value={name} />)}</datalist>
          <ul className="emp-messenger-edit">
            {draft.map((item, position) => {
              const error = rowError(item)
              return (
                <li key={item.id}>
                  <div className="emp-messenger-inputs">
                    <Input aria-label={`Название мессенджера ${position + 1}`} list={presetsId} value={item.name} onChange={(event) => update(item.id, { name: event.target.value })} placeholder="Telegram" maxLength={60} />
                    <Input aria-label={`Ссылка на мессенджер ${position + 1}`} value={item.url} onChange={(event) => update(item.id, { url: event.target.value })} placeholder="t.me/username" maxLength={300} aria-invalid={error !== null} />
                    <Button type="button" variant="ghost" size="icon" aria-label="Удалить мессенджер" title="Удалить" onClick={() => setDraft((current) => current.filter((entry) => entry.id !== item.id))}><X /></Button>
                  </div>
                  {error ? <small className="emp-error">{error}</small> : null}
                </li>
              )
            })}
          </ul>
          {draft.length < MAX_MESSENGERS ? (
            <Button type="button" variant="ghost" size="sm" className="emp-add" onClick={() => setDraft((current) => [...current, { id: crypto.randomUUID(), name: "", url: "" }])}><Plus data-icon="inline-start" /> Добавить мессенджер</Button>
          ) : null}
          <EditFooter busy={busy} onCancel={() => setEditing(false)} disabled={hasError} />
        </form>
      ) : profile.messengers.length ? (
        <ul className="emp-messengers">
          {profile.messengers.map((item) => (
            <li key={item.id}>
              <a className="emp-messenger-link" href={item.url} target="_blank" rel="noopener noreferrer">
                <span>{item.name}</span>
                <ExternalLink aria-hidden />
                <span className="sr-only"> (откроется в новой вкладке)</span>
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p className="org-muted org-small">Мессенджеры не добавлены</p>
      )}
    </Block>
  )
}

function OrganizationBlock({ employee, snapshot, index, canEdit, onOpenEmployee, onOpenUnit, onOpenDialog }: Pick<Props, "employee" | "snapshot" | "index" | "canEdit" | "onOpenEmployee" | "onOpenUnit" | "onOpenDialog">) {
  const active = index.activeByEmployee.get(employee.id) ?? []
  const past = snapshot.assignments.filter((item) => item.employeeId === employee.id && item.endedAt)
  const managers = managersOf(index, employee.id)

  return (
    <Block
      title="Организационные данные"
      canEdit={false}
      editing={false}
      extra={canEdit ? <Button size="sm" variant="outline" onClick={() => onOpenDialog({ kind: "assign", employeeId: employee.id })}><UserPlus data-icon="inline-start" /> Назначить</Button> : null}
    >
      <h4 className="emp-subtitle">Должности и подразделения</h4>
      {active.length ? (
        <ul className="emp-assignments">
          {active.map((assignment) => {
            const position = index.positionById.get(assignment.positionId)
            const unit = position ? index.unitById.get(position.unitId) : undefined
            if (!position || !unit) return null
            const leadership = isLeadershipType(unit.type)
            const parents = unitPath(index, unit.id).slice(0, -1)
            return (
              <li key={assignment.id}>
                <div className="emp-assignment-main">
                  <div className="emp-assignment-title">
                    <strong>{position.name}</strong>
                    {assignment.isPrimary ? <span className="emp-pill">Основное</span> : null}
                    {leadership ? <span className="emp-pill">Руководящая</span> : null}
                  </div>
                  <button type="button" className="org-link emp-unit-link" onClick={() => onOpenUnit(unit.id)}>{unitLabel(unit)}</button>
                  {parents.length ? <span className="org-muted org-small">{parents.map((item) => item.name).join(" / ")}</span> : null}
                  <span className="org-muted org-small">С {formatDate(assignment.startedAt)}</span>
                </div>
                {canEdit && !leadership ? (
                  <Button size="sm" variant="ghost" onClick={() => onOpenDialog({ kind: "unassign", assignmentId: assignment.id, label: `${employee.fullName} — ${position.name}, ${unit.name}` })}>Снять</Button>
                ) : null}
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="org-muted org-small">Сотрудник не назначен ни на одну должность</p>
      )}

      <h4 className="emp-subtitle">Руководители</h4>
      {managers.length ? (
        <ul className="emp-managers">
          {managers.map(({ unit, manager }) => (
            <li key={unit.id}>
              <span className="org-muted org-small">{unit.name}</span>
              {manager ? <button type="button" className="org-link" onClick={() => onOpenEmployee(manager.id)}>{manager.fullName}</button> : <span className="org-muted">Руководитель не назначен</span>}
            </li>
          ))}
        </ul>
      ) : (
        <p className="org-muted org-small">Нет данных о руководителях</p>
      )}

      {past.length ? (
        <details className="emp-past">
          <summary>Прошлые назначения ({past.length})</summary>
          <ul>
            {past.map((assignment) => {
              const position = snapshot.positions.find((item) => item.id === assignment.positionId)
              const unit = position ? snapshot.units.find((item) => item.id === position.unitId) : undefined
              return (
                <li key={assignment.id} className="org-small">
                  {position?.name ?? "Должность"} · {unit?.name ?? "Подразделение"}
                  <span className="org-muted"> · {formatDate(assignment.startedAt)} — {assignment.endedAt ? formatDate(assignment.endedAt) : ""}</span>
                </li>
              )
            })}
          </ul>
        </details>
      ) : null}
    </Block>
  )
}

function RegistrationBlock({ employee, profile, canEdit, save }: Pick<Props, "employee" | "profile" | "canEdit" | "save">) {
  const ids = useId()
  const [editing, setEditing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [draft, setDraft] = useState<Record<string, string>>(profile.registration)

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    const ok = await save(saveEmployeeRegistration({ employeeId: employee.id, values: draft }), "Регистрационные данные сохранены")
    setBusy(false)
    if (ok) setEditing(false)
  }

  return (
    <Block title="Регистрационные данные" canEdit={canEdit} editing={editing} onEdit={() => { setDraft(profile.registration); setEditing(true) }}>
      {editing ? (
        <form className="emp-form" onSubmit={submit}>
          {registrationFields.map((field) => (
            <label key={field.key} className="emp-field" htmlFor={`${ids}-${field.key}`}>
              <span>{field.label}</span>
              <Input id={`${ids}-${field.key}`} type={field.type} value={draft[field.key] ?? ""} onChange={(event) => setDraft((current) => ({ ...current, [field.key]: event.target.value }))} maxLength={300} />
            </label>
          ))}
          <EditFooter busy={busy} onCancel={() => setEditing(false)} />
        </form>
      ) : (
        <dl className="emp-rows">
          {registrationFields.map((field) => {
            const value = profile.registration[field.key]
            return <Row key={field.key} label={field.label}>{value ? (field.type === "date" ? formatDate(value) : value) : empty}</Row>
          })}
        </dl>
      )}
    </Block>
  )
}

export function EmployeeProfileMain(props: Props) {
  const { employee, profile } = props
  return (
    <div className="emp-grid">
      <PersonalBlock key={`personal-${employee.fullName}-${profile.email}-${profile.phone}`} {...props} />
      <MessengersBlock key={`messengers-${profile.messengers.length}`} {...props} />
      <OrganizationBlock {...props} />
      <RegistrationBlock key={`registration-${Object.keys(profile.registration).length}`} {...props} />
    </div>
  )
}
