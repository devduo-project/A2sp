import "@/components/contacts/contact-relations.css"
import { cn } from "@/lib/utils"

const labels = {
  company: { active: "Актуальна", inactive: "Неактуальна" },
  contact: { active: "Актуален", inactive: "Связь прекращена" },
} as const

export function ContactRelationBadge({ status, subject = "company" }: { status: "active" | "inactive"; subject?: keyof typeof labels }) {
  return <span className={cn("cr-badge", status === "active" ? "cr-badge-active" : "cr-badge-inactive")}>{labels[subject][status]}</span>
}

export function formatRelationDate(value?: string) {
  if (!value) return undefined
  const time = Date.parse(value)
  return Number.isFinite(time) ? new Date(time).toLocaleDateString("ru-RU") : undefined
}

export function relationPeriod(relation: { startedAt?: string; endedAt?: string; active: boolean }) {
  const start = formatRelationDate(relation.startedAt)
  const end = formatRelationDate(relation.endedAt)
  if (relation.active) return start ? `С ${start}, по настоящее время` : "Актуальная связь"
  if (start && end) return `Была связана: ${start} — ${end}`
  if (end) return `Связь прекращена ${end}`
  return "Связь прекращена"
}
