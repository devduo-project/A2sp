"use client"

import { useId, useState } from "react"
import { ArrowRight, Check } from "lucide-react"
import { toast } from "sonner"
import { convertTaskToDeal, type DealRecord } from "@/app/actions/deals"
import type { Lead } from "@/components/lead-card"
import { Button } from "@/components/ui/button"
import { dealBasisLabel, dealBasisOptions, type DealBasisId } from "@/lib/deal-stages"
import { cn } from "@/lib/utils"
import "@/components/tasks/basis-inline.css"

// Compact checkboxes shown right in the task row/card: ticking one completes the task and turns the lead into a deal.
export function BasisInlineChoice({
  taskId,
  basis,
  dealId,
  onConverted,
}: {
  taskId: number | string
  basis?: string
  dealId?: string
  onConverted: (deal: DealRecord, lead: Lead) => void
}) {
  const name = useId()
  const [pending, setPending] = useState<DealBasisId | null>(null)
  const [chosen, setChosen] = useState<string | undefined>(basis)
  const done = Boolean(chosen)
  const numericId = typeof taskId === "number" ? taskId : Number(taskId)

  const choose = async (id: DealBasisId) => {
    if (done || pending || !Number.isInteger(numericId)) return
    setPending(id)
    const result = await convertTaskToDeal(numericId, id)
    setPending(null)
    if (!result.ok) {
      toast.error(result.error)
      return
    }
    setChosen(id)
    toast.success("Лид переведён в сделку", { description: `${result.deal.company} · ${result.deal.id}` })
    onConverted(result.deal, result.lead)
  }

  return (
    <fieldset className="basis-inline" aria-labelledby={`${name}-legend`} data-done={done || undefined}>
      <legend id={`${name}-legend`} className="basis-inline-legend">{done ? "Основание выбрано" : "Выберите основание для сделки"}</legend>
      <div className="basis-inline-options">
        {dealBasisOptions.map((option) => {
          const checked = chosen === option.id || pending === option.id
          return (
            <label key={option.id} className={cn("basis-inline-option", checked && "is-checked")} title={option.hint}>
              <input
                type="checkbox"
                name={name}
                checked={checked}
                disabled={done || pending !== null}
                onChange={() => void choose(option.id)}
              />
              <span>{option.label}</span>
            </label>
          )
        })}
      </div>
      {done && dealId && <span className="basis-inline-deal">Сделка {dealId}</span>}
    </fieldset>
  )
}

// Shown inside the system "choose the basis" task: picking an option completes the task and creates the deal.
export function DealBasisPicker({
  taskId,
  completedBasis,
  dealId,
  onConverted,
}: {
  taskId: number
  completedBasis?: string
  dealId?: string
  onConverted: (deal: DealRecord, lead: Lead) => void
}) {
  const name = useId()
  const [selected, setSelected] = useState<DealBasisId | null>(null)
  const [pending, setPending] = useState(false)

  if (completedBasis) {
    return (
      <section className="tw-basis" aria-label="Основание для перехода в сделку" data-done>
        <h3 className="tw-basis-title">Основание для перехода в сделку</h3>
        <p className="tw-basis-done"><Check aria-hidden="true" />{dealBasisLabel(completedBasis) ?? completedBasis}{dealId ? ` · сделка ${dealId}` : ""}</p>
      </section>
    )
  }

  const submit = async () => {
    if (!selected || pending) return
    setPending(true)
    const result = await convertTaskToDeal(taskId, selected)
    setPending(false)
    if (!result.ok) {
      toast.error(result.error)
      return
    }
    toast.success("Лид переведён в сделку", { description: `${result.deal.company} · ${result.deal.id}` })
    onConverted(result.deal, result.lead)
  }

  return (
    <section className="tw-basis" aria-labelledby={`${name}-title`}>
      <h3 id={`${name}-title`} className="tw-basis-title">Основание для перехода в сделку</h3>
      <p className="tw-muted tw-basis-hint">После выбора задача завершится, а лид станет сделкой на экране «Сделки».</p>
      <div role="radiogroup" aria-labelledby={`${name}-title`} className="tw-basis-options">
        {dealBasisOptions.map((option) => (
          <label key={option.id} className={cn("tw-basis-option", selected === option.id && "is-selected")}>
            <input type="radio" name={name} value={option.id} checked={selected === option.id} onChange={() => setSelected(option.id)} disabled={pending} />
            <span className="tw-basis-text"><strong>{option.label}</strong><span className="tw-muted">{option.hint}</span></span>
          </label>
        ))}
      </div>
      <Button type="button" onClick={() => void submit()} disabled={!selected || pending}>
        {pending ? "Переводим в сделку…" : "Перевести в сделку"}
        {!pending && <ArrowRight data-icon="inline-end" />}
      </Button>
    </section>
  )
}
