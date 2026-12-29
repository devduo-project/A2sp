import { useSyncExternalStore } from "react"
import { COMPLETED_STATUS, CURRENT_EMPLOYEE } from "@/lib/lead-details"
import {
  emptyOccurrenceStore,
  type OccurrenceEvent,
  type OccurrenceState,
  type OccurrenceStoreState,
  type RecurrencePatch,
  type SeriesPatch,
} from "@/lib/task-occurrences"
import type { AttachedFile, TaskComment } from "@/lib/task-workspace"

// Prototype storage: module state shared by «Задачи» and «Календарь», alive while the app stays open. Nothing is sent to the database.
let state: OccurrenceStoreState = emptyOccurrenceStore
const listeners = new Set<() => void>()

const commit = (next: OccurrenceStoreState) => {
  state = next
  listeners.forEach((listener) => listener())
}
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

const patchOccurrence = (id: string, patch: (current: OccurrenceState) => OccurrenceState) =>
  commit({ ...state, occurrences: { ...state.occurrences, [id]: patch(state.occurrences[id] ?? {}) } })

const newEvent = (kind: OccurrenceEvent["kind"], text?: string): OccurrenceEvent => ({ id: crypto.randomUUID(), at: new Date().toISOString(), author: CURRENT_EMPLOYEE, kind, text })

export type EditScope = "this" | "following" | "all"
export type EditFields = { description: string; executor: string; time: string; recurrence?: RecurrencePatch }

export const occurrenceActions = {
  addRevision(occurrenceId: string, text: string, files: AttachedFile[], startWork: boolean) {
    patchOccurrence(occurrenceId, (current) => ({
      ...current,
      ...(startWork ? { status: "В работе", events: [...(current.events ?? []), newEvent("started")] } : {}),
      revisions: [...(current.revisions ?? []), { id: crypto.randomUUID(), occurrenceId, author: CURRENT_EMPLOYEE, createdAt: new Date().toISOString(), text, files }],
    }))
  },
  // Only the occurrence itself changes status; the series and its other occurrences are never touched.
  setStatus(occurrenceId: string, status: string, kind: OccurrenceEvent["kind"], note?: string) {
    patchOccurrence(occurrenceId, (current) => ({
      ...current,
      status,
      completedAt: status === COMPLETED_STATUS ? new Date().toISOString() : undefined,
      events: [...(current.events ?? []), newEvent(kind, note)],
    }))
  },
  addComment(occurrenceId: string, comment: TaskComment) {
    patchOccurrence(occurrenceId, (current) => ({ ...current, comments: [...(current.comments ?? []), comment] }))
  },
  applyEdit(seriesKey: string, occurrenceId: string, date: string, currentDate: string, scope: EditScope, fields: EditFields) {
    if (scope === "this") {
      patchOccurrence(occurrenceId, (current) => ({ ...current, description: fields.description, executor: fields.executor, time: fields.time }))
      return
    }
    const patches = state.series[seriesKey] ?? []
    const added: SeriesPatch[] = [{ id: crypto.randomUUID(), from: scope === "all" ? "0000-01-01" : date, description: fields.description, executor: fields.executor, time: fields.time }]
    // A new schedule starts no earlier than the current occurrence, so completed history is never regenerated.
    if (fields.recurrence) added.push({ id: crypto.randomUUID(), from: scope === "all" || date < currentDate ? currentDate : date, recurrence: fields.recurrence })
    commit({ ...state, series: { ...state.series, [seriesKey]: [...patches, ...added] } })
  },
}

export function useOccurrenceStore() {
  const snapshot = useSyncExternalStore(subscribe, () => state, () => emptyOccurrenceStore)
  return { state: snapshot, ...occurrenceActions }
}
