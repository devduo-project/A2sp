"use client"

import { Filter, RotateCcw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { cn } from "@/lib/utils"
import { CATEGORY_META, STATUS_LABEL } from "@/lib/planning/model"
import { DAY_FULL } from "@/lib/planning/week"
import { emptyPlanFilters, type PlanCategory, type PlanFilters } from "@/lib/planning/types"

function FilterSelect({ label, value, active, onChange, children }: { label: string; value: string; active: boolean; onChange: (value: string) => void; children: React.ReactNode }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger size="sm" aria-label={label} className={cn("pl-filter", active && "is-active")}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>{children}</SelectContent>
    </Select>
  )
}

export function PlanFilterBar({ filters, onChange }: { filters: PlanFilters; onChange: (filters: PlanFilters) => void }) {
  const active = JSON.stringify(filters) !== JSON.stringify(emptyPlanFilters)
  return (
    <section className="pl-filters" aria-label="Фильтры задач">
      <span className="pl-filters-label"><Filter aria-hidden />Фильтр</span>
      <FilterSelect label="Категория" value={filters.category} active={filters.category !== "all"} onChange={(value) => onChange({ ...filters, category: value as PlanCategory | "all" })}>
        <SelectItem value="all">Все категории</SelectItem>
        {(Object.keys(CATEGORY_META) as PlanCategory[]).map((key) => <SelectItem key={key} value={key}>{CATEGORY_META[key].label}</SelectItem>)}
      </FilterSelect>
      <FilterSelect label="Источник" value={filters.source} active={filters.source !== "all"} onChange={(value) => onChange({ ...filters, source: value as PlanFilters["source"] })}>
        <SelectItem value="all">Все записи</SelectItem>
        <SelectItem value="crm">Задачи из CRM</SelectItem>
        <SelectItem value="own">Собственные записи</SelectItem>
      </FilterSelect>
      <FilterSelect label="День недели" value={String(filters.day)} active={filters.day !== "all"} onChange={(value) => onChange({ ...filters, day: value === "all" ? "all" : Number(value) })}>
        <SelectItem value="all">Все дни</SelectItem>
        {DAY_FULL.slice(0, 5).map((name, index) => <SelectItem key={name} value={String(index)}>{name}</SelectItem>)}
      </FilterSelect>
      <FilterSelect label="Статус" value={filters.status} active={filters.status !== "all"} onChange={(value) => onChange({ ...filters, status: value as PlanFilters["status"] })}>
        <SelectItem value="all">Все статусы</SelectItem>
        {(Object.keys(STATUS_LABEL) as Array<keyof typeof STATUS_LABEL>).map((key) => <SelectItem key={key} value={key}>{STATUS_LABEL[key]}</SelectItem>)}
      </FilterSelect>
      {active && (
        <Button type="button" variant="ghost" size="sm" className="pl-filters-reset" onClick={() => onChange(emptyPlanFilters)}>
          <RotateCcw aria-hidden />Сбросить фильтры
        </Button>
      )}
    </section>
  )
}
