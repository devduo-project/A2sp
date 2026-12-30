import type { DealRecord } from "@/app/actions/deals"
import { dealBasisLabel } from "@/lib/deal-stages"
import type { Deal } from "@/lib/deals"

// Adapts a stored deal to the shape the deal detail screen and company registry already consume.
export function dealRecordToDeal(record: DealRecord): Deal & { basisLabel?: string; leadId: string } {
  return {
    id: record.id,
    leadId: record.leadId,
    company: record.company,
    objectName: record.objectName || undefined,
    service: record.service,
    stage: record.stage,
    value: record.value,
    dates: new Date(record.createdAt).toLocaleDateString("ru-RU"),
    owner: record.owner,
    direction: record.direction,
    basisLabel: dealBasisLabel(record.basis),
  }
}
