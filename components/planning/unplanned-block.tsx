"use client"

import { useRef, useState } from "react"
import { ChevronDown, CircleAlert, Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { Input } from "@/components/ui/input"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Label } from "@/components/ui/label"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Textarea } from "@/components/ui/textarea"
import { fmtShort } from "@/lib/planning/calc"
import { dayShortDate } from "@/lib/planning/dates"
import type { UnplannedEntry } from "@/lib/planning/types"
import { cn } from "@/lib/utils"
import { DaySelect, DurationInput, FieldLabel, fieldClass } from "./plan-ui"

const resultLabels: Record<UnplannedEntry["status"], string> = { none: "Не выполнено", done: "Выполнено", partial: "Выполнено частично" }

interface BlockProps {
  weekKey: string
  items: UnplannedEntry[]
  totalCount: number
  canEdit: boolean
  open: boolean
  onOpenChange: (open: boolean) => void
  onAdd: () => void
  onEdit: (id: string) => void
}

export function UnplannedBlock({ weekKey, items, totalCount, canEdit, open, onOpenChange, onAdd, onEdit }: BlockProps) {
  const totalMin = items.reduce((sum, i) => sum + i.minutes, 0)
  return (
    <Collapsible open={open} onOpenChange={onOpenChange} className="rounded-2xl border border-plan-line bg-plan-card shadow-sm">
      <div className="flex items-center gap-2 pr-3">
        <CollapsibleTrigger className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl p-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-plan-primary/50">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-plan-unplanned text-plan-unplanned-fg">
            <CircleAlert className="size-5" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-x-2 text-base font-bold text-plan-ink">
              Незапланированная работа
              <span className="text-sm font-normal text-plan-muted">
                · {totalCount} {totalCount === 1 ? "запись" : totalCount >= 2 && totalCount <= 4 ? "записи" : "записей"}
                {totalMin > 0 && ` · ${fmtShort(totalMin)}`}
              </span>
            </span>
            <span className="block text-sm text-plan-muted">Работа, которая появилась в процессе недели</span>
          </span>
          <ChevronDown className={cn("size-5 shrink-0 text-plan-muted transition-transform", open && "rotate-180")} aria-hidden="true" />
        </CollapsibleTrigger>
        {canEdit && (
          <Button variant="ghost" size="sm" className="h-9 shrink-0 gap-1.5 rounded-lg border border-plan-line text-plan-ink hover:bg-plan-soft" onClick={onAdd}>
            <Plus className="size-4" />
            Добавить
          </Button>
        )}
      </div>
      <CollapsibleContent>
        <div className="border-t border-plan-line p-4">
          {items.length === 0 ? (
            <p className="rounded-xl border border-dashed border-plan-line p-4 text-center text-sm text-plan-muted">{totalCount === 0 ? "Незапланированной работы за эту неделю нет" : "Нет записей, подходящих под фильтры"}</p>
          ) : (
            <ul className="grid gap-2 md:grid-cols-2">
              {items.map((item) => (
                <li key={item.id}>
                  <button type="button" onClick={() => onEdit(item.id)} className="flex w-full flex-col gap-1.5 rounded-xl border border-plan-line bg-plan-card p-3 text-left transition hover:border-plan-primary/40 hover:shadow-md focus-visible:ring-2 focus-visible:ring-plan-primary/50 focus-visible:outline-none">
                    <span className="flex items-start justify-between gap-2">
                      <span className="text-sm font-semibold leading-snug text-plan-ink">{item.title}</span>
                      <span className="shrink-0 rounded-md bg-plan-unplanned px-1.5 py-0.5 text-xs font-medium text-plan-unplanned-fg">{resultLabels[item.status]}</span>
                    </span>
                    <span className="text-xs text-plan-muted">
                      {dayShortDate(weekKey, item.day)} · затрачено {fmtShort(item.minutes)}
                    </span>
                    {item.resultText && <span className="line-clamp-2 text-xs text-plan-muted">{item.resultText}</span>}
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-xs text-plan-muted">Эта работа не входит в первоначальный план, но её время учитывается в общей загрузке недели.</p>
        </div>
      </CollapsibleContent>
    </Collapsible>
  )
}

interface PanelProps {
  open: boolean
  nonce: number
  editId: string | null
  weekKey: string
  defaultDay: number
  items: UnplannedEntry[]
  canEdit: boolean
  onClose: () => void
  onCreate: (draft: Omit<UnplannedEntry, "id" | "weekKey">) => void
  onUpdate: (id: string, patch: Partial<UnplannedEntry>) => void
  onDelete: (id: string) => void
}

export function UnplannedPanel(props: PanelProps) {
  const lastEdit = useRef<string | null>(null)
  if (props.open) lastEdit.current = props.editId
  const item = props.items.find((i) => i.id === (props.open ? props.editId : lastEdit.current)) ?? null
  return (
    <Sheet open={props.open} onOpenChange={(value) => !value && props.onClose()}>
      <SheetContent className="w-full gap-0 border-plan-line bg-plan-card p-0 text-plan-ink sm:max-w-[440px]">
        <UnplannedForm key={`${props.nonce}-${item?.id ?? "new"}`} {...props} item={item} />
      </SheetContent>
    </Sheet>
  )
}

function UnplannedForm({ weekKey, defaultDay, item, canEdit, onClose, onCreate, onUpdate, onDelete }: PanelProps & { item: UnplannedEntry | null }) {
  const [title, setTitle] = useState(item?.title ?? "")
  const [day, setDay] = useState(item?.day ?? defaultDay)
  const [minutes, setMinutes] = useState(item?.minutes ?? 30)
  const [status, setStatus] = useState<UnplannedEntry["status"]>(item?.status ?? "done")
  const [resultText, setResultText] = useState(item?.resultText ?? "")
  const [comment, setComment] = useState(item?.comment ?? "")
  const [touched, setTouched] = useState(false)

  const invalid = title.trim().length === 0 || minutes <= 0

  const save = () => {
    setTouched(true)
    if (invalid) return
    const data = { title: title.trim(), day, minutes, status, resultText, comment }
    if (item) onUpdate(item.id, data)
    else onCreate(data)
    toast.success(item ? "Запись обновлена" : "Незапланированная работа добавлена")
    onClose()
  }

  return (
    <>
      <SheetHeader className="gap-1 border-b border-plan-line p-5 pr-12">
        <SheetTitle className="text-lg font-bold">{item ? "Незапланированная работа" : "Добавить незапланированную работу"}</SheetTitle>
        <SheetDescription className="text-sm text-plan-muted">Фиксируется фактом и не добавляется в первоначальный план</SheetDescription>
      </SheetHeader>
      <div className="flex-1 space-y-4 overflow-y-auto p-5">
        <div>
          <FieldLabel htmlFor="un-title" required>
            Название работы
          </FieldLabel>
          <Input id="un-title" autoFocus={!item} value={title} disabled={!canEdit} onChange={(e) => setTitle(e.target.value)} aria-invalid={touched && title.trim().length === 0} className={fieldClass} />
          {touched && title.trim().length === 0 && <p className="mt-1 text-xs text-destructive">Укажите название</p>}
        </div>
        <div>
          <FieldLabel htmlFor="un-day" required>
            Дата
          </FieldLabel>
          <DaySelect id="un-day" weekKey={weekKey} value={day} onChange={setDay} disabled={!canEdit} />
        </div>
        <div>
          <p className="mb-1.5 text-sm font-semibold">
            Фактически затрачено <span className="text-plan-primary">*</span>
          </p>
          <DurationInput label="Затраченное время" minutes={minutes} onChange={setMinutes} disabled={!canEdit} />
          {touched && minutes <= 0 && <p className="mt-1 text-xs text-destructive">Укажите время больше нуля</p>}
        </div>
        <div>
          <p className="mb-1.5 text-sm font-semibold">Результат</p>
          <RadioGroup value={status} onValueChange={(v) => setStatus(v as UnplannedEntry["status"])} disabled={!canEdit} className="gap-2">
            {(Object.keys(resultLabels) as UnplannedEntry["status"][]).reverse().map((value) => (
              <Label key={value} htmlFor={`un-${value}`} className={cn("flex cursor-pointer items-center gap-2.5 rounded-xl border border-plan-line px-3 py-2.5 text-sm font-medium", status === value && "border-plan-primary bg-plan-primary-soft/60")}>
                <RadioGroupItem id={`un-${value}`} value={value} />
                {resultLabels[value]}
              </Label>
            ))}
          </RadioGroup>
        </div>
        <div>
          <FieldLabel htmlFor="un-result">Описание результата</FieldLabel>
          <Textarea id="un-result" rows={3} value={resultText} disabled={!canEdit} onChange={(e) => setResultText(e.target.value)} className={fieldClass} />
        </div>
        <div>
          <FieldLabel htmlFor="un-comment">Комментарий</FieldLabel>
          <Input id="un-comment" value={comment} disabled={!canEdit} onChange={(e) => setComment(e.target.value)} placeholder="Необязательно" className={fieldClass} />
        </div>
      </div>
      {canEdit && (
        <div className="flex items-center gap-2 border-t border-plan-line p-4">
          {item && (
            <Button
              variant="ghost"
              className="h-9 gap-1.5 rounded-lg text-destructive hover:bg-destructive/10 hover:text-destructive"
              onClick={() => {
                onDelete(item.id)
                toast.success("Запись удалена")
                onClose()
              }}
            >
              <Trash2 className="size-4" />
              Удалить
            </Button>
          )}
          <Button className="ml-auto h-9 rounded-lg bg-plan-primary px-5 text-plan-primary-fg hover:bg-plan-primary/90" onClick={save}>
            Сохранить
          </Button>
        </div>
      )}
    </>
  )
}
