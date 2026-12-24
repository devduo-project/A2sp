"use client"

import { Bell, Search } from "lucide-react"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { employee } from "@/lib/planning/demo"

const notifications = [
  { id: 1, text: "Руководитель назначил задачу «Согласовать смету с заказчиком»", time: "Сегодня, 09:12" },
  { id: 2, text: "Срок задачи «Подготовить КП по объекту «Северный»» истекает через 2 дня", time: "Вчера, 17:40" },
  { id: 3, text: "Прошлая неделя ожидает закрытия", time: "Понедельник, 08:00" },
]

export function PlanningHeader({ query, onQueryChange }: { query: string; onQueryChange: (value: string) => void }) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold tracking-tight text-plan-ink text-balance">Мой еженедельник</h1>
        <p className="mt-1 text-sm text-plan-muted text-pretty">Планируйте неделю и отмечайте фактическое выполнение</p>
      </div>
      <div className="flex items-center gap-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-plan-muted" aria-hidden="true" />
          <Input
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Поиск по записям недели"
            aria-label="Поиск по записям недели"
            className="h-10 w-64 rounded-xl border-plan-line bg-plan-card pl-9 text-plan-ink shadow-none placeholder:text-plan-muted"
          />
        </div>
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="ghost" size="icon" className="relative size-10 rounded-xl border border-plan-line bg-plan-card text-plan-ink hover:bg-plan-soft" aria-label="Уведомления, 3 новых">
              <Bell className="size-4" />
              <span className="absolute right-2.5 top-2.5 size-2 rounded-full bg-plan-warn ring-2 ring-plan-card" aria-hidden="true" />
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-80 rounded-xl border-plan-line bg-plan-card p-2 text-plan-ink shadow-lg">
            <p className="px-2 py-1.5 text-sm font-semibold">Уведомления</p>
            <ul className="flex flex-col">
              {notifications.map((item) => (
                <li key={item.id} className="rounded-lg px-2 py-2 hover:bg-plan-soft">
                  <p className="text-sm leading-snug text-pretty">{item.text}</p>
                  <p className="mt-0.5 text-xs text-plan-muted">{item.time}</p>
                </li>
              ))}
            </ul>
          </PopoverContent>
        </Popover>
        <div className="flex items-center gap-2 pl-1">
          <Avatar className="size-10 border border-plan-line">
            <AvatarFallback className="bg-plan-primary-soft text-sm font-semibold text-plan-primary">{employee.initials}</AvatarFallback>
          </Avatar>
          <div className="hidden leading-tight xl:block">
            <p className="text-sm font-semibold text-plan-ink">{employee.short}</p>
            <p className="text-xs text-plan-muted">{employee.position}</p>
          </div>
        </div>
      </div>
    </header>
  )
}
