"use client"

import { useId, useMemo, useState, type ReactNode } from "react"
import { Check, ChevronsUpDown, Plus, UserPlus, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { assignEmployee, createEmployeeWithAssignment, savePosition, setLeadershipEmployee } from "@/app/actions/org-structure"
import { Field, Footer, Shell, type RunAction } from "@/components/org/org-dialogs"
import { leadershipPosition, positionVacancies, unitCode, type OrgIndex } from "@/lib/org/stats"
import type { OrgPermission, OrgPosition, OrgSnapshot, OrgUnit } from "@/lib/org/types"

type Option = { value: string; label: string; hint?: string; search?: string }

function FieldBox({ label, hint, children, id }: { label: string; hint?: string; children: ReactNode; id: string }) {
  return (
    <div className="org-field" role="group" aria-labelledby={id}>
      <span id={id} className="org-field-label">{label}</span>
      {children}
      {hint ? <span className="org-field-hint">{hint}</span> : null}
    </div>
  )
}

function Combobox({ options, value, onChange, placeholder, searchPlaceholder, emptyText, disabled, labelledBy }: {
  options: Option[]
  value: string
  onChange: (value: string) => void
  placeholder: string
  searchPlaceholder: string
  emptyText: string
  disabled?: boolean
  labelledBy: string
}) {
  const [open, setOpen] = useState(false)
  const selected = options.find((option) => option.value === value)
  return (
    <Popover open={open} onOpenChange={setOpen} modal>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" role="combobox" aria-expanded={open} aria-labelledby={labelledBy} disabled={disabled} className="org-combo-trigger">
          <span className={selected ? "org-combo-value" : "org-combo-value org-muted"}>{selected?.label ?? placeholder}</span>
          <ChevronsUpDown aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="org-combo-pop" align="start">
        <Command>
          <CommandInput placeholder={searchPlaceholder} />
          <CommandList>
            <CommandEmpty>{emptyText}</CommandEmpty>
            <CommandGroup>
              {options.map((option) => (
                <CommandItem
                  key={option.value}
                  value={`${option.label} ${option.search ?? ""} ${option.value}`}
                  onSelect={() => {
                    onChange(option.value)
                    setOpen(false)
                  }}
                >
                  <Check className={option.value === value ? "org-combo-check is-on" : "org-combo-check"} aria-hidden />
                  <span className="org-combo-label">{option.label}</span>
                  {option.hint ? <span className="org-combo-hint">{option.hint}</span> : null}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}

const normalizeName = (value: string) => value.trim().replace(/\s+/g, " ")

function unitOptions(index: OrgIndex): Option[] {
  const list: Option[] = []
  const walk = (parent: number | null, depth: number) => {
    for (const unit of index.childrenByUnit.get(parent) ?? []) {
      list.push({ value: String(unit.id), label: `${"— ".repeat(depth)}${unit.number ? `${unit.number}. ` : ""}${unit.name}`, search: unit.name })
      walk(unit.id, depth + 1)
    }
  }
  walk(null, 0)
  return list
}

function positionOptions(index: OrgIndex, unitId: number | null): Option[] {
  if (unitId === null) return []
  return (index.positionsByUnit.get(unitId) ?? []).map((position) => {
    const holders = (index.activeByPosition.get(position.id) ?? []).length
    const hint = position.headcount !== null ? `${holders} из ${position.headcount}` : holders ? `назначено ${holders}` : "свободна"
    return { value: String(position.id), label: position.name, hint }
  })
}

function employeeChoiceOptions(snapshot: OrgSnapshot, index: OrgIndex, exclude: Set<number>): Option[] {
  return snapshot.employees
    .filter((employee) => employee.status === "active" && !exclude.has(employee.id))
    .sort((a, b) => a.fullName.localeCompare(b.fullName, "ru"))
    .map((employee) => {
      const placements = (index.activeByEmployee.get(employee.id) ?? [])
        .map((assignment) => index.positionById.get(assignment.positionId))
        .filter((position): position is OrgPosition => Boolean(position))
      const code = placements[0] ? unitCode(index, placements[0].unitId) : null
      return { value: String(employee.id), label: employee.fullName, hint: [code, placements[0]?.name].filter(Boolean).join(" · ") || "без назначения" }
    })
}

type AssignProps = {
  snapshot: OrgSnapshot
  index: OrgIndex
  permissions: OrgPermission[]
  run: RunAction
  onClose: () => void
  unitId?: number
  positionId?: number
  employeeId?: number
  newOnly?: boolean
}

// One dialog for both flows: assigning someone already in the directory and creating a new employee together with a position.
export function EmployeeAssignDialog({ snapshot, index, permissions, run, onClose, unitId: initialUnitId, positionId: initialPositionId, employeeId: initialEmployeeId, newOnly }: AssignProps) {
  const ids = useId()
  const [mode, setMode] = useState<"existing" | "new">(newOnly ? "new" : "existing")
  const [employeeId, setEmployeeId] = useState(initialEmployeeId ? String(initialEmployeeId) : "")
  const [fullName, setFullName] = useState("")
  const [isKey, setIsKey] = useState(false)
  const [unitValue, setUnitValue] = useState(initialUnitId ? String(initialUnitId) : initialPositionId ? String(index.positionById.get(initialPositionId)?.unitId ?? "") : "")
  const [positionValue, setPositionValue] = useState(initialPositionId ? String(initialPositionId) : "")
  const [startedAt, setStartedAt] = useState(snapshot.today)
  const [busy, setBusy] = useState(false)

  const unitId = unitValue ? Number(unitValue) : null
  const positions = useMemo(() => positionOptions(index, unitId), [index, unitId])
  // A unit with a single position preselects it; a position from another unit is never kept.
  const effectivePosition = positions.some((option) => option.value === positionValue) ? positionValue : positions.length === 1 ? positions[0].value : ""
  const position = effectivePosition ? index.positionById.get(Number(effectivePosition)) : undefined
  const holders = new Set((position ? index.activeByPosition.get(position.id) ?? [] : []).map((item) => item.employeeId))
  const employees = useMemo(() => employeeChoiceOptions(snapshot, index, holders), [snapshot, index, position?.id])
  const unit = unitId !== null ? index.unitById.get(unitId) : undefined

  const normalized = normalizeName(fullName)
  const duplicate = mode === "new" && normalized !== "" && snapshot.employees.some((employee) => employee.fullName.toLowerCase() === normalized.toLowerCase())
  const tooShort = mode === "new" && normalized !== "" && normalized.split(" ").length < 2
  const vacancies = position ? positionVacancies(position, (index.activeByPosition.get(position.id) ?? []).length) : 0
  const full = Boolean(position && position.headcount !== null && vacancies === 0)

  const ready = Boolean(position) && Boolean(startedAt) && (mode === "new" ? normalized !== "" && !duplicate && !tooShort : employeeId !== "")

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (!position) return
    setBusy(true)
    const ok =
      mode === "new"
        ? await run(createEmployeeWithAssignment({ fullName: normalized, isKey, positionId: position.id, startedAt }), "Сотрудник добавлен и назначен")
        : await run(assignEmployee({ employeeId: Number(employeeId), positionId: position.id, startedAt }), "Сотрудник назначен")
    setBusy(false)
    if (ok) onClose()
  }

  const title = newOnly ? "Новый сотрудник" : "Назначение сотрудника"
  const description = newOnly ? "Сотрудник сразу назначается на должность и появляется в справочнике." : position && unit ? `${position.name} — ${unit.name}` : unit?.name

  return (
    <Shell title={title} description={description} onClose={onClose}>
      <form className="org-form" onSubmit={submit}>
        {!newOnly ? (
          <div className="org-segmented" role="tablist" aria-label="Способ выбора сотрудника">
            <button type="button" role="tab" aria-selected={mode === "existing"} className={mode === "existing" ? "is-active" : ""} onClick={() => setMode("existing")}>Из справочника</button>
            <button type="button" role="tab" aria-selected={mode === "new"} className={mode === "new" ? "is-active" : ""} onClick={() => setMode("new")}>Новый сотрудник</button>
          </div>
        ) : null}

        {mode === "existing" ? (
          <FieldBox id={`${ids}-employee`} label="Сотрудник" hint={position ? "В списке нет тех, кто уже занимает выбранную должность" : undefined}>
            <Combobox labelledBy={`${ids}-employee`} options={employees} value={employeeId} onChange={setEmployeeId} placeholder="Выберите сотрудника" searchPlaceholder="Поиск по ФИО" emptyText="Сотрудники не найдены" />
          </FieldBox>
        ) : (
          <>
            <Field label="ФИО сотрудника" hint="Фамилия, имя и отчество через пробел">
              <Input value={fullName} onChange={(event) => setFullName(event.target.value)} maxLength={200} autoFocus />
            </Field>
            {duplicate ? <p className="org-note org-note-warn">Сотрудник с таким ФИО уже есть. Выберите его на вкладке «Из справочника», чтобы не создавать дубль.</p> : null}
            {tooShort ? <p className="org-note org-note-warn">Укажите как минимум фамилию и имя.</p> : null}
            {permissions.includes("key_employees") ? (
              <label className="org-check"><Checkbox checked={isKey} onCheckedChange={(value) => setIsKey(value === true)} /> Ключевой сотрудник</label>
            ) : null}
          </>
        )}

        <FieldBox id={`${ids}-unit`} label="Подразделение">
          <Combobox labelledBy={`${ids}-unit`} options={unitOptions(index)} value={unitValue} onChange={(value) => { setUnitValue(value); setPositionValue("") }} placeholder="Выберите подразделение" searchPlaceholder="Поиск подразделения" emptyText="Подразделения не найдены" />
        </FieldBox>
        <FieldBox id={`${ids}-position`} label="Должность" hint={unitId !== null && positions.length === 0 ? "В этом подразделении нет должностей. Сначала добавьте должность." : undefined}>
          <Combobox labelledBy={`${ids}-position`} options={positions} value={effectivePosition} onChange={setPositionValue} disabled={unitId === null || positions.length === 0} placeholder={unitId === null ? "Сначала выберите подразделение" : "Выберите должность"} searchPlaceholder="Поиск должности" emptyText="Должности не найдены" />
        </FieldBox>
        {full ? <p className="org-note org-note-warn">Все штатные позиции этой должности заняты. Назначение всё равно можно оформить.</p> : null}
        <Field label="Дата назначения">
          <Input type="date" value={startedAt} max={snapshot.today} onChange={(event) => setStartedAt(event.target.value)} required />
        </Field>
        <Footer busy={busy} onClose={onClose} submitLabel={mode === "new" ? "Добавить" : "Назначить"} disabled={!ready} />
      </form>
    </Shell>
  )
}

type KeyEmployeeProps = {
  unit: OrgUnit
  snapshot: OrgSnapshot
  index: OrgIndex
  run: RunAction
  onClose: () => void
}

// Leadership nodes hold exactly one key employee: picking someone replaces the current holder.
export function KeyEmployeeDialog({ unit, snapshot, index, run, onClose }: KeyEmployeeProps) {
  const ids = useId()
  const [mode, setMode] = useState<"existing" | "new">("existing")
  const [employeeId, setEmployeeId] = useState("")
  const [fullName, setFullName] = useState("")
  const [startedAt, setStartedAt] = useState(snapshot.today)
  const [busy, setBusy] = useState(false)

  const position = leadershipPosition(index, unit)
  const current = position ? (index.activeByPosition.get(position.id) ?? [])[0] : undefined
  const currentEmployee = current ? index.employeeById.get(current.employeeId) : undefined
  const options = useMemo(() => employeeChoiceOptions(snapshot, index, new Set(current ? [current.employeeId] : [])), [snapshot, index, current?.employeeId])

  const normalized = normalizeName(fullName)
  const duplicate = mode === "new" && normalized !== "" && snapshot.employees.some((employee) => employee.fullName.toLowerCase() === normalized.toLowerCase())
  const tooShort = mode === "new" && normalized !== "" && normalized.split(" ").length < 2
  const ready = Boolean(startedAt) && (mode === "new" ? normalized !== "" && !duplicate && !tooShort : employeeId !== "")

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    const ok = await run(
      setLeadershipEmployee(mode === "new" ? { unitId: unit.id, newEmployeeName: normalized, startedAt } : { unitId: unit.id, employeeId: Number(employeeId), startedAt }),
      current ? "Ключевой сотрудник заменён" : "Ключевой сотрудник назначен",
    )
    setBusy(false)
    if (ok) onClose()
  }

  return (
    <Shell title={current ? "Замена ключевого сотрудника" : "Назначение ключевого сотрудника"} description={unit.name} onClose={onClose}>
      <form className="org-form" onSubmit={submit}>
        {currentEmployee ? <p className="org-note">Сейчас: {currentEmployee.fullName}. Предыдущее назначение будет закрыто и сохранится в истории.</p> : null}
        <div className="org-segmented" role="tablist" aria-label="Способ выбора сотрудника">
          <button type="button" role="tab" aria-selected={mode === "existing"} className={mode === "existing" ? "is-active" : ""} onClick={() => setMode("existing")}>Из справочника</button>
          <button type="button" role="tab" aria-selected={mode === "new"} className={mode === "new" ? "is-active" : ""} onClick={() => setMode("new")}>Новый сотрудник</button>
        </div>
        {mode === "existing" ? (
          <FieldBox id={`${ids}-employee`} label="Сотрудник">
            <Combobox labelledBy={`${ids}-employee`} options={options} value={employeeId} onChange={setEmployeeId} placeholder="Выберите сотрудника" searchPlaceholder="Поиск по ФИО" emptyText="Сотрудники не найдены" />
          </FieldBox>
        ) : (
          <Field label="ФИО сотрудника" hint="Фамилия, имя и отчество через пробел">
            <Input value={fullName} onChange={(event) => setFullName(event.target.value)} maxLength={200} autoFocus />
          </Field>
        )}
        {duplicate ? <p className="org-note org-note-warn">Сотрудник с таким ФИО уже есть. Выберите его из справочника.</p> : null}
        {tooShort ? <p className="org-note org-note-warn">Укажите как минимум фамилию и имя.</p> : null}
        <Field label="Дата назначения">
          <Input type="date" value={startedAt} max={snapshot.today} onChange={(event) => setStartedAt(event.target.value)} required />
        </Field>
        <Footer busy={busy} onClose={onClose} submitLabel={current ? "Заменить" : "Назначить"} disabled={!ready} />
      </form>
    </Shell>
  )
}

export type PendingEmployee = { key: string; employeeId?: number; newName?: string; label: string }

function EmployeePicker({ snapshot, index, taken, onPick, onClose }: { snapshot: OrgSnapshot; index: OrgIndex; taken: PendingEmployee[]; onPick: (item: PendingEmployee) => void; onClose: () => void }) {
  const ids = useId()
  const [mode, setMode] = useState<"existing" | "new">("existing")
  const [employeeId, setEmployeeId] = useState("")
  const [fullName, setFullName] = useState("")
  const takenIds = new Set(taken.flatMap((item) => (item.employeeId ? [item.employeeId] : [])))
  const options = employeeChoiceOptions(snapshot, index, takenIds)
  const normalized = normalizeName(fullName)
  const lower = normalized.toLowerCase()
  const duplicate = mode === "new" && normalized !== "" && (snapshot.employees.some((employee) => employee.fullName.toLowerCase() === lower) || taken.some((item) => item.label.toLowerCase() === lower))
  const tooShort = mode === "new" && normalized !== "" && normalized.split(" ").length < 2
  const ready = mode === "new" ? normalized !== "" && !duplicate && !tooShort : employeeId !== ""

  function submit(event: React.FormEvent) {
    event.preventDefault()
    event.stopPropagation()
    if (mode === "new") onPick({ key: `new-${lower}`, newName: normalized, label: normalized })
    else {
      const employee = snapshot.employees.find((item) => item.id === Number(employeeId))
      if (employee) onPick({ key: `id-${employee.id}`, employeeId: employee.id, label: employee.fullName })
    }
    onClose()
  }

  return (
    <Shell title="Назначить сотрудника" description="Сотрудник будет назначен на должность после её создания." onClose={onClose}>
      <form className="org-form" onSubmit={submit}>
        <div className="org-segmented" role="tablist" aria-label="Способ выбора сотрудника">
          <button type="button" role="tab" aria-selected={mode === "existing"} className={mode === "existing" ? "is-active" : ""} onClick={() => setMode("existing")}>Из справочника</button>
          <button type="button" role="tab" aria-selected={mode === "new"} className={mode === "new" ? "is-active" : ""} onClick={() => setMode("new")}>Новый сотрудник</button>
        </div>
        {mode === "existing" ? (
          <FieldBox id={`${ids}-employee`} label="Сотрудник">
            <Combobox labelledBy={`${ids}-employee`} options={options} value={employeeId} onChange={setEmployeeId} placeholder="Выберите сотрудника" searchPlaceholder="Поиск по ФИО" emptyText="Сотрудники не найдены" />
          </FieldBox>
        ) : (
          <Field label="ФИО нового сотрудника" hint="Фамилия, имя и отчество через пробел">
            <Input value={fullName} onChange={(event) => setFullName(event.target.value)} maxLength={200} autoFocus />
          </Field>
        )}
        {duplicate ? <p className="org-note org-note-warn">Сотрудник с таким ФИО уже есть. Выберите его из справочника.</p> : null}
        {tooShort ? <p className="org-note org-note-warn">Укажите как минимум фамилию и имя.</p> : null}
        <Footer busy={false} onClose={onClose} submitLabel="Добавить к должности" disabled={!ready} />
      </form>
    </Shell>
  )
}

type PositionProps = {
  unit: OrgUnit
  position?: OrgPosition
  snapshot: OrgSnapshot
  index: OrgIndex
  run: RunAction
  onClose: () => void
}

export function PositionDialog({ unit, position, snapshot, index, run, onClose }: PositionProps) {
  const [name, setName] = useState(position?.name ?? "")
  const [headcount, setHeadcount] = useState(position?.headcount?.toString() ?? "")
  const [pending, setPending] = useState<PendingEmployee[]>([])
  const [picking, setPicking] = useState(false)
  const [busy, setBusy] = useState(false)

  const trimmedCount = headcount.trim()
  const countValid = trimmedCount === "" || (/^\d+$/.test(trimmedCount) && Number(trimmedCount) <= 1000)
  const count = trimmedCount === "" || !countValid ? null : Number(trimmedCount)
  const overCapacity = count !== null && pending.length > count
  const nameTaken = (index.positionsByUnit.get(unit.id) ?? []).some((item) => item.id !== position?.id && item.name.trim().toLowerCase() === name.trim().toLowerCase())
  const activeHolders = position ? (index.activeByPosition.get(position.id) ?? []).length : 0
  const belowHolders = Boolean(position) && count !== null && count < activeHolders
  const ready = name.trim() !== "" && countValid && !overCapacity && !nameTaken && !belowHolders

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    const ok = await run(
      savePosition({
        id: position?.id,
        unitId: unit.id,
        name,
        headcount: count,
        assignments: position ? undefined : pending.map((item) => ({ employeeId: item.employeeId, newEmployeeName: item.newName })),
        startedAt: snapshot.today,
      }),
      position ? "Должность обновлена" : pending.length ? "Должность создана, сотрудники назначены" : "Должность создана",
    )
    setBusy(false)
    if (ok) onClose()
  }

  return (
    <>
      <Shell title={position ? "Редактирование должности" : "Новая должность"} description={unit.name} onClose={onClose}>
        <form className="org-form" onSubmit={submit}>
          <Field label="Название должности">
            <Input value={name} onChange={(event) => setName(event.target.value)} maxLength={200} required autoFocus />
          </Field>
          {nameTaken ? <p className="org-note org-note-warn">В этом подразделении уже есть должность с таким названием.</p> : null}
          <Field label="Количество штатных позиций" hint="Целое число от 0. Оставьте пустым, если нормативная численность не задана.">
            <Input type="number" inputMode="numeric" min={0} max={1000} step={1} value={headcount} onChange={(event) => setHeadcount(event.target.value)} aria-invalid={!countValid} />
          </Field>
          {!countValid ? <p className="org-note org-note-warn">Укажите целое неотрицательное число не больше 1000.</p> : null}
          {belowHolders ? <p className="org-note org-note-warn">На должности уже {activeHolders} назначенных сотрудников, штат не может быть меньше.</p> : null}

          {!position ? (
            <div className="org-pending">
              <div className="org-pending-head">
                <span className="org-field-label">Назначенные сотрудники{pending.length ? ` (${pending.length}${count !== null ? ` из ${count}` : ""})` : ""}</span>
                <Button type="button" size="sm" variant="outline" onClick={() => setPicking(true)}><UserPlus data-icon="inline-start" /> Назначить сотрудника</Button>
              </div>
              {pending.length ? (
                <ul className="org-chips">
                  {pending.map((item) => (
                    <li key={item.key}>
                      <span>{item.label}</span>
                      {item.newName ? <em>новый</em> : null}
                      <button type="button" aria-label={`Убрать: ${item.label}`} onClick={() => setPending((list) => list.filter((entry) => entry.key !== item.key))}><X aria-hidden /></button>
                    </li>
                  ))}
                </ul>
              ) : <p className="org-muted org-small">Необязательно. Должность можно создать и без сотрудника.</p>}
              {overCapacity ? <p className="org-note org-note-warn">Сотрудников больше, чем штатных позиций. Увеличьте штат или уберите лишних.</p> : null}
            </div>
          ) : null}

          <Footer busy={busy} onClose={onClose} submitLabel={position ? "Сохранить" : "Создать"} disabled={!ready} />
        </form>
      </Shell>
      {picking ? (
        <EmployeePicker
          snapshot={snapshot}
          index={index}
          taken={pending}
          onPick={(item) => setPending((list) => (list.some((entry) => entry.key === item.key) ? list : [...list, item]))}
          onClose={() => setPicking(false)}
        />
      ) : null}
    </>
  )
}

export { Plus }
