"use client"

import { useMemo, useState } from "react"
import { ArrowLeft, Check, Info, Lock, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { DAY_NORM_MIN, dayPlanned, fmtShort } from "@/lib/planning/calc"
import { categoryMeta, planCategories } from "@/lib/planning/categories"
import { WEEKDAYS_SHORT, dayDate, dayHeader, formatDue } from "@/lib/planning/dates"
import { crmTasks, leadOptions } from "@/lib/planning/demo"
import type { NewEntryInput, PlanCategory, PlanEntry, WeekRelation } from "@/lib/planning/types"
import { cn } from "@/lib/utils"
import { CategoryChip, DaySelect, FieldLabel, LoadBar, PlannedTimeSelect, fieldClass } from "./plan-ui"

interface Staged extends NewEntryInput {
  tempId: string
}

interface CrmForm {
  day: number | null
  plannedMin: number
  expected: string
  note: string
}

interface Props {
  open: boolean
  nonce: number
  presetDay: number | null
  weekKey: string
  relation: WeekRelation
  entries: PlanEntry[]
  onClose: () => void
  onSave: (items: NewEntryInput[], approved: boolean) => void
}

export function AddPlanPanel(props: Props) {
  return (
    <Sheet open={props.open} onOpenChange={(open) => !open && props.onClose()}>
      <SheetContent className="w-full gap-0 border-plan-line bg-plan-card p-0 text-plan-ink sm:max-w-[480px]">
        <AddPlanBody key={props.nonce} {...props} />
      </SheetContent>
    </Sheet>
  )
}

const stepTitles = ["Источник", "Заполнение", "Распределение"]

function AddPlanBody({ presetDay, weekKey, relation, entries, onClose, onSave }: Props) {
  const [step, setStep] = useState<1 | 2 | 3>(1)
  const [tab, setTab] = useState<"new" | "crm">("new")
  const [type, setType] = useState<PlanCategory>("metrics")
  const [selectedCrm, setSelectedCrm] = useState<string[]>([])
  const [form, setForm] = useState({ title: "", expected: "", note: "", day: presetDay as number | null, plannedMin: 60, category: "metrics" as PlanCategory, leadName: "" })
  const [crmForms, setCrmForms] = useState<Record<string, CrmForm>>({})
  const [staged, setStaged] = useState<Staged[]>([])
  const [approved, setApproved] = useState(false)
  const [touched, setTouched] = useState(false)

  const usedCrmIds = useMemo(() => {
    const ids = new Set<string>()
    for (const e of entries) if (e.crmTaskId && e.status !== "carried") ids.add(e.crmTaskId)
    for (const s of staged) if (s.crmTaskId) ids.add(s.crmTaskId)
    return ids
  }, [entries, staged])
  const availableCrm = crmTasks.filter((t) => !usedCrmIds.has(t.id))

  const loads = useMemo(
    () =>
      [0, 1, 2, 3, 4].map((day) => ({
        day,
        existing: dayPlanned(entries, day),
        added: staged.filter((s) => s.day === day).reduce((sum, s) => sum + s.plannedMin, 0),
      })),
    [entries, staged],
  )

  const updateForm = (patch: Partial<typeof form>) => setForm((prev) => ({ ...prev, ...patch }))
  const crmFormOf = (id: string): CrmForm => crmForms[id] ?? { day: presetDay, plannedMin: crmTasks.find((t) => t.id === id) ? 120 : 60, expected: "", note: "" }
  const updateCrmForm = (id: string, patch: Partial<CrmForm>) => setCrmForms((prev) => ({ ...prev, [id]: { ...crmFormOf(id), ...patch } }))

  const goNext = () => {
    if (tab === "crm" && selectedCrm.length === 0) return
    setTouched(false)
    setStep(2)
  }

  const commitStep2 = () => {
    setTouched(true)
    if (tab === "new") {
      if (form.title.trim().length === 0 || form.day === null || form.plannedMin <= 0) return
      setStaged((prev) => [
        ...prev,
        { tempId: `${Date.now()}`, title: form.title.trim(), category: form.category, source: "own", leadName: form.leadName || undefined, expected: form.expected, note: form.note, day: form.day as number, plannedMin: form.plannedMin },
      ])
      setForm({ title: "", expected: "", note: "", day: presetDay, plannedMin: 60, category: type, leadName: "" })
    } else {
      const invalid = selectedCrm.some((id) => crmFormOf(id).day === null || crmFormOf(id).plannedMin <= 0)
      if (invalid) return
      const additions: Staged[] = selectedCrm.flatMap((id) => {
        const task = crmTasks.find((t) => t.id === id)
        if (!task) return []
        const f = crmFormOf(id)
        return [{ tempId: `${Date.now()}-${id}`, title: task.title, category: task.category, source: "crm" as const, crmTaskId: task.id, leadName: task.leadName || undefined, assigner: task.assigner, expected: f.expected, note: f.note, day: f.day as number, plannedMin: f.plannedMin }]
      })
      setStaged((prev) => [...prev, ...additions])
      setSelectedCrm([])
    }
    setTouched(false)
    setStep(3)
  }

  const savePlan = () => {
    if (staged.length === 0) return
    onSave(
      staged.map(({ tempId: _tempId, ...rest }) => rest),
      approved,
    )
    toast.success(relation === "future" && !approved ? "План сохранён как черновик" : "План сохранён")
    onClose()
  }

  const stagedTotal = staged.reduce((sum, s) => sum + s.plannedMin, 0)

  return (
    <>
      <SheetHeader className="gap-3 border-b border-plan-line p-5 pr-12">
        <SheetTitle className="text-lg font-bold">{relation === "future" && entries.length === 0 ? "Сформировать план на неделю" : "Добавить задачу в план"}</SheetTitle>
        <SheetDescription className="sr-only">Пошаговое добавление записей в недельный план</SheetDescription>
        <ol className="flex items-center gap-2 text-xs" aria-label="Шаги">
          {stepTitles.map((name, i) => {
            const n = i + 1
            const current = step === n
            const done = step > n
            return (
              <li key={name} className="flex items-center gap-2" aria-current={current ? "step" : undefined}>
                <span className={cn("grid size-5 place-items-center rounded-full text-[11px] font-semibold", current ? "bg-plan-primary text-plan-primary-fg" : done ? "bg-plan-success text-plan-primary-fg" : "bg-plan-soft text-plan-muted")}>
                  {done ? <Check className="size-3" aria-hidden="true" /> : n}
                </span>
                <span className={cn(current ? "font-semibold text-plan-ink" : "text-plan-muted")}>{name}</span>
                {n < 3 && <span className="h-px w-4 bg-plan-line" aria-hidden="true" />}
              </li>
            )
          })}
        </ol>
      </SheetHeader>

      <div className="flex-1 overflow-y-auto p-5">
        {step === 1 && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-plan-soft p-1" role="tablist" aria-label="Источник записи">
              {(["new", "crm"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={tab === value}
                  onClick={() => setTab(value)}
                  className={cn("h-9 rounded-lg text-sm font-medium transition", tab === value ? "bg-plan-card text-plan-primary shadow-sm" : "text-plan-muted hover:text-plan-ink")}
                >
                  {value === "new" ? "Новая запись" : `Из CRM${availableCrm.length ? ` · ${availableCrm.length}` : ""}`}
                </button>
              ))}
            </div>

            {tab === "new" ? (
              <div>
                <p className="mb-2 text-sm font-semibold">Тип записи</p>
                <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Тип записи">
                  {planCategories.map((c) => {
                    const meta = categoryMeta[c]
                    const Icon = meta.icon
                    const active = type === c
                    return (
                      <button
                        key={c}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => {
                          setType(c)
                          updateForm({ category: c })
                        }}
                        className={cn("flex items-center gap-2.5 rounded-xl border p-3 text-left text-sm font-medium transition", active ? "border-plan-primary bg-plan-primary-soft/60" : "border-plan-line hover:bg-plan-soft")}
                      >
                        <span className={cn("grid size-8 shrink-0 place-items-center rounded-lg", meta.chip)}>
                          <Icon className="size-4" aria-hidden="true" />
                        </span>
                        {meta.tileLabel}
                      </button>
                    )
                  })}
                </div>
              </div>
            ) : (
              <div>
                <p className="mb-1 text-sm font-semibold">Назначенные вам задачи в CRM</p>
                <p className="mb-3 text-xs text-plan-muted">Показаны задачи, которых ещё нет в плане этой недели.</p>
                {availableCrm.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-plan-line p-4 text-center text-sm text-plan-muted">Все назначенные задачи уже добавлены в план</p>
                ) : (
                  <ul className="space-y-2">
                    {availableCrm.map((task) => {
                      const checked = selectedCrm.includes(task.id)
                      const due = new Date()
                      due.setDate(due.getDate() + task.dueOffsetDays)
                      return (
                        <li key={task.id}>
                          <label className={cn("flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition", checked ? "border-plan-primary bg-plan-primary-soft/50" : "border-plan-line hover:bg-plan-soft")}>
                            <Checkbox
                              checked={checked}
                              onCheckedChange={(value) => setSelectedCrm((prev) => (value ? [...prev, task.id] : prev.filter((id) => id !== task.id)))}
                              className="mt-0.5"
                              aria-label={task.title}
                            />
                            <span className="min-w-0 flex-1">
                              <span className="block text-sm font-semibold leading-snug">{task.title}</span>
                              {task.leadName && <span className="mt-0.5 block truncate text-xs text-plan-muted">{task.leadName}</span>}
                              <span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-plan-muted">
                                <span>Постановщик: {task.assigner}</span>
                                <span>Срок: {formatDue(due)}</span>
                                <CategoryChip category={task.category} />
                              </span>
                            </span>
                          </label>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </div>
            )}

            {staged.length > 0 && (
              <button type="button" onClick={() => setStep(3)} className="w-full rounded-xl bg-plan-soft px-3 py-2.5 text-left text-sm text-plan-ink hover:bg-plan-primary-soft/60">
                В черновике плана: <span className="font-semibold">{staged.length}</span> · {fmtShort(stagedTotal)}. Перейти к распределению
              </button>
            )}
          </div>
        )}

        {step === 2 && tab === "new" && (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <CategoryChip category={form.category} />
              <span className="text-xs text-plan-muted">Новая запись</span>
            </div>
            <div>
              <FieldLabel htmlFor="new-title" required>
                Название задачи
              </FieldLabel>
              <Input id="new-title" autoFocus value={form.title} onChange={(e) => updateForm({ title: e.target.value })} aria-invalid={touched && !form.title.trim()} placeholder="Например, подготовить отчёт по метрикам" className={fieldClass} />
              {touched && !form.title.trim() && <p className="mt-1 text-xs text-destructive">Укажите название</p>}
            </div>
            <div>
              <FieldLabel htmlFor="new-expected">Ожидаемый результат</FieldLabel>
              <Textarea id="new-expected" value={form.expected} onChange={(e) => updateForm({ expected: e.target.value })} rows={2} placeholder="Что должно получиться" className={fieldClass} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <FieldLabel htmlFor="new-day" required>
                  День выполнения
                </FieldLabel>
                <DaySelect id="new-day" weekKey={weekKey} value={form.day} onChange={(day) => updateForm({ day })} />
                {touched && form.day === null && <p className="mt-1 text-xs text-destructive">Выберите день</p>}
              </div>
              <div>
                <FieldLabel htmlFor="new-planned" required>
                  Плановое время
                </FieldLabel>
                <PlannedTimeSelect id="new-planned" value={form.plannedMin} onChange={(plannedMin) => updateForm({ plannedMin })} />
              </div>
            </div>
            <div>
              <FieldLabel htmlFor="new-category">Категория</FieldLabel>
              <Select value={form.category} onValueChange={(v) => updateForm({ category: v as PlanCategory })}>
                <SelectTrigger id="new-category" className={cn("w-full", fieldClass)}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {planCategories.map((c) => (
                    <SelectItem key={c} value={c}>
                      {categoryMeta[c].label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {form.category === "leads" && (
              <div>
                <FieldLabel htmlFor="new-lead">Лид или сделка</FieldLabel>
                <Select value={form.leadName || "none"} onValueChange={(v) => updateForm({ leadName: v === "none" ? "" : v })}>
                  <SelectTrigger id="new-lead" className={cn("w-full", fieldClass)}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Без привязки</SelectItem>
                    {leadOptions.map((l) => (
                      <SelectItem key={l} value={l}>
                        {l}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div>
              <FieldLabel htmlFor="new-note">Примечание</FieldLabel>
              <Input id="new-note" value={form.note} onChange={(e) => updateForm({ note: e.target.value })} placeholder="Необязательно" className={fieldClass} />
            </div>
            <p className="flex items-start gap-2 rounded-xl bg-plan-primary-soft/60 p-3 text-sm text-plan-ink">
              <Info className="mt-0.5 size-4 shrink-0 text-plan-primary" aria-hidden="true" />
              Плановое время учитывается в загрузке недели
            </p>
          </div>
        )}

        {step === 2 && tab === "crm" && (
          <div className="space-y-4">
            {selectedCrm.map((id) => {
              const task = crmTasks.find((t) => t.id === id)
              if (!task) return null
              const f = crmFormOf(id)
              return (
                <div key={id} className="space-y-3 rounded-xl border border-plan-line p-3">
                  <div className="space-y-1">
                    <p className="flex items-center gap-1.5 text-sm font-semibold leading-snug">
                      <Lock className="size-3.5 shrink-0 text-plan-muted" aria-hidden="true" />
                      {task.title}
                    </p>
                    <p className="text-xs text-plan-muted">Источник: задача из CRM · {task.id} · {task.assigner}</p>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <FieldLabel htmlFor={`day-${id}`} required>
                        День
                      </FieldLabel>
                      <DaySelect id={`day-${id}`} weekKey={weekKey} value={f.day} onChange={(day) => updateCrmForm(id, { day })} />
                      {touched && f.day === null && <p className="mt-1 text-xs text-destructive">Выберите день</p>}
                    </div>
                    <div>
                      <FieldLabel htmlFor={`time-${id}`} required>
                        Плановое время
                      </FieldLabel>
                      <PlannedTimeSelect id={`time-${id}`} value={f.plannedMin} onChange={(plannedMin) => updateCrmForm(id, { plannedMin })} />
                    </div>
                  </div>
                  <div>
                    <FieldLabel htmlFor={`exp-${id}`}>Ожидаемый результат</FieldLabel>
                    <Input id={`exp-${id}`} value={f.expected} onChange={(e) => updateCrmForm(id, { expected: e.target.value })} placeholder="Необязательно" className={fieldClass} />
                  </div>
                  <div>
                    <FieldLabel htmlFor={`note-${id}`}>Примечание</FieldLabel>
                    <Input id={`note-${id}`} value={f.note} onChange={(e) => updateCrmForm(id, { note: e.target.value })} placeholder="Необязательно" className={fieldClass} />
                  </div>
                </div>
              )
            })}
            <p className="text-xs text-plan-muted">Название и источник подставлены автоматически. Исходная задача в CRM не меняется.</p>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <p className="text-sm text-plan-muted">Распределите записи по дням. Загрузка каждого дня считается вместе с уже запланированным.</p>
            <ul className="space-y-3">
              {loads.map(({ day, existing, added }) => {
                const total = existing + added
                const over = total > DAY_NORM_MIN
                const dayStaged = staged.filter((s) => s.day === day)
                return (
                  <li key={day} className="rounded-xl border border-plan-line p-3">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="text-sm font-semibold">{dayHeader(weekKey, day)}</p>
                      <p className={cn("text-xs font-semibold tabular-nums", over ? "text-plan-warn" : "text-plan-muted")}>
                        {fmtShort(total)} из {fmtShort(DAY_NORM_MIN)} · свободно {fmtShort(Math.max(0, DAY_NORM_MIN - total))}
                      </p>
                    </div>
                    <LoadBar value={total} max={DAY_NORM_MIN} className="mt-2" />
                    {over && (
                      <p className="mt-1.5 flex items-center gap-1 text-xs text-plan-muted">
                        <Info className="size-3 text-plan-warn" aria-hidden="true" />
                        Загрузка выше нормы на {fmtShort(total - DAY_NORM_MIN)}
                      </p>
                    )}
                    {dayStaged.length > 0 && (
                      <ul className="mt-2 space-y-1.5">
                        {dayStaged.map((s) => (
                          <li key={s.tempId} className="flex flex-wrap items-center gap-2 rounded-lg bg-plan-soft px-2 py-1.5 text-sm">
                            <span className="min-w-0 flex-1 truncate font-medium">{s.title}</span>
                            <Select value={String(s.day)} onValueChange={(v) => setStaged((prev) => prev.map((p) => (p.tempId === s.tempId ? { ...p, day: Number(v) } : p)))}>
                              <SelectTrigger size="sm" aria-label={`День для «${s.title}»`} className="h-7 w-[84px] border-plan-line bg-plan-card px-2 text-xs shadow-none">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {WEEKDAYS_SHORT.map((name, i) => (
                                  <SelectItem key={name} value={String(i)}>
                                    {name}, {dayDate(weekKey, i).getDate()}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <div className="w-[88px]">
                              <PlannedTimeSelect value={s.plannedMin} onChange={(plannedMin) => setStaged((prev) => prev.map((p) => (p.tempId === s.tempId ? { ...p, plannedMin } : p)))} />
                            </div>
                            <Button variant="ghost" size="icon-sm" className="size-7 text-plan-muted" aria-label={`Убрать «${s.title}»`} onClick={() => setStaged((prev) => prev.filter((p) => p.tempId !== s.tempId))}>
                              <Trash2 className="size-3.5" />
                            </Button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                )
              })}
            </ul>
            {staged.length === 0 && <p className="rounded-xl border border-dashed border-plan-line p-4 text-center text-sm text-plan-muted">Пока ничего не добавлено — вернитесь к выбору записей</p>}
            <div className="flex flex-wrap gap-2">
              <Button variant="ghost" className="h-9 rounded-lg border border-plan-line text-plan-ink hover:bg-plan-soft" onClick={() => { setTab("new"); setStep(1) }}>
                Добавить собственную запись
              </Button>
              <Button variant="ghost" className="h-9 rounded-lg border border-plan-line text-plan-ink hover:bg-plan-soft" onClick={() => { setTab("crm"); setStep(1) }}>
                Добавить из CRM
              </Button>
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-3 border-t border-plan-line p-4">
        {step === 3 && relation === "future" && (
          <label className="flex items-center justify-between gap-3 rounded-xl bg-plan-soft px-3 py-2 text-sm">
            <span>
              Согласовано с руководителем
              <span className="block text-xs text-plan-muted">Без согласования план сохранится как черновик</span>
            </span>
            <Switch checked={approved} onCheckedChange={setApproved} aria-label="План согласован" />
          </label>
        )}
        <div className="flex items-center gap-2">
          {step > 1 ? (
            <Button variant="ghost" className="h-10 gap-1.5 rounded-xl border border-plan-line text-plan-ink hover:bg-plan-soft" onClick={() => setStep(step === 3 ? 1 : 1)}>
              <ArrowLeft className="size-4" />
              Назад
            </Button>
          ) : (
            <Button variant="ghost" className="h-10 rounded-xl border border-plan-line text-plan-ink hover:bg-plan-soft" onClick={onClose}>
              Отменить
            </Button>
          )}
          <div className="ml-auto">
            {step === 1 && (
              <Button className="h-10 rounded-xl bg-plan-primary px-6 text-plan-primary-fg hover:bg-plan-primary/90" disabled={tab === "crm" && selectedCrm.length === 0} onClick={goNext}>
                Далее
              </Button>
            )}
            {step === 2 && (
              <Button className="h-10 rounded-xl bg-plan-primary px-6 text-plan-primary-fg hover:bg-plan-primary/90" onClick={commitStep2}>
                К распределению
              </Button>
            )}
            {step === 3 && (
              <Button className="h-10 rounded-xl bg-plan-primary px-6 text-plan-primary-fg hover:bg-plan-primary/90" disabled={staged.length === 0} onClick={savePlan}>
                Сохранить план
              </Button>
            )}
          </div>
        </div>
      </div>
    </>
  )
}
