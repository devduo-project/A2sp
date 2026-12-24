"use client"

import { useMemo, useState } from "react"
import { ChevronDown, RotateCcw, Search, Tag, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { ManagementCard, UnitBranch, type PickerContext } from "@/components/tasks/unit-picker-nodes"
import { unitStats, type OrgIndex } from "@/lib/org/stats"
import { unitWithDescendants } from "@/lib/org/task-units"
import { isLeadershipType, type OrgUnit } from "@/lib/org/types"
import { ancestorIdsOf, buildPickerModel, normalizeSearch, unitMatches, unitTitle } from "@/lib/org/unit-picker"
import { cn } from "@/lib/utils"
import "@/components/tasks/unit-picker.css"

const flip = (set: Set<number>, id: number) => {
  const next = new Set(set)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  return next
}

export function UnitFilter({ value, index, onChange }: { value: number[]; index: OrgIndex; onChange: (value: number[]) => void }) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<number[]>([])
  const [query, setQuery] = useState("")
  // Both sets store deviations from the default state, so expansion never depends on what is selected.
  const [toggled, setToggled] = useState<Set<number>>(new Set())
  const [searchOpen, setSearchOpen] = useState<Set<number>>(new Set())

  const model = useMemo(() => buildPickerModel(index), [index])
  const needle = normalizeSearch(query)

  const employeeCounts = useMemo(() => {
    const counts = new Map<number, number>()
    for (const unit of index.units) {
      const stats = unitStats(index, unit.id)
      counts.set(unit.id, isLeadershipType(unit.type) ? stats.directEmployees : stats.totalEmployees)
    }
    return counts
  }, [index])

  const { visible, ancestors } = useMemo(() => {
    const matches = needle ? index.units.filter((unit) => unitMatches(unit, needle)) : []
    const ancestorSet = new Set<number>()
    for (const unit of matches) ancestorIdsOf(index, unit.id).forEach((id) => ancestorSet.add(id))
    return { visible: new Set([...matches.map((unit) => unit.id), ...ancestorSet]), ancestors: ancestorSet }
  }, [index, needle])

  const covered = useMemo(() => {
    const ids = new Set<number>()
    for (const id of draft) unitWithDescendants(index, id).forEach((item) => ids.add(item))
    return ids
  }, [draft, index])

  const known = (ids: number[]) => ids.filter((id) => index.unitById.has(id))
  const showUnit = (unit: OrgUnit) => !needle || visible.has(unit.id)

  const ctx: PickerContext = {
    selected: new Set(draft),
    covered,
    employeeCount: (unit) => employeeCounts.get(unit.id) ?? 0,
    totalChildren: (unit) => (index.childrenByUnit.get(unit.id) ?? []).length,
    childrenOf: (unit) => {
      const all = index.childrenByUnit.get(unit.id) ?? []
      return needle && !searchOpen.has(unit.id) ? all.filter((child) => visible.has(child.id)) : all
    },
    isOpen: (unit) => (needle ? ancestors.has(unit.id) || searchOpen.has(unit.id) : isLeadershipType(unit.type) !== toggled.has(unit.id)),
    canToggle: (unit) => (index.childrenByUnit.get(unit.id) ?? []).length > 0 && !(needle && ancestors.has(unit.id)),
    toggleOpen: (unit) => (needle ? setSearchOpen((current) => flip(current, unit.id)) : setToggled((current) => flip(current, unit.id))),
    toggleSelect: (unit) => setDraft((current) => (current.includes(unit.id) ? current.filter((id) => id !== unit.id) : [...current, unit.id])),
  }

  const openPicker = () => {
    setDraft(known(value))
    setQuery("")
    setSearchOpen(new Set())
    setOpen(true)
  }
  const apply = () => {
    onChange(draft)
    setOpen(false)
  }

  const applied = known(value)
  const summary = applied.length === 0 ? "Все подразделения" : applied.length === 1 ? unitTitle(index.unitById.get(applied[0])!) : `Подразделения: ${applied.length}`

  const { owner, general } = model
  const ownerChildren = owner && showUnit(owner) ? ctx.childrenOf(owner) : []
  const directors = model.directors.filter(showUnit)
  const generalExtras = model.generalExtras.filter(showUnit)
  const others = model.others.filter(showUnit)
  const hasContent = Boolean(owner && showUnit(owner)) || Boolean(general && showUnit(general)) || others.length > 0
  const generalOpen = general ? ctx.isOpen(general) : false
  const ownerOpen = owner ? ctx.isOpen(owner) : false

  return (
    <>
      <Button type="button" variant="outline" aria-label="Подразделение исполнителя" aria-haspopup="dialog" className={cn("tasks-filter-trigger", applied.length > 0 && "is-active")} onClick={openPicker}>
        <span className="tasks-filter-trigger-text">{summary}</span>
        <ChevronDown aria-hidden="true" />
      </Button>
      <Dialog open={open} onOpenChange={(next) => !next && setOpen(false)}>
        <DialogContent showCloseButton={false} className="up-dialog">
          <header className="up-header">
            <div className="up-title-row">
              <div>
                <DialogTitle className="up-title">Выбор подразделений</DialogTitle>
                <DialogDescription className="up-description">Выберите подразделения, по которым нужно отфильтровать задачи</DialogDescription>
              </div>
              <button type="button" className="up-close" aria-label="Закрыть без применения" onClick={() => setOpen(false)}>
                <X aria-hidden="true" />
              </button>
            </div>
            <div className="up-tools">
              <label className="up-search">
                <Search aria-hidden="true" />
                <input
                  value={query}
                  onChange={(event) => {
                    setQuery(event.target.value)
                    setSearchOpen(new Set())
                  }}
                  placeholder="Поиск по названию или номеру подразделения"
                  aria-label="Поиск подразделения"
                />
              </label>
              <Button type="button" variant="ghost" size="sm" className="up-clear" onClick={() => setDraft([])} disabled={draft.length === 0}>
                <RotateCcw aria-hidden="true" />
                Очистить
              </Button>
            </div>
          </header>

          <div className="up-body">
            {!hasContent ? (
              <p className="up-empty">Подразделения не найдены</p>
            ) : (
              <div className="up-diagram">
                <div className="up-top">
                  {owner && showUnit(owner) && (
                    <section className="up-owner" aria-label={owner.name}>
                      <ManagementCard unit={owner} ctx={ctx} kind="owner" />
                      {ownerOpen && ownerChildren.length > 0 && (
                        <>
                          <div className="up-stub" aria-hidden="true" />
                          <div className="up-list">
                            {ownerChildren.map((unit) => <UnitBranch key={unit.id} unit={unit} ctx={ctx} depth={1} />)}
                          </div>
                        </>
                      )}
                    </section>
                  )}
                  {general && showUnit(general) && (
                    <section className="up-general" aria-label={general.name}>
                      <div className={cn("up-general-card", owner && showUnit(owner) && "has-link")}>
                        <ManagementCard unit={general} ctx={ctx} kind="general" />
                      </div>
                      {generalOpen && generalExtras.length > 0 && (
                        <div className="up-grid up-extras">
                          {generalExtras.map((unit) => <UnitBranch key={unit.id} unit={unit} ctx={ctx} depth={1} />)}
                        </div>
                      )}
                      {generalOpen && directors.length > 0 && (
                        <>
                          <div className="up-stub" aria-hidden="true" />
                          <div className="up-directors">
                            {directors.map((director) => {
                              const departments = ctx.childrenOf(director)
                              return (
                                <div key={director.id} className="up-director">
                                  <ManagementCard unit={director} ctx={ctx} kind="director" />
                                  {ctx.isOpen(director) && departments.length > 0 && (
                                    <div className="up-grid">
                                      {departments.map((unit) => <UnitBranch key={unit.id} unit={unit} ctx={ctx} depth={1} />)}
                                    </div>
                                  )}
                                </div>
                              )
                            })}
                          </div>
                        </>
                      )}
                    </section>
                  )}
                </div>
                {others.length > 0 && (
                  <section className="up-others" aria-label="Прочие подразделения">
                    <h3 className="up-others-title">Прочие подразделения</h3>
                    <div className="up-grid">
                      {others.map((unit) => <UnitBranch key={unit.id} unit={unit} ctx={ctx} depth={1} />)}
                    </div>
                  </section>
                )}
              </div>
            )}
          </div>

          <footer className="up-footer">
            <div className="up-selected">
              <Tag aria-hidden="true" />
              <span className="up-selected-label">Выбранные подразделения:</span>
              {draft.length === 0 ? (
                <span className="up-all">Все подразделения</span>
              ) : (
                <ul className="up-chips">
                  {draft.map((id) => {
                    const unit = index.unitById.get(id)
                    if (!unit) return null
                    return (
                      <li key={id} className="up-chip">
                        <span>{unitTitle(unit)}</span>
                        <button type="button" aria-label={`Убрать: ${unitTitle(unit)}`} onClick={() => setDraft((current) => current.filter((item) => item !== id))}>
                          <X aria-hidden="true" />
                        </button>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
            <div className="up-actions">
              <Button type="button" variant="ghost" onClick={() => setDraft([])} disabled={draft.length === 0}>Очистить</Button>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Отмена</Button>
              <Button type="button" onClick={apply}>{draft.length > 0 ? `Применить (${draft.length})` : "Применить"}</Button>
            </div>
          </footer>
        </DialogContent>
      </Dialog>
    </>
  )
}
