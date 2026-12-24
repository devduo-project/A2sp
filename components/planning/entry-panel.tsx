"use client"

import { useRef, useState } from "react"
import { CornerUpRight, Lock, Plus, Trash2, UserCheck, X } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { actualMin, fmtDuration, fmtShort } from "@/lib/planning/calc"
import { categoryMeta, planCategories } from "@/lib/planning/categories"
import { dayLong } from "@/lib/planning/dates"
import { newId } from "@/lib/planning/demo"
import type { EntryStatus, PlanCategory, PlanEntry, TimeLog, WeekRelation } from "@/lib/planning/types"
import { cn } from "@/lib/utils"
import { CategoryChip, DaySelect, DurationInput, FieldLabel, PlannedTimeSelect, StatusMark, fieldClass } from "./plan-ui"
import type { PlanningStore } from "./use-planning-store"

interface Props {
  entryId: string | null
  store: PlanningStore
  relation: WeekRelation
  canEdit: boolean
  onClose: () => void
}

export function EntryPanel({ entryId, store, relation, canEdit, onClose }: Props) {
  const lastId = useRef<string | null>(null)
  if (entryId) lastId.current = entryId
  const entry = store.entries.find((e) => e.id === (entryId ?? lastId.current))

  return (
    <Sheet open={entryId !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-full gap-0 border-plan-line bg-plan-card p-0 text-plan-ink sm:max-w-[460px]">
        {entry ? (
          <EntryPanelBody key={entry.id} entry={entry} store={store} relation={relation} canEdit={canEdit} onClose={onClose} />
        ) : (
          <SheetHeader>
            <SheetTitle>Запись</SheetTitle>
            <SheetDescription>Запись не найдена</SheetDescription>
          </SheetHeader>
        )}
      </SheetContent>
    </Sheet>
  )
}

const resultOptions: { value: EntryStatus; label: string }[] = [
  { value: "done", label: "Выполнено" },
  { value: "partial", label: "Выполнено частично" },
  { value: "carried", label: "Не выполнено — перенесено" },
]

function EntryPanelBody({ entry, store, relation, canEdit, onClose }: Omit<Props, "entryId"> & { entry: PlanEntry }) {
  const isCrm = entry.source === "crm"
  const isCarried = entry.status === "carried"
  const editable = canEdit && !isCarried
  const resultEditable = editable && relation !== "future"

  const [title, setTitle] = useState(entry.title)
  const [category, setCategory] = useState<PlanCategory>(entry.category)
  const [day, setDay] = useState(entry.day)
  const [plannedMin, setPlannedMin] = useState(entry.plannedMin)
  const [expected, setExpected] = useState(entry.expected)
  const [note, setNote] = useState(entry.note)
  const [logs, setLogs] = useState<TimeLog[]>(entry.timeLogs)
  const [result, setResult] = useState<EntryStatus>(entry.status)
  const [resultText, setResultText] = useState(entry.resultText)
  const [comment, setComment] = useState(entry.comment)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [touched, setTouched] = useState(false)

  const total = logs.reduce((sum, l) => sum + l.minutes, 0)
  const titleInvalid = !isCrm && title.trim().length === 0

  const savePlan = () => {
    setTouched(true)
    if (titleInvalid || plannedMin <= 0) return
    store.updateEntry(entry.id, { title: isCrm ? entry.title : title.trim(), category: isCrm ? entry.category : category, day, plannedMin, expected, note })
    toast.success("Запись обновлена")
    onClose()
  }

  const saveResult = () => {
    const cleanLogs = logs.filter((l) => l.minutes > 0)
    store.updateEntry(entry.id, { timeLogs: cleanLogs, status: result, resultText, comment })
    if (result === "carried" && entry.status !== "carried") {
      store.carryEntries([entry.id])
      toast.success("Результат сохранён, запись перенесена на следующую неделю")
    } else {
      toast.success("Результат сохранён")
    }
    onClose()
  }

  const carryNow = () => {
    store.updateEntry(entry.id, { timeLogs: logs.filter((l) => l.minutes > 0) })
    store.carryEntries([entry.id])
    toast.success("Запись перенесена на следующую неделю")
    onClose()
  }

  const updateLog = (id: string, patch: Partial<TimeLog>) => setLogs((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)))

  return (
    <>
      <SheetHeader className="gap-2 border-b border-plan-line p-5 pr-12">
        <div className="flex items-center gap-2">
          <StatusMark status={entry.status} />
          <SheetDescription className="text-xs text-plan-muted">{dayLong(entry.weekKey, entry.day)}</SheetDescription>
        </div>
        <SheetTitle className="text-lg font-bold leading-snug text-plan-ink text-pretty">{entry.title}</SheetTitle>
        <div className="flex flex-wrap items-center gap-1.5">
          <CategoryChip category={entry.category} />
          {isCrm && (
            <span className="inline-flex items-center gap-1 rounded-md bg-plan-primary-soft px-1.5 py-0.5 text-xs font-medium text-plan-primary">
              <UserCheck className="size-3" aria-hidden="true" />
              Назначено руководителем
            </span>
          )}
          {entry.carriedFromId && <span className="rounded-md bg-plan-soft px-1.5 py-0.5 text-xs text-plan-muted">Перенесена с прошлой недели</span>}
        </div>
      </SheetHeader>

      <Tabs defaultValue="entry" className="flex min-h-0 flex-1 flex-col gap-0">
        <TabsList className="mx-5 mt-4 grid h-10 grid-cols-2 rounded-xl bg-plan-soft p-1">
          <TabsTrigger value="entry" className="rounded-lg text-sm data-[state=active]:bg-plan-card data-[state=active]:text-plan-primary data-[state=active]:shadow-sm">
            Запись
          </TabsTrigger>
          <TabsTrigger value="result" className="rounded-lg text-sm data-[state=active]:bg-plan-card data-[state=active]:text-plan-primary data-[state=active]:shadow-sm">
            Время и результат
          </TabsTrigger>
        </TabsList>

        <TabsContent value="entry" className="mt-0 flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-4 overflow-y-auto p-5">
            {!editable && (
              <p className="flex items-start gap-2 rounded-xl bg-plan-soft p-3 text-sm text-plan-muted">
                <Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                {isCarried ? "Запись перенесена на следующую неделю и доступна только для просмотра." : "Эта неделя доступна только для просмотра."}
              </p>
            )}

            {isCrm ? (
              <div className="space-y-2 rounded-xl border border-plan-line bg-plan-soft/60 p-3 text-sm">
                <p className="flex items-center gap-1.5 font-semibold text-plan-ink">
                  <Lock className="size-3.5 text-plan-muted" aria-hidden="true" />
                  Задача из CRM · {entry.crmTaskId}
                </p>
                <dl className="grid grid-cols-[110px_1fr] gap-y-1 text-plan-muted">
                  <dt>Постановщик</dt>
                  <dd className="text-plan-ink">{entry.assigner ?? "—"}</dd>
                  <dt>Связь</dt>
                  <dd className="text-plan-ink">{entry.leadName || "—"}</dd>
                </dl>
                <p className="text-xs text-plan-muted">Название и источник задаются в CRM → Задачи и здесь не меняются.</p>
              </div>
            ) : (
              <div>
                <FieldLabel htmlFor="entry-title" required>
                  Название
                </FieldLabel>
                <Input id="entry-title" value={title} disabled={!editable} onChange={(e) => setTitle(e.target.value)} aria-invalid={touched && titleInvalid} className={fieldClass} />
                {touched && titleInvalid && <p className="mt-1 text-xs text-destructive">Укажите название записи</p>}
              </div>
            )}

            {!isCrm && (
              <div>
                <FieldLabel htmlFor="entry-category">Категория</FieldLabel>
                <Select value={category} onValueChange={(v) => setCategory(v as PlanCategory)} disabled={!editable}>
                  <SelectTrigger id="entry-category" className={cn("w-full", fieldClass)}>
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
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <FieldLabel htmlFor="entry-day" required>
                  День
                </FieldLabel>
                <DaySelect id="entry-day" weekKey={entry.weekKey} value={day} onChange={setDay} disabled={!editable} />
              </div>
              <div>
                <FieldLabel htmlFor="entry-planned" required>
                  Плановое время
                </FieldLabel>
                <PlannedTimeSelect id="entry-planned" value={plannedMin} onChange={setPlannedMin} disabled={!editable} />
              </div>
            </div>

            <div>
              <FieldLabel htmlFor="entry-expected">Ожидаемый результат</FieldLabel>
              <Textarea id="entry-expected" value={expected} disabled={!editable} onChange={(e) => setExpected(e.target.value)} rows={3} className={fieldClass} />
            </div>
            <div>
              <FieldLabel htmlFor="entry-note">Примечание</FieldLabel>
              <Textarea id="entry-note" value={note} disabled={!editable} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="Необязательно" className={fieldClass} />
            </div>
          </div>

          {editable && (
            <div className="flex flex-col gap-2 border-t border-plan-line p-4">
              {confirmDelete ? (
                <div className="flex items-center justify-between gap-2 rounded-xl bg-plan-warn-soft p-3 text-sm">
                  <span>Удалить запись безвозвратно?</span>
                  <span className="flex gap-2">
                    <Button size="sm" variant="ghost" onClick={() => setConfirmDelete(false)}>
                      Нет
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => {
                        store.deleteEntry(entry.id)
                        toast.success("Запись удалена")
                        onClose()
                      }}
                    >
                      Удалить
                    </Button>
                  </span>
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {!isCrm && !entry.carriedFromId && (
                    <Button variant="ghost" className="h-9 gap-1.5 rounded-lg text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={() => setConfirmDelete(true)}>
                      <Trash2 className="size-4" />
                      Удалить
                    </Button>
                  )}
                  {relation !== "future" && (
                    <Button variant="ghost" className="h-9 gap-1.5 rounded-lg border border-plan-line text-plan-ink hover:bg-plan-soft" onClick={carryNow}>
                      <CornerUpRight className="size-4" />
                      На следующую неделю
                    </Button>
                  )}
                  <Button className="ml-auto h-9 rounded-lg bg-plan-primary px-5 text-plan-primary-fg hover:bg-plan-primary/90" onClick={savePlan}>
                    Сохранить
                  </Button>
                </div>
              )}
            </div>
          )}
        </TabsContent>

        <TabsContent value="result" className="mt-0 flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-5 overflow-y-auto p-5">
            {relation === "future" && <p className="rounded-xl bg-plan-soft p-3 text-sm text-plan-muted">Время и результат вносятся, когда неделя началась.</p>}

            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-xl border border-plan-line p-3">
                <p className="text-xs text-plan-muted">План</p>
                <p className="mt-0.5 text-base font-bold tabular-nums">{fmtDuration(entry.plannedMin)}</p>
              </div>
              <div className="rounded-xl border border-plan-line p-3">
                <p className="text-xs text-plan-muted">Факт</p>
                <p className={cn("mt-0.5 text-base font-bold tabular-nums", total > entry.plannedMin && "text-plan-warn")}>{fmtDuration(total)}</p>
              </div>
            </div>
            {entry.priorActualMin > 0 && <p className="-mt-2 text-xs text-plan-muted">Ранее, до переноса, затрачено {fmtDuration(entry.priorActualMin)} — эти часы учтены в прошлой неделе.</p>}

            <div>
              <p className="mb-2 text-sm font-semibold">Затраченное время</p>
              <ul className="space-y-2">
                {logs.map((log, index) => (
                  <li key={log.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-plan-line p-2">
                    <DurationInput label={`Запись времени ${index + 1}`} minutes={log.minutes} disabled={!resultEditable} onChange={(m) => updateLog(log.id, { minutes: m })} />
                    <Input value={log.note} disabled={!resultEditable} onChange={(e) => updateLog(log.id, { note: e.target.value })} placeholder="Что делали" aria-label="Описание записи времени" className={cn("h-9 min-w-24 flex-1", fieldClass)} />
                    {resultEditable && (
                      <Button variant="ghost" size="icon-sm" className="text-plan-muted" onClick={() => setLogs((prev) => prev.filter((l) => l.id !== log.id))} aria-label="Удалить запись времени">
                        <X className="size-4" />
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
              {logs.length === 0 && <p className="rounded-xl border border-dashed border-plan-line p-3 text-center text-sm text-plan-muted">Время ещё не внесено</p>}
              <div className="mt-2 flex items-center justify-between">
                {resultEditable ? (
                  <Button variant="ghost" size="sm" className="h-8 gap-1 rounded-lg px-2 text-plan-primary hover:bg-plan-primary-soft" onClick={() => setLogs((prev) => [...prev, { id: newId("t"), minutes: 30, note: "" }])}>
                    <Plus className="size-4" />
                    Добавить время
                  </Button>
                ) : (
                  <span />
                )}
                <p className="text-sm text-plan-muted">
                  Итого: <span className="font-semibold tabular-nums text-plan-ink">{fmtShort(total)}</span>
                </p>
              </div>
            </div>

            <div>
              <p className="mb-2 text-sm font-semibold">Результат</p>
              <RadioGroup value={result === "none" ? "" : result} onValueChange={(v) => setResult(v as EntryStatus)} disabled={!resultEditable} className="gap-2">
                {resultOptions.map((option) => (
                  <Label key={option.value} htmlFor={`result-${option.value}`} className={cn("flex cursor-pointer items-center gap-2.5 rounded-xl border border-plan-line px-3 py-2.5 text-sm font-medium", result === option.value && "border-plan-primary bg-plan-primary-soft/60")}>
                    <RadioGroupItem id={`result-${option.value}`} value={option.value} />
                    {option.label}
                  </Label>
                ))}
              </RadioGroup>
            </div>

            <div>
              <FieldLabel htmlFor="result-text">Описание результата</FieldLabel>
              <Textarea id="result-text" value={resultText} disabled={!resultEditable} onChange={(e) => setResultText(e.target.value)} rows={4} placeholder="Что сделано и какой получен результат" className={fieldClass} />
            </div>
            <div>
              <FieldLabel htmlFor="result-comment">Комментарий</FieldLabel>
              <Input id="result-comment" value={comment} disabled={!resultEditable} onChange={(e) => setComment(e.target.value)} placeholder="Необязательно" className={fieldClass} />
            </div>

            {isCrm && <p className="rounded-xl bg-plan-soft p-3 text-xs text-plan-muted">Время и результат относятся только к еженедельнику. Статус исходной задачи в CRM не меняется.</p>}
          </div>
          {resultEditable && (
            <div className="flex justify-end border-t border-plan-line p-4">
              <Button className="h-9 rounded-lg bg-plan-primary px-5 text-plan-primary-fg hover:bg-plan-primary/90" onClick={saveResult}>
                Сохранить результат
              </Button>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </>
  )
}
