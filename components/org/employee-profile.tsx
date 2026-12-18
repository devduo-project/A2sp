"use client"

import { useId, useState } from "react"
import { ArrowLeft, Bell, Construction } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { EmployeePhotoControl } from "@/components/org/employee-photo"
import { EmployeeProfileMain, type SaveProfile } from "@/components/org/employee-profile-main"
import { EmployeeProfileTasks } from "@/components/org/employee-profile-tasks"
import { EmployeeProfileCalendar } from "@/components/org/employee-profile-calendar"
import type { OrgDialog } from "@/components/org/org-unit-details"
import type { RunAction } from "@/components/org/org-dialogs"
import type { OrgIndex } from "@/lib/org/stats"
import type { OrgEmployee, OrgSnapshot } from "@/lib/org/types"
import type { EmployeeProfile as EmployeeProfileData, ProfileResult } from "@/lib/org/profile"
import "@/components/org/employee-profile.css"

type TabId = "profile" | "tasks" | "calendar" | "notifications" | "plan" | "stats" | "payroll"

const tabs: { id: TabId; label: string }[] = [
  { id: "profile", label: "Профиль" },
  { id: "tasks", label: "Задачи" },
  { id: "calendar", label: "Календарь" },
  { id: "notifications", label: "Уведомления" },
  { id: "plan", label: "План" },
  { id: "stats", label: "Статистика" },
  { id: "payroll", label: "Зарплата и отпуск" },
]

type Props = {
  employee: OrgEmployee
  profile: EmployeeProfileData
  snapshot: OrgSnapshot
  index: OrgIndex
  canEdit: boolean
  run: RunAction
  backLabel: string
  onBack: () => void
  onProfiles: (profiles: EmployeeProfileData[]) => void
  onOpenEmployee: (id: number) => void
  onOpenUnit: (id: number) => void
  onOpenDialog: (dialog: OrgDialog) => void
  onOpenTask: (taskId: number) => void
}

export function EmployeeProfile({ employee, profile, snapshot, index, canEdit, run, backLabel, onBack, onProfiles, onOpenEmployee, onOpenUnit, onOpenDialog, onOpenTask }: Props) {
  const ids = useId()
  const [tab, setTab] = useState<TabId>("profile")

  const save: SaveProfile = async (result: Promise<ProfileResult>, success: string) => {
    const response = await result
    if (!response.ok) {
      toast.error(response.error)
      return false
    }
    onProfiles(response.profiles)
    toast.success(success)
    return true
  }

  const positions = (index.activeByEmployee.get(employee.id) ?? []).flatMap((assignment) => {
    const position = index.positionById.get(assignment.positionId)
    return position ? [position.name] : []
  })

  const moveFocus = (event: React.KeyboardEvent, current: number) => {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0
    if (!step) return
    event.preventDefault()
    const next = tabs[(current + step + tabs.length) % tabs.length]
    setTab(next.id)
    document.getElementById(`${ids}-tab-${next.id}`)?.focus()
  }

  return (
    <section className="emp-profile" aria-label={`Профиль: ${employee.fullName}`}>
      <div className="emp-topbar">
        <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft data-icon="inline-start" /> {backLabel}</Button>
      </div>
      <header className="emp-header">
        <EmployeePhotoControl employeeId={employee.id} fullName={employee.fullName} photoVersion={profile.photoVersion} canEdit={canEdit} onResult={save} />
        <div className="emp-heading">
          <h2>{employee.fullName}</h2>
          <p className="org-muted">{positions.length ? positions.join(", ") : "Без назначения"}</p>
          {employee.isKey ? <span className="emp-pill">Ключевой сотрудник</span> : null}
        </div>
      </header>

      <div className="emp-tabs" role="tablist" aria-label="Разделы профиля">
        {tabs.map((item, position) => (
          <button
            key={item.id}
            id={`${ids}-tab-${item.id}`}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            aria-controls={`${ids}-panel`}
            tabIndex={tab === item.id ? 0 : -1}
            className={cn(tab === item.id && "is-active")}
            onClick={() => setTab(item.id)}
            onKeyDown={(event) => moveFocus(event, position)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div id={`${ids}-panel`} role="tabpanel" aria-labelledby={`${ids}-tab-${tab}`} className="emp-panel">
        {tab === "profile" ? (
          <EmployeeProfileMain employee={employee} profile={profile} snapshot={snapshot} index={index} canEdit={canEdit} run={run} save={save} onOpenEmployee={onOpenEmployee} onOpenUnit={onOpenUnit} onOpenDialog={onOpenDialog} />
        ) : tab === "tasks" ? (
          <EmployeeProfileTasks fullName={employee.fullName} onOpenTask={onOpenTask} />
        ) : tab === "calendar" ? (
          <EmployeeProfileCalendar fullName={employee.fullName} onOpenTask={onOpenTask} />
        ) : tab === "notifications" ? (
          <div className="emp-empty">
            <span className="org-placeholder-icon"><Bell aria-hidden /></span>
            <h3>Уведомлений пока нет</h3>
            <p className="org-muted">Здесь появятся уведомления сотрудника о задачах и изменениях в структуре.</p>
          </div>
        ) : (
          <div className="emp-empty">
            <span className="org-placeholder-icon"><Construction aria-hidden /></span>
            <h3>Раздел в разработке</h3>
          </div>
        )}
      </div>
    </section>
  )
}
