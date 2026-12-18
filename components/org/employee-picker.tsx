"use client"

import { useState } from "react"
import { Check, ChevronsUpDown, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { EmployeeAvatar } from "@/components/org/employee-avatar"
import { cn } from "@/lib/utils"
import type { OrgEmployee } from "@/lib/org/types"

type Props = {
  employees: OrgEmployee[]
  value: number | null
  onChange: (employeeId: number | null) => void
  photos?: Record<number, number | null>
  placeholder?: string
  clearable?: boolean
  disabled?: boolean
  ariaLabel?: string
}

export function EmployeePicker({ employees, value, onChange, photos = {}, placeholder = "Выберите сотрудника", clearable = false, disabled, ariaLabel }: Props) {
  const [open, setOpen] = useState(false)
  const selected = employees.find((employee) => employee.id === value)

  return (
    <div className="org-picker">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button type="button" variant="outline" role="combobox" aria-expanded={open} aria-label={ariaLabel ?? placeholder} disabled={disabled} className="org-picker-trigger">
            {selected ? (
              <span className="org-picker-value">
                <EmployeeAvatar employeeId={selected.id} fullName={selected.fullName} photoVersion={photos[selected.id]} size="xs" />
                <span>{selected.fullName}</span>
              </span>
            ) : (
              <span className="org-muted">{placeholder}</span>
            )}
            <ChevronsUpDown aria-hidden className="size-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="org-picker-popover" align="start">
          <Command>
            <CommandInput placeholder="Поиск по ФИО" />
            <CommandList>
              <CommandEmpty>Сотрудники не найдены</CommandEmpty>
              <CommandGroup>
                {employees.map((employee) => (
                  <CommandItem
                    key={employee.id}
                    value={`${employee.fullName} ${employee.id}`}
                    onSelect={() => {
                      onChange(employee.id)
                      setOpen(false)
                    }}
                  >
                    <EmployeeAvatar employeeId={employee.id} fullName={employee.fullName} photoVersion={photos[employee.id]} size="xs" />
                    <span className="flex-1">{employee.fullName}</span>
                    <Check aria-hidden className={cn("size-4", employee.id === value ? "opacity-100" : "opacity-0")} />
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      {clearable && selected && !disabled ? (
        <Button type="button" variant="ghost" size="icon" aria-label="Очистить" title="Очистить" onClick={() => onChange(null)}>
          <X />
        </Button>
      ) : null}
    </div>
  )
}
