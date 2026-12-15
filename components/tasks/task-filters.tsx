"use client"

import { useState, type ReactNode } from "react"
import { format } from "date-fns"
import { ChevronDown, Search } from "lucide-react"
import type { DateRange } from "react-day-picker"
import { ru } from "react-day-picker/locale"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { deadlinePresets, employeesBySurname, formatDay, parseDay, type DeadlineFilter, type DeadlinePreset } from "@/lib/task-list"
import { unitLabel, type UnitOption } from "@/lib/org/task-units"
import { cn } from "@/lib/utils"

const toggle = <T extends string>(list: T[], value: T) => (list.includes(value) ? list.filter((item) => item !== value) : [...list, value])
const isoDay = (date: Date) => format(date, "yyyy-MM-dd")

function FilterPopover({ label, summary, active, width, children }: { label: string; summary: string; active: boolean; width?: string; children: ReactNode }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" aria-label={label} className={cn("tasks-filter-trigger", active && "is-active")}>
          <span className="tasks-filter-trigger-text">{summary}</span>
          <ChevronDown aria-hidden="true" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className={cn("tasks-filter-popover", width)}>{children}</PopoverContent>
    </Popover>
  )
}

function CheckOption({ checked, label, onChange }: { checked: boolean; label: string; onChange: () => void }) {
  return (
    <label className="tasks-filter-option">
      <Checkbox checked={checked} onCheckedChange={onChange} />
      <span>{label}</span>
    </label>
  )
}

export function ExecutorFilter({ value, onChange }: { value: string[]; onChange: (value: string[]) => void }) {
  const [query, setQuery] = useState("")
  const options = employeesBySurname(query)
  const summary = value.length === 0 ? "Все исполнители" : value.length === 1 ? value[0] : `Исполнители: ${value.length}`
  return (
    <FilterPopover label="Исполнитель" summary={summary} active={value.length > 0}>
      <label className="tasks-filter-search">
        <Search aria-hidden="true" />
        <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Поиск по фамилии сотрудника" aria-label="Поиск по фамилии сотрудника" />
      </label>
      <div className="tasks-filter-list">
        {options.map((name) => <CheckOption key={name} checked={value.includes(name)} label={name} onChange={() => onChange(toggle(value, name))} />)}
        {options.length === 0 && <p className="tasks-filter-empty">Сотрудники не найдены</p>}
      </div>
    </FilterPopover>
  )
}

export function UnitFilter({ value, options, onChange }: { value: number | null; options: UnitOption[]; onChange: (value: number | null) => void }) {
  const [query, setQuery] = useState("")
  const needle = query.trim().toLocaleLowerCase("ru-RU")
  const visible = needle ? options.filter(({ unit }) => unitLabel(unit).toLocaleLowerCase("ru-RU").includes(needle)) : options
  const selected = options.find(({ unit }) => unit.id === value)
  const summary = selected ? unitLabel(selected.unit) : "Все подразделения"
  return (
    <FilterPopover label="Подразделение исполнителя" summary={summary} active={value !== null}>
      <label className="tasks-filter-search">
        <Search aria-hidden="true" />
        <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Поиск по названию" aria-label="Поиск подразделения" />
      </label>
      <div className="tasks-filter-list">
        <button type="button" className="tasks-unit-option" aria-pressed={value === null} onClick={() => onChange(null)}>Все подразделения</button>
        {visible.map(({ unit, depth }) => (
          <button
            key={unit.id}
            type="button"
            className="tasks-unit-option"
            aria-pressed={value === unit.id}
            style={{ paddingLeft: needle ? undefined : 8 + depth * 14 }}
            onClick={() => onChange(unit.id)}
          >
            {unitLabel(unit)}
          </button>
        ))}
        {visible.length === 0 && <p className="tasks-filter-empty">Подразделения не найдены</p>}
      </div>
    </FilterPopover>
  )
}

export function DeadlineFilter({ value, onChange }: { value: DeadlineFilter; onChange: (value: DeadlineFilter) => void }) {
  const [draft, setDraft] = useState<DateRange | undefined>(() => (value.range ? { from: parseDay(value.range.from) ?? undefined, to: parseDay(value.range.to) ?? undefined } : undefined))
  const count = value.presets.length + (value.range ? 1 : 0)
  const rangeLabel = value.range ? (value.range.from === value.range.to ? formatDay(value.range.from) : `${formatDay(value.range.from)} — ${formatDay(value.range.to)}`) : ""
  const summary = count === 0 ? "Сроки" : count === 1 ? `Сроки: ${value.range ? rangeLabel : deadlinePresets.find((preset) => preset.id === value.presets[0])?.label}` : `Сроки: ${count}`

  const applyRange = () => {
    if (!draft?.from) return
    onChange({ ...value, range: { from: isoDay(draft.from), to: isoDay(draft.to ?? draft.from) } })
  }
  const clear = () => {
    setDraft(undefined)
    onChange({ presets: [], range: null })
  }

  return (
    <FilterPopover label="Сроки" summary={summary} active={count > 0} width="tasks-filter-popover-wide">
      <div className="tasks-filter-list">
        {deadlinePresets.map((preset) => (
          <CheckOption key={preset.id} checked={value.presets.includes(preset.id as DeadlinePreset)} label={preset.label} onChange={() => onChange({ ...value, presets: toggle(value.presets, preset.id as DeadlinePreset) })} />
        ))}
      </div>
      <div className="tasks-filter-calendar">
        <p className="tasks-filter-heading">Дата или период</p>
        <Calendar mode="range" locale={ru} weekStartsOn={1} selected={draft} onSelect={setDraft} defaultMonth={draft?.from} />
      </div>
      <div className="tasks-filter-footer">
        <Button type="button" variant="ghost" size="sm" onClick={clear} disabled={count === 0 && !draft}>Очистить</Button>
        <Button type="button" size="sm" onClick={applyRange} disabled={!draft?.from}>Применить</Button>
      </div>
    </FilterPopover>
  )
}
