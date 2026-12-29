"use client"

import { useSyncExternalStore } from "react"
import { actualMin } from "@/lib/planning/calc"
import { newId, buildSeed } from "@/lib/planning/demo"
import { shiftWeek, todayDayIndex, weekKeyOf } from "@/lib/planning/dates"
import type { NewEntryInput, PlanEntry, PlanningState, StatCell, UnplannedEntry, WeekMeta } from "@/lib/planning/types"

type UnplannedDraft = Omit<UnplannedEntry, "id">

// One module-level store: «Планирование» and «Календарь» read the same plan, and it survives switching sections.
let shared: { today: { key: string; day: number }; state: PlanningState } | null = null
const listeners = new Set<() => void>()

function sharedStore() {
  if (!shared) {
    const now = new Date()
    const today = { key: weekKeyOf(now), day: todayDayIndex(now) }
    shared = { today, state: buildSeed(today.key, today.day) }
  }
  return shared
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

const setState = (updater: (prev: PlanningState) => PlanningState) => {
  const store = sharedStore()
  store.state = updater(store.state)
  listeners.forEach((listener) => listener())
}

const getSnapshot = () => sharedStore().state

export function usePlanningStore() {
  const state = useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
  const today = sharedStore().today

  const defaultMeta = (weekKey: string): WeekMeta =>
    weekKey < today.key
      ? { state: "approved", closed: true, editable: false, closedDays: [] }
      : { state: weekKey === today.key ? "approved" : "draft", closed: false, editable: true, closedDays: [] }

  const metaOf = (weekKey: string) => state.weekMeta[weekKey] ?? defaultMeta(weekKey)

  const withMeta = (prev: PlanningState, weekKey: string, patch: Partial<WeekMeta> = {}): PlanningState["weekMeta"] => ({
    ...prev.weekMeta,
    [weekKey]: { ...(prev.weekMeta[weekKey] ?? defaultMeta(weekKey)), ...patch },
  })

  const addEntries = (weekKey: string, items: NewEntryInput[], approved: boolean) => {
    setState((prev) => {
      const created: PlanEntry[] = items.map((item) => ({
        ...item,
        id: newId("e"),
        weekKey,
        priorActualMin: 0,
        timeLogs: [],
        status: "none",
        resultText: "",
        comment: "",
      }))
      const patch: Partial<WeekMeta> | undefined = weekKey > today.key ? { state: approved ? "approved" : "draft" } : undefined
      return { ...prev, entries: [...prev.entries, ...created], weekMeta: withMeta(prev, weekKey, patch) }
    })
  }

  const updateEntry = (id: string, patch: Partial<PlanEntry>) =>
    setState((prev) => ({ ...prev, entries: prev.entries.map((e) => (e.id === id ? { ...e, ...patch } : e)) }))

  const deleteEntry = (id: string) =>
    setState((prev) => ({ ...prev, entries: prev.entries.filter((e) => e.id !== id) }))

  const carryEntries = (ids: string[]) => {
    const eligible = ids.filter((id) => {
      const entry = state.entries.find((e) => e.id === id)
      return entry && entry.status !== "carried" && !entry.carriedToId
    })
    if (eligible.length === 0) return 0
    setState((prev) => {
      let entries = [...prev.entries]
      let weekMeta = prev.weekMeta
      for (const id of eligible) {
        const source = entries.find((e) => e.id === id)
        if (!source || source.status === "carried") continue
        const nextWeek = shiftWeek(source.weekKey, 1)
        const spent = actualMin(source)
        const copy: PlanEntry = {
          ...source,
          id: newId("e"),
          weekKey: nextWeek,
          day: 0,
          plannedMin: Math.max(30, Math.ceil((source.plannedMin - spent) / 30) * 30),
          priorActualMin: source.priorActualMin + spent,
          timeLogs: [],
          status: "none",
          resultText: "",
          comment: "",
          carriedFromId: source.id,
          carriedToId: undefined,
        }
        entries = entries.map((e) => (e.id === id ? { ...e, status: "carried", carriedToId: copy.id } : e))
        entries.push(copy)
        if (!weekMeta[nextWeek]) weekMeta = { ...weekMeta, [nextWeek]: defaultMeta(nextWeek) }
      }
      return { ...prev, entries, weekMeta }
    })
    return eligible.length
  }

  const closeWeek = (weekKey: string, carryIds: string[]) => {
    const carried = carryEntries(carryIds)
    setState((prev) => ({ ...prev, weekMeta: withMeta(prev, weekKey, { closed: true, editable: false }) }))
    return carried
  }

  const finishDay = (weekKey: string, day: number) =>
    setState((prev) => {
      const meta = prev.weekMeta[weekKey] ?? defaultMeta(weekKey)
      return { ...prev, weekMeta: withMeta(prev, weekKey, { closedDays: meta.closedDays.includes(day) ? meta.closedDays : [...meta.closedDays, day] }) }
    })

  const setWeekState = (weekKey: string, value: WeekMeta["state"]) =>
    setState((prev) => ({ ...prev, weekMeta: withMeta(prev, weekKey, { state: value }) }))

  const addUnplanned = (draft: UnplannedDraft) =>
    setState((prev) => ({ ...prev, unplanned: [...prev.unplanned, { ...draft, id: newId("u") }] }))

  const updateUnplanned = (id: string, patch: Partial<UnplannedDraft>) =>
    setState((prev) => ({ ...prev, unplanned: prev.unplanned.map((u) => (u.id === id ? { ...u, ...patch } : u)) }))

  const deleteUnplanned = (id: string) =>
    setState((prev) => ({ ...prev, unplanned: prev.unplanned.filter((u) => u.id !== id) }))

  const setStat = (weekKey: string, key: string, patch: Partial<StatCell>) =>
    setState((prev) => {
      const week = prev.stats[weekKey] ?? {}
      const cell = week[key] ?? { plan: null, fact: null, note: "" }
      return { ...prev, stats: { ...prev.stats, [weekKey]: { ...week, [key]: { ...cell, ...patch } } } }
    })

  return {
    ...state,
    todayKey: today.key,
    todayDay: today.day,
    metaOf,
    addEntries,
    updateEntry,
    deleteEntry,
    carryEntries,
    closeWeek,
    finishDay,
    setWeekState,
    addUnplanned,
    updateUnplanned,
    deleteUnplanned,
    setStat,
  }
}

export type PlanningStore = ReturnType<typeof usePlanningStore>
