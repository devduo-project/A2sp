import { Repeat, type LucideIcon } from "lucide-react"
import type { PlanCategory } from "./types"

export interface CategoryMeta {
  label: string
  icon: LucideIcon
  chip: string
}

export const categoryMeta: Record<PlanCategory, CategoryMeta> = {
  regular: { label: "Регулярные задачи", icon: Repeat, chip: "bg-plan-regular text-plan-regular-fg" },
}
