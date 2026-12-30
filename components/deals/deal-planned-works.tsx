"use client"

import { useId, useState } from "react"
import { ChevronDown, Plus } from "lucide-react"
import { Checkbox } from "@/components/ui/checkbox"
import { Progress } from "@/components/ui/progress"
import { cn } from "@/lib/utils"
import { EmployeePicker, initials } from "@/components/lead-detail/employee-picker"
import { stageProgress, type StageWorkplan } from "@/lib/deal-workplan"
import "@/components/lead-detail/lead-detail.css"
import "./deal-workplan.css"

type Props = {
  plan: StageWorkplan
  checked: Record<string, boolean>
  responsibles: string[]
  direction?: string
  onToggle: (itemId: string, done: boolean) => void
  onResponsiblesChange: (names: string[]) => void
}

export function DealPlannedWorks({ plan, checked, responsibles, direction, onToggle, onResponsiblesChange }: Props) {
  const [open, setOpen] = useState(true)
  const panelId = useId()
  const { done, total, percent } = stageProgress(plan, checked)
  const chips = [...plan.suggestedResponsibles, ...responsibles.filter((name) => !plan.suggestedResponsibles.includes(name as never))]

  const toggleResponsible = (name: string) =>
    onResponsiblesChange(responsibles.includes(name) ? responsibles.filter((item) => item !== name) : [...responsibles, name])

  return (
    <div className="dw">
      <div className="dw-responsibles">
        <div className="dw-label">
          <span>Ответственные</span>
          <small>{plan.department}</small>
        </div>
        <div className="dw-chips">
          {chips.map((name) => (
            <button key={name} type="button" className="dw-chip" aria-pressed={responsibles.includes(name)} onClick={() => toggleResponsible(name)}>
              <span className="dw-avatar" aria-hidden="true">{initials(name)}</span>
              {name}
            </button>
          ))}
          <EmployeePicker multiple exclude={chips} onSelect={(name) => onResponsiblesChange([...responsibles, name])}>
            <button type="button" className="dw-chip dw-chip-add">
              <Plus aria-hidden="true" />
              Сотрудник
            </button>
          </EmployeePicker>
        </div>
        {!responsibles.length && <p className="dw-hint">Ответственные не назначены</p>}
      </div>

      <section className="dw-works">
        <button type="button" className="dw-works-head" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen((value) => !value)}>
          <span className="dw-works-title">Планируемые работы</span>
          <span className="dw-works-counter">{done} из {total}</span>
          <Progress value={percent} className="dw-works-progress" aria-label={`Выполнено ${percent}%`} />
          <ChevronDown aria-hidden="true" className={cn("dw-chevron", open && "is-open")} />
        </button>
        {open && (
          <ul id={panelId} className="dw-list">
            {plan.items.map((item) => {
              const isDone = Boolean(checked[item.id])
              return (
                <li key={item.id}>
                  <label className="dw-item">
                    <Checkbox checked={isDone} onCheckedChange={(value) => onToggle(item.id, value === true)} />
                    <span className={cn("dw-item-label", isDone && "is-done")}>{item.label}</span>
                    {item.requiredFor && item.requiredFor === direction && <span className="dw-tag">Обязательно для {item.requiredFor}</span>}
                  </label>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}
