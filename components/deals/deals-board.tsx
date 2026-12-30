"use client"

import { Building2, MapPin, UserRound } from "lucide-react"
import type { DealRecord } from "@/app/actions/deals"
import { Badge } from "@/components/ui/badge"
import { dealBasisLabel, dealStageColors, dealStages } from "@/lib/deal-stages"
import "./deals-board.css"

export function DealsBoard({ deals, onOpenDeal }: { deals: DealRecord[]; onOpenDeal: (dealId: string) => void }) {
  return (
    <div className="deals-board" role="list" aria-label="Стадии сделок">
      {dealStages.map((stage) => {
        const items = deals.filter((deal) => deal.stage === stage)
        return (
          <section key={stage} className="deals-column" role="listitem" aria-label={stage} style={{ "--stage-color": dealStageColors[stage] } as React.CSSProperties}>
            <header className="deals-column-head">
              <span className="deals-column-count" aria-label={`Сделок: ${items.length}`}>{items.length}</span>
              <h2>{stage}</h2>
            </header>
            <div className="deals-column-body">
              {items.length === 0 && <p className="deals-empty">Нет сделок</p>}
              {items.map((deal) => (
                <button key={deal.id} type="button" className="deal-card" onClick={() => onOpenDeal(deal.id)}>
                  <span className="deal-card-top">
                    <Badge variant="outline">{deal.id}</Badge>
                    {dealBasisLabel(deal.basis) && <span className="deal-card-basis">{dealBasisLabel(deal.basis)}</span>}
                  </span>
                  <strong className="deal-card-title">{deal.company}</strong>
                  {deal.service && <span className="deal-card-line"><Building2 aria-hidden="true" />{deal.service}</span>}
                  {deal.objectName && <span className="deal-card-line"><MapPin aria-hidden="true" />{deal.objectName}</span>}
                  <span className="deal-card-foot">
                    <span className="deal-card-line"><UserRound aria-hidden="true" />{deal.owner || "Не назначен"}</span>
                    {deal.value && <b>{deal.value}</b>}
                  </span>
                </button>
              ))}
            </div>
          </section>
        )
      })}
    </div>
  )
}
