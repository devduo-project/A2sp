import { BarChart3, CircleAlert, GraduationCap, Handshake, Repeat, type LucideIcon } from "lucide-react"
import type { Category, PlanCategory } from "./types"

export interface CategoryMeta {
  label: string
  tileLabel: string
  icon: LucideIcon
  chip: string
  bar: string
}

export const categoryMeta: Record<Category, CategoryMeta> = {
  metrics: { label: "Метрики и квоты", tileLabel: "Метрики и квоты", icon: BarChart3, chip: "bg-plan-metrics text-plan-metrics-fg", bar: "bg-plan-metrics-bar" },
  leads: { label: "Лиды и сделки", tileLabel: "Лиды и сделки", icon: Handshake, chip: "bg-plan-leads text-plan-leads-fg", bar: "bg-plan-leads-bar" },
  regular: { label: "Регулярные задачи", tileLabel: "Регулярные задачи", icon: Repeat, chip: "bg-plan-regular text-plan-regular-fg", bar: "bg-plan-regular-bar" },
  learning: { label: "Обучение", tileLabel: "Обучение", icon: GraduationCap, chip: "bg-plan-learning text-plan-learning-fg", bar: "bg-plan-learning-bar" },
  unplanned: { label: "Незапланированные", tileLabel: "Незапланированные", icon: CircleAlert, chip: "bg-plan-unplanned text-plan-unplanned-fg", bar: "bg-plan-unplanned-bar" },
}

export const planCategories: PlanCategory[] = ["metrics", "leads", "regular", "learning"]
export const allCategories: Category[] = ["metrics", "leads", "regular", "learning", "unplanned"]
