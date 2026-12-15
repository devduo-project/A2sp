"use client"

import { useId } from "react"
import { ChevronRight, UserPlus, UserRound } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import type { DirectoryEntry } from "@/lib/org/stats"

type Props = {
  entries: DirectoryEntry[]
  open: boolean
  selectedId: number | null
  canCreate: boolean
  onToggle: () => void
  onSelect: (employeeId: number) => void
  onCreate: () => void
}

export function EmployeeDirectory({ entries, open, selectedId, canCreate, onToggle, onSelect, onCreate }: Props) {
  const listId = useId()
  return (
    <section className="org-directory" data-open={open} aria-label="Справочник сотрудников">
      <div className="org-directory-head">
        <button type="button" className="org-directory-toggle" aria-expanded={open} aria-controls={listId} onClick={onToggle}>
          <ChevronRight className={cn("org-directory-chevron", open && "is-open")} aria-hidden />
          <h2>Сотрудники</h2>
          <span className="org-count">{entries.length}</span>
        </button>
        {canCreate ? (
          <Button variant="ghost" size="icon" aria-label="Новый сотрудник" title="Новый сотрудник" onClick={onCreate}><UserPlus /></Button>
        ) : null}
      </div>
      <div id={listId} className="org-directory-body" inert={!open}>
        <div className="org-directory-inner">
          {entries.length ? (
            <ul className="org-directory-list">
              {entries.map(({ employee, codes, positions }) => {
                const selected = selectedId === employee.id
                return (
                  <li key={employee.id}>
                    <button type="button" className={cn("org-employee-row", selected && "is-selected")} aria-current={selected ? "true" : undefined} onClick={() => onSelect(employee.id)}>
                      <span className="org-employee-line">
                        <span className="org-employee-name">{employee.fullName}</span>
                        {codes.length ? <span className="org-code">{codes.join(", ")}</span> : null}
                      </span>
                      <span className="org-employee-position">{positions.length ? positions.join(", ") : "Без назначения"}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="org-muted org-small org-directory-empty">Сотрудников пока нет</p>
          )}
        </div>
      </div>
    </section>
  )
}

export function EmployeePlaceholder() {
  return (
    <div className="org-employee-placeholder">
      <span className="org-placeholder-icon"><UserRound aria-hidden /></span>
      <h2>Раздел в разработке</h2>
      <p>Карточка сотрудника появится здесь позже. Выберите подразделение или должность в структуре, чтобы вернуться к их данным.</p>
    </div>
  )
}
