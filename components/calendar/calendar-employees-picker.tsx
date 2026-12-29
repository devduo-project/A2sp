"use client"

import { useMemo, useState } from "react"
import { ChevronsUpDown, Search, X } from "lucide-react"
import { Checkbox } from "@/components/ui/checkbox"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { EmployeeAvatar } from "@/components/org/employee-avatar"
import type { CalendarEmployee } from "@/lib/calendar-availability"
import { cn } from "@/lib/utils"

export type AvailabilityStatus = "idle" | "loading" | "error" | "empty" | "ready"

const STATUS_TEXT: Partial<Record<AvailabilityStatus, string>> = {
  loading: "Загружаем календари сотрудников…",
  error: "Календари сотрудников недоступны. Данные не загружены.",
  empty: "В выбранном периоде у сотрудников нет запланированных дел.",
}

export function CalendarEmployeesPicker({
  employees,
  employeesLoading,
  employeesError,
  selectedIds,
  status,
  onChange,
  onRetry,
}: {
  employees: CalendarEmployee[]
  employeesLoading: boolean
  employeesError: boolean
  selectedIds: number[]
  status: AvailabilityStatus
  onChange: (ids: number[]) => void
  onRetry: () => void
}) {
  const [query, setQuery] = useState("")
  const selected = useMemo(() => new Set(selectedIds), [selectedIds])
  const selectedEmployees = employees.filter((employee) => selected.has(employee.id))
  const needle = query.trim().toLowerCase()
  const filtered = needle ? employees.filter((employee) => employee.fullName.toLowerCase().split(/\s+/).some((part) => part.startsWith(needle)) || employee.fullName.toLowerCase().includes(needle)) : employees
  const toggle = (id: number) => onChange(selected.has(id) ? selectedIds.filter((value) => value !== id) : [...selectedIds, id])

  return (
    <section className="cal-people" aria-label="Календари сотрудников">
      <header className="cal-people-head">
        <h3>Календари сотрудников</h3>
        {selectedIds.length > 0 && <span className="cal-people-count" aria-label={`Выбрано календарей: ${selectedIds.length}`}>{selectedIds.length}</span>}
      </header>

      <Popover onOpenChange={(open) => { if (!open) setQuery("") }}>
        <PopoverTrigger asChild>
          <button type="button" className="cal-select-trigger cal-people-trigger">
            <span className={cn(selectedIds.length === 0 && "is-placeholder")}>{selectedIds.length === 0 ? "Выберите сотрудников" : "Изменить выбор"}</span>
            <ChevronsUpDown aria-hidden="true" />
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" className="cal-people-popover">
          <div className="cal-people-search">
            <Search aria-hidden="true" />
            <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Поиск по имени" aria-label="Поиск сотрудника" autoFocus />
          </div>
          <div className="cal-people-list" role="group" aria-label="Сотрудники">
            {employeesLoading && <p className="cal-people-note">Загружаем сотрудников…</p>}
            {employeesError && (
              <p className="cal-people-note">Не удалось загрузить сотрудников. <button type="button" onClick={onRetry}>Повторить</button></p>
            )}
            {!employeesLoading && !employeesError && filtered.length === 0 && <p className="cal-people-note">{needle ? "Сотрудники не найдены" : "Нет доступных сотрудников"}</p>}
            {filtered.map((employee) => (
              <label key={employee.id} className="cal-check-row cal-people-row">
                <Checkbox checked={selected.has(employee.id)} onCheckedChange={() => toggle(employee.id)} />
                <EmployeeAvatar employeeId={employee.id} fullName={employee.fullName} photoVersion={employee.photoVersion} size="xs" />
                <span className="cal-people-name">{employee.fullName}</span>
              </label>
            ))}
          </div>
          {selectedIds.length > 0 && (
            <button type="button" className="cal-people-clear" onClick={() => onChange([])}>Сбросить выбор ({selectedIds.length})</button>
          )}
        </PopoverContent>
      </Popover>

      {selectedEmployees.length > 0 ? (
        <ul className="cal-people-selected">
          {selectedEmployees.map((employee) => (
            <li key={employee.id}>
              <EmployeeAvatar employeeId={employee.id} fullName={employee.fullName} photoVersion={employee.photoVersion} size="xs" />
              <span>{employee.fullName}</span>
              <button type="button" aria-label={`Убрать календарь: ${employee.fullName}`} onClick={() => toggle(employee.id)}><X aria-hidden="true" /></button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="cal-people-note">Календари не выбраны. Вы видите только свои дела. Выберите сотрудника, чтобы увидеть только его занятость.</p>
      )}

      {selectedIds.length > 0 && STATUS_TEXT[status] && (
        <p className={cn("cal-people-note", status === "error" && "is-error")} role={status === "error" ? "alert" : "status"}>{STATUS_TEXT[status]}</p>
      )}
    </section>
  )
}
