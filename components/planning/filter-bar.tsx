"use client"

import { Filter, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { allCategories, categoryMeta } from "@/lib/planning/categories"
import { statusLabels } from "@/lib/planning/calc"
import { WEEKDAYS } from "@/lib/planning/dates"
import { emptyPlanFilters, type PlanFilters } from "@/lib/planning/types"
import { cn } from "@/lib/utils"

function FilterSelect({ label, value, onChange, active, children }: { label: string; value: string; onChange: (v: string) => void; active: boolean; children: React.ReactNode }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger size="sm" aria-label={label} className={cn("h-8 rounded-lg border-plan-line bg-plan-card text-sm text-plan-ink shadow-none", active && "border-plan-primary text-plan-primary")}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>{children}</SelectContent>
    </Select>
  )
}

export function FilterBar({ filters, onChange, shown, total }: { filters: PlanFilters; onChange: (next: PlanFilters) => void; shown: number; total: number }) {
  const set = <K extends keyof PlanFilters>(key: K, value: PlanFilters[K]) => onChange({ ...filters, [key]: value })
  const dirty = (Object.keys(emptyPlanFilters) as (keyof PlanFilters)[]).some((k) => filters[k] !== emptyPlanFilters[k])

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-plan-primary-soft/60 px-3 py-2" role="group" aria-label="Фильтры задач">
      <span className="flex items-center gap-1.5 pr-1 text-sm font-medium text-plan-ink">
        <Filter className="size-4 text-plan-muted" aria-hidden="true" />
        Фильтр задач:
      </span>
      <FilterSelect label="Категория" value={filters.category} onChange={(v) => set("category", v as PlanFilters["category"])} active={filters.category !== "all"}>
        <SelectItem value="all">Все категории</SelectItem>
        {allCategories.map((c) => (
          <SelectItem key={c} value={c}>
            {categoryMeta[c].label}
          </SelectItem>
        ))}
      </FilterSelect>
      <FilterSelect label="Источник" value={filters.source} onChange={(v) => set("source", v as PlanFilters["source"])} active={filters.source !== "all"}>
        <SelectItem value="all">Все записи</SelectItem>
        <SelectItem value="crm">Задачи из CRM</SelectItem>
        <SelectItem value="own">Собственные записи</SelectItem>
      </FilterSelect>
      <FilterSelect label="День недели" value={filters.day} onChange={(v) => set("day", v)} active={filters.day !== "all"}>
        <SelectItem value="all">Все дни</SelectItem>
        {WEEKDAYS.map((name, i) => (
          <SelectItem key={name} value={String(i)}>
            {name}
          </SelectItem>
        ))}
      </FilterSelect>
      <FilterSelect label="Статус" value={filters.status} onChange={(v) => set("status", v as PlanFilters["status"])} active={filters.status !== "all"}>
        <SelectItem value="all">Все статусы</SelectItem>
        {(Object.keys(statusLabels) as (keyof typeof statusLabels)[]).map((s) => (
          <SelectItem key={s} value={s}>
            {statusLabels[s]}
          </SelectItem>
        ))}
      </FilterSelect>
      <div className="ml-auto flex items-center gap-3">
        {dirty && (
          <span className="text-xs text-plan-muted" aria-live="polite">
            Показано {shown} из {total}
          </span>
        )}
        <Button variant="ghost" size="sm" className="h-8 gap-1 rounded-lg px-2 text-plan-ink hover:bg-plan-card" onClick={() => onChange(emptyPlanFilters)} disabled={!dirty}>
          <X className="size-4" />
          Сбросить фильтры
        </Button>
      </div>
    </div>
  )
}
