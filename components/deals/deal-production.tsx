"use client"

import type { ReactNode } from "react"
import { ChevronDown } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { cn } from "@/lib/utils"
import { dealStages } from "@/lib/deal-stages"
import { stageProgress, workplanByStage } from "@/lib/deal-workplan"
import type { DealWorkplanApi } from "./use-deal-workplan"
import { DealPlannedWorks } from "./deal-planned-works"
import "./deal-workplan.css"

type Props = {
  workplan: DealWorkplanApi
  direction?: string
  openStage: number | null
  setOpenStage: (index: number | null) => void
  renderMeta: (index: number) => ReactNode
}

export function DealProduction({ workplan, direction, openStage, setOpenStage, renderMeta }: Props) {
  const currentIndex = dealStages.findIndex((stage) => stage === workplan.stage)

  return (
    <div className="production">
      {dealStages.map((stage, index) => {
        const plan = workplanByStage.get(stage)
        const progress = plan ? stageProgress(plan, workplan.state.checked) : null
        const isOpen = openStage === index
        const isCurrent = index === currentIndex
        const isComplete = progress ? progress.done === progress.total : index < currentIndex

        return (
          <Card className="production-stage" key={stage}>
            <button type="button" className="stage-row" aria-expanded={isOpen} onClick={() => setOpenStage(isOpen ? null : index)}>
              <div className="stage-number">{String(index + 1).padStart(2, "0")}</div>
              <div className="stage-main">
                <div className="flex flex-wrap items-center gap-3">
                  <h2>{stage}</h2>
                  {isCurrent && <Badge variant="secondary">Текущая стадия</Badge>}
                  {progress && isComplete && <Badge variant="outline">Все работы выполнены</Badge>}
                </div>
                {progress && (
                  <div className="stage-progress">
                    <Progress value={progress.percent} aria-label={`${stage}: выполнено ${progress.percent}%`} />
                    <span>{progress.done} из {progress.total}</span>
                  </div>
                )}
              </div>
              <ChevronDown aria-hidden="true" className={cn("size-5 transition-transform", isOpen && "rotate-180")} />
            </button>
            {isOpen && (
              <>
                {renderMeta(index)}
                {plan ? (
                  <DealPlannedWorks
                    plan={plan}
                    checked={workplan.state.checked}
                    responsibles={workplan.responsiblesFor(stage)}
                    direction={direction}
                    onToggle={workplan.toggleItem}
                    onResponsiblesChange={(names) => workplan.changeResponsibles(stage, names)}
                  />
                ) : (
                  <p className="dw-final">Итоговая стадия: все этапы пройдены, объект завершён.</p>
                )}
              </>
            )}
          </Card>
        )
      })}
    </div>
  )
}
