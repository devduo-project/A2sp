"use client"

import { useMemo, useState } from "react"
import { toast } from "sonner"
import { matchesUnplanned, weekTotals } from "@/lib/planning/calc"
import { shiftWeek, weekRelation } from "@/lib/planning/dates"
import { emptyPlanFilters, type PlanFilters } from "@/lib/planning/types"
import { AddPlanPanel } from "./add-plan-panel"
import { EntryPanel } from "./entry-panel"
import { FilterBar } from "./filter-bar"
import { HistoryPanel } from "./history-panel"
import { PlanningHeader } from "./planning-header"
import { StatsBlock } from "./stats-block"
import { SummaryCards } from "./summary-cards"
import { UnplannedBlock, UnplannedPanel } from "./unplanned-block"
import { usePlanningStore } from "./use-planning-store"
import { WeekBoard } from "./week-board"
import { WeekCloseDialog } from "./week-close-dialog"
import { EmptyWeek, WeekBanner } from "./week-notices"
import { WeekSideCard } from "./week-side-card"
import { WeekToolbar } from "./week-toolbar"

export function PlanningPage() {
  const store = usePlanningStore()
  const [weekKey, setWeekKey] = useState(store.todayKey)
  const [filters, setFilters] = useState<PlanFilters>(emptyPlanFilters)
  const [query, setQuery] = useState("")
  const [openEntryId, setOpenEntryId] = useState<string | null>(null)
  const [addPanel, setAddPanel] = useState<{ open: boolean; nonce: number; day: number | null }>({ open: false, nonce: 0, day: null })
  const [historyOpen, setHistoryOpen] = useState(false)
  const [closeOpen, setCloseOpen] = useState(false)
  const [unplannedOpen, setUnplannedOpen] = useState(true)
  const [statsOpen, setStatsOpen] = useState(true)
  const [unplannedPanel, setUnplannedPanel] = useState<{ open: boolean; nonce: number; editId: string | null }>({ open: false, nonce: 0, editId: null })

  const relation = weekRelation(weekKey, store.todayKey)
  const meta = store.metaOf(weekKey)
  const canEdit = !meta.closed || meta.editable
  const weekEntries = useMemo(() => store.entries.filter((e) => e.weekKey === weekKey), [store.entries, weekKey])
  const weekUnplanned = useMemo(() => store.unplanned.filter((u) => u.weekKey === weekKey), [store.unplanned, weekKey])
  const totals = weekTotals(weekEntries, weekUnplanned)
  const visibleUnplanned = weekUnplanned.filter((u) => matchesUnplanned(u, filters, query))
  const emptyFuture = relation === "future" && weekEntries.length === 0
  const carriedCount = weekEntries.filter((e) => e.status === "carried").length

  const shownCount = weekEntries.filter(
    (e) =>
      (filters.category === "all" || e.category === filters.category) &&
      (filters.source === "all" || e.source === filters.source) &&
      (filters.day === "all" || e.day === Number(filters.day)) &&
      (filters.status === "all" || e.status === filters.status),
  ).length

  const openAdd = (day: number | null) => setAddPanel((prev) => ({ open: true, nonce: prev.nonce + 1, day }))

  const moveEntry = (id: string, day: number) => {
    const entry = store.entries.find((e) => e.id === id)
    if (!entry || entry.day === day || entry.status === "carried") return
    store.updateEntry(id, { day })
  }

  const goToWeek = (key: string) => {
    setWeekKey(key)
    setOpenEntryId(null)
  }

  return (
    <div className="planning-root min-h-full bg-plan-bg px-6 py-6 text-plan-ink">
      <div className="mx-auto flex max-w-[1400px] flex-col gap-4">
        <PlanningHeader query={query} onQueryChange={setQuery} />

        <WeekToolbar
          weekKey={weekKey}
          relation={relation}
          canAdd={canEdit && !meta.closed}
          emptyFuture={emptyFuture}
          onSelectWeek={goToWeek}
          onPrev={() => goToWeek(shiftWeek(weekKey, -1))}
          onNext={() => goToWeek(shiftWeek(weekKey, 1))}
          onCurrent={() => goToWeek(store.todayKey)}
          onHistory={() => setHistoryOpen(true)}
          onAdd={() => openAdd(null)}
        />

        <WeekBanner relation={relation} meta={meta} hasEntries={weekEntries.length > 0} onApprove={() => { store.setWeekState(weekKey, "approved"); toast.success("План отмечен как согласованный") }} />

        <SummaryCards totals={totals} />

        {emptyFuture ? (
          <EmptyWeek onCreate={() => openAdd(null)} />
        ) : (
          <>
            <FilterBar filters={filters} onChange={setFilters} shown={shownCount} total={weekEntries.length} />
            <WeekBoard
              weekKey={weekKey}
              todayDate={todayDateKey()}
              entries={weekEntries}
              filters={filters}
              query={query}
              canEdit={canEdit}
              onMove={moveEntry}
              onOpen={setOpenEntryId}
              onAdd={(day) => openAdd(day)}
            />
          </>
        )}

        <UnplannedBlock
          weekKey={weekKey}
          items={visibleUnplanned}
          totalCount={weekUnplanned.length}
          canEdit={canEdit && relation !== "future"}
          open={unplannedOpen}
          onOpenChange={setUnplannedOpen}
          onAdd={() => setUnplannedPanel((p) => ({ open: true, nonce: p.nonce + 1, editId: null }))}
          onEdit={(id) => setUnplannedPanel((p) => ({ open: true, nonce: p.nonce + 1, editId: id }))}
        />

        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
          <StatsBlock
            weekKey={weekKey}
            stats={store.stats}
            canEditPlan={canEdit}
            canEditFact={canEdit && relation !== "future"}
            open={statsOpen}
            onOpenChange={setStatsOpen}
            onChange={(key, patch) => store.setStat(weekKey, key, patch)}
          />
          <WeekSideCard
            weekKey={weekKey}
            relation={relation}
            meta={meta}
            entries={weekEntries}
            unplanned={weekUnplanned}
            todayDay={Math.min(store.todayDay, 4)}
            unfinishedCount={totals.unfinished.length}
            carriedCount={carriedCount}
            onFinishDay={() => {
              store.finishDay(weekKey, Math.min(store.todayDay, 4))
              toast.success("День завершён")
            }}
            onCloseWeek={() => setCloseOpen(true)}
          />
        </div>
      </div>

      <EntryPanel entryId={openEntryId} store={store} relation={relation} canEdit={canEdit} onClose={() => setOpenEntryId(null)} />
      <AddPlanPanel
        open={addPanel.open}
        nonce={addPanel.nonce}
        presetDay={addPanel.day}
        weekKey={weekKey}
        relation={relation}
        entries={weekEntries}
        onClose={() => setAddPanel((p) => ({ ...p, open: false }))}
        onSave={(items, approved) => store.addEntries(weekKey, items, approved)}
      />
      <HistoryPanel
        open={historyOpen}
        store={store}
        activeWeek={weekKey}
        onClose={() => setHistoryOpen(false)}
        onPick={(key) => {
          goToWeek(key)
          setHistoryOpen(false)
        }}
      />
      <UnplannedPanel
        open={unplannedPanel.open}
        nonce={unplannedPanel.nonce}
        editId={unplannedPanel.editId}
        weekKey={weekKey}
        defaultDay={relation === "current" ? Math.min(store.todayDay, 4) : 0}
        items={weekUnplanned}
        canEdit={canEdit}
        onClose={() => setUnplannedPanel((p) => ({ ...p, open: false }))}
        onCreate={(draft) => store.addUnplanned({ ...draft, weekKey })}
        onUpdate={store.updateUnplanned}
        onDelete={store.deleteUnplanned}
      />
      <WeekCloseDialog
        open={closeOpen}
        weekKey={weekKey}
        totals={totals}
        unplanned={weekUnplanned}
        onClose={() => setCloseOpen(false)}
        onConfirm={(ids) => store.closeWeek(weekKey, ids)}
      />
    </div>
  )
}

function todayDateKey() {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}
