import { db } from "@/lib/db"
import { leadTasks, type LeadData } from "@/lib/db/schema"
import { DEAL_BASIS_TASK_DESCRIPTION, DEAL_BASIS_TASK_TITLE } from "@/lib/deal-stages"
import { COMPLETED_STATUS, appendHistory, historyEntry, type LeadDetails } from "@/lib/lead-details"

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0]

const hasOpenBasisTask = (details: LeadDetails | undefined) =>
  Object.values(details?.taskMeta ?? {}).some((meta) => meta.kind === "deal-basis" && meta.status !== COMPLETED_STATUS)

// Creates the system task that asks for the basis of the deal, unless the lead is already a deal
// or such a task is still open. Returns the details to store with the lead.
export async function withDealBasisTask(tx: Transaction, leadId: string, data: LeadData, details: LeadDetails | undefined) {
  if (data.dealId || hasOpenBasisTask(details)) return { details, taskId: null as number | null }

  const owner = data.owner ?? ""
  const [task] = await tx
    .insert(leadTasks)
    .values({ leadId, title: DEAL_BASIS_TASK_TITLE, description: DEAL_BASIS_TASK_DESCRIPTION, dueDate: "", owner })
    .returning({ id: leadTasks.id })

  const next: LeadDetails = {
    ...details,
    taskMeta: {
      ...details?.taskMeta,
      [String(task.id)]: { status: "Новая", context: "lead", leadId, kind: "deal-basis", ...(owner ? { executorId: owner } : {}) },
    },
  }
  return { details: appendHistory(next, [historyEntry(`Создана задача: ${DEAL_BASIS_TASK_TITLE}`)]), taskId: task.id }
}
