"use client"

import { useId } from "react"
import { Network, Users } from "lucide-react"
import { cn } from "@/lib/utils"

export type OrgView = "departments" | "employees"

const options: { id: OrgView; label: string; Icon: typeof Network }[] = [
  { id: "departments", label: "Департаменты", Icon: Network },
  { id: "employees", label: "Сотрудники", Icon: Users },
]

type Props = {
  value: OrgView
  onChange: (view: OrgView) => void
}

export function OrgViewSwitcher({ value, onChange }: Props) {
  const ids = useId()

  const moveFocus = (event: React.KeyboardEvent, current: number) => {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0
    if (!step) return
    event.preventDefault()
    const next = options[(current + step + options.length) % options.length]
    onChange(next.id)
    document.getElementById(`${ids}-${next.id}`)?.focus()
  }

  return (
    <div className="org-switcher" role="tablist" aria-label="Режим просмотра раздела">
      {options.map(({ id, label, Icon }, position) => {
        const active = value === id
        return (
          <button
            key={id}
            id={`${ids}-${id}`}
            type="button"
            role="tab"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            className={cn("org-switcher-segment", active && "is-active")}
            onClick={() => onChange(id)}
            onKeyDown={(event) => moveFocus(event, position)}
          >
            <Icon aria-hidden />
            <span>{label}</span>
          </button>
        )
      })}
    </div>
  )
}
