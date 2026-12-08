"use server"

import { asc } from "drizzle-orm"
import { db } from "@/lib/db"
import { leadTasks, leads } from "@/lib/db/schema"
import { deals } from "@/lib/deals"
import { DRAFT_STATUS, type TaskContext, type TaskMeta } from "@/lib/lead-details"

export type TaskListItem = {
  id: number
  hostLeadId: string
  title: string
  description: string
  dueDate: string
  createdAt: string
  executor: string
  status: string
  context: TaskContext
  entity: { kind: "lead" | "deal"; id: string; name: string } | null
  meta: TaskMeta
}

export async function getAllTasks(): Promise<TaskListItem[]> {
  const [taskRows, leadRows] = await Promise.all([
    db.select().from(leadTasks).orderBy(asc(leadTasks.createdAt), asc(leadTasks.id)),
    db.select({ id: leads.id, data: leads.data }).from(leads),
  ])
  const leadById = new Map(leadRows.map((row) => [row.id, row.data]))
  const leadName = (id: string) => {
    const data = leadById.get(id)
    return data ? [data.company, data.request].filter(Boolean).join(" — ") : ""
  }

  const items: TaskListItem[] = []
  for (const row of taskRows) {
    const meta: TaskMeta = leadById.get(row.leadId)?.details?.taskMeta?.[String(row.id)] ?? { status: "Новая" }
    if (meta.status === DRAFT_STATUS) continue
    const context: TaskContext = meta.context ?? "lead"
    let entity: TaskListItem["entity"] = null
    if (context === "lead") {
      // Tasks created before contexts existed belong to the lead they were created in;
      // a task with an explicit context links to a lead only when one was chosen.
      const id = meta.context ? meta.leadId : row.leadId
      const name = id ? leadName(id) : ""
      if (id && name) entity = { kind: "lead", id, name }
    } else if (context === "deal" && meta.dealId) {
      const deal = deals.find((item) => item.id === meta.dealId)
      if (deal) entity = { kind: "deal", id: deal.id, name: [deal.company, deal.service].filter(Boolean).join(" — ") }
    }
    items.push({
      id: row.id,
      hostLeadId: row.leadId,
      title: row.title,
      description: row.description,
      dueDate: row.dueDate,
      createdAt: row.createdAt.toISOString(),
      executor: row.owner,
      status: meta.status,
      context,
      entity,
      meta,
    })
  }
  return items.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt) || b.id - a.id)
}
