"use client"

import { useMemo } from "react"
import { Search, UserPlus, Users } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { EmployeeAvatar } from "@/components/org/employee-avatar"
import type { DirectoryEntry, OrgIndex } from "@/lib/org/stats"

type Props = {
  entries: DirectoryEntry[]
  index: OrgIndex
  query: string
  selectedId: number | null
  canCreate: boolean
  photos: Record<number, number | null>
  onQuery: (query: string) => void
  onSelect: (employeeId: number) => void
  onCreate: () => void
}

type Row = { entry: DirectoryEntry; units: string; positions: string; haystack: string }

export function EmployeeList({ entries, index, query, selectedId, canCreate, photos, onQuery, onSelect, onCreate }: Props) {
  const rows = useMemo<Row[]>(
    () =>
      entries.map((entry) => {
        const names = [...new Set(entry.unitIds.map((id) => index.unitById.get(id)?.name).filter((name): name is string => Boolean(name)))]
        const units = names.join(", ")
        const positions = entry.positions.join(", ")
        return { entry, units, positions, haystack: `${entry.employee.fullName} ${units} ${positions}`.toLowerCase() }
      }),
    [entries, index],
  )

  const needle = query.trim().toLowerCase()
  const visible = needle ? rows.filter((row) => row.haystack.includes(needle)) : rows

  return (
    <aside className="org-tree-pane org-employee-pane" aria-label="Список сотрудников">
      <div className="org-pane-head">
        <div className="org-pane-title">
          <h2>Сотрудники</h2>
          <span className="org-count" aria-label={`Всего сотрудников: ${rows.length}`}>{rows.length}</span>
        </div>
        {canCreate ? (
          <Button variant="ghost" size="icon" aria-label="Новый сотрудник" title="Новый сотрудник" onClick={onCreate}><UserPlus /></Button>
        ) : null}
      </div>
      <div className="org-employee-search">
        <Search aria-hidden />
        <Input
          type="search"
          value={query}
          onChange={(event) => onQuery(event.target.value)}
          placeholder="Поиск по ФИО, должности или подразделению"
          aria-label="Поиск сотрудников"
        />
      </div>
      <div className="org-tree-scroll">
        {visible.length ? (
          <ul className="org-directory-list">
            {visible.map(({ entry, units, positions }) => {
              const { employee } = entry
              const selected = selectedId === employee.id
              return (
                <li key={employee.id}>
                  <button type="button" className={cn("org-employee-row has-avatar", selected && "is-selected")} aria-current={selected ? "true" : undefined} onClick={() => onSelect(employee.id)}>
                    <EmployeeAvatar employeeId={employee.id} fullName={employee.fullName} photoVersion={photos[employee.id]} size="sm" />
                    <span className="emp-row-text">
                      <span className="org-employee-name">{employee.fullName}</span>
                      <span className="org-employee-unit">{units || "Без подразделения"}</span>
                      <span className="org-employee-position">{positions || "Без назначения"}</span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="org-muted org-small org-directory-empty">{needle ? "Никого не найдено. Измените запрос." : "Сотрудников пока нет"}</p>
        )}
      </div>
    </aside>
  )
}

export function EmployeeEmptyState() {
  return (
    <div className="org-employee-placeholder">
      <span className="org-placeholder-icon"><Users aria-hidden /></span>
      <h2>Выберите сотрудника</h2>
      <p>Выберите сотрудника из списка слева, чтобы открыть его профиль</p>
    </div>
  )
}
