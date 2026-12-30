"use client"

import { useState } from "react"
import useSWR from "swr"
import { toast } from "sonner"
import { getDealWorkplan, moveDealStage, setStageResponsibles, setWorkplanItem } from "@/app/actions/deal-workplan"
import { normalizeDealStage } from "@/lib/deal-stages"
import { emptyWorkplanState, workplanByStage, type DealWorkplanState } from "@/lib/deal-workplan"
import { employeeNameById } from "@/lib/employees"

type DealLike = { id: string; stage: string }

export function useDealWorkplan(deal: DealLike, onStageChange?: (dealId: string, stage: string) => void) {
  const { data, mutate } = useSWR(["deal-workplan", deal.id], ([, id]) => getDealWorkplan(id), { revalidateOnFocus: false })
  const state = data ?? emptyWorkplanState
  const [stageChoice, setStageChoice] = useState<string | null>(null)
  const [movingTo, setMovingTo] = useState<string | null>(null)
  const stage = stageChoice ?? state.stageOverride ?? normalizeDealStage(deal.stage)

  const apply = (patch: (current: DealWorkplanState) => DealWorkplanState, save: () => Promise<{ ok: boolean; error?: string }>) =>
    mutate(
      async (current) => {
        const result = await save()
        if (!result.ok) throw new Error(result.error)
        return patch(current ?? emptyWorkplanState)
      },
      { optimisticData: (current) => patch(current ?? emptyWorkplanState), rollbackOnError: true, populateCache: true, revalidate: false },
    ).catch((error: Error) => {
      toast.error(error.message || "Не удалось сохранить изменения")
    })

  const toggleItem = (itemId: string, done: boolean) =>
    apply((current) => ({ ...current, checked: { ...current.checked, [itemId]: done } }), () => setWorkplanItem(deal.id, itemId, done))

  const responsiblesFor = (stageKey: string): string[] => {
    const saved = state.responsibles[stageKey]
    if (saved) return saved.map(employeeNameById).filter((name): name is NonNullable<typeof name> => Boolean(name))
    return [...(workplanByStage.get(stageKey)?.defaultResponsibles ?? [])]
  }

  const changeResponsibles = (stageKey: string, names: string[]) => {
    const ids = names.map((name) => `employee:${encodeURIComponent(name)}`)
    return apply(
      (current) => ({ ...current, responsibles: { ...current.responsibles, [stageKey]: ids } }),
      () => setStageResponsibles(deal.id, stageKey, names),
    )
  }

  const moveStage = async (next: string) => {
    if (next === stage || movingTo) return
    const previous = stage
    setStageChoice(next)
    setMovingTo(next)
    const result = await moveDealStage(deal.id, next)
    setMovingTo(null)
    if (!result.ok) {
      setStageChoice(previous)
      toast.error(result.error)
      return
    }
    onStageChange?.(deal.id, next)
    toast.success(`Стадия сделки: ${next}`)
  }

  return { stage, state, movingTo, toggleItem, responsiblesFor, changeResponsibles, moveStage }
}

export type DealWorkplanApi = ReturnType<typeof useDealWorkplan>
