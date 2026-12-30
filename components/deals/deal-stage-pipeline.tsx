"use client"

import { Check } from "lucide-react"
import { cn } from "@/lib/utils"
import { dealStageColors, dealStages } from "@/lib/deal-stages"

export function DealStagePipeline({ stage, movingTo, onSelect }: { stage: string; movingTo: string | null; onSelect: (stage: string) => void }) {
  const currentIndex = dealStages.findIndex((item) => item === stage)

  return (
    <nav className="lead-pipeline-wrap deal-pipeline" aria-label="Стадии сделки">
      <ol className="lead-pipeline" aria-busy={movingTo !== null}>
        {dealStages.map((item, index) => {
          const isCurrent = index === currentIndex
          const isDone = index < currentIndex
          return (
            <li key={item} className="lead-pipeline-item">
              <button
                type="button"
                className={cn("lead-pipeline-step", isCurrent && "is-current", isDone && "is-done", !isCurrent && !isDone && "is-future")}
                style={{ "--stage-color": dealStageColors[item] } as React.CSSProperties}
                aria-current={isCurrent ? "step" : undefined}
                disabled={movingTo !== null}
                onClick={() => onSelect(item)}
              >
                {isDone && <Check aria-hidden="true" />}
                <span>{item}</span>
              </button>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
