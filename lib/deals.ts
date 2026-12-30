import { boblak, lapshinov, tokarev } from "@/lib/employees"

export type Deal = {
  id: string
  company: string
  objectName?: string
  service: string
  stage: string
  value: string
  dates: string
  owner: string
  direction?: string
}

export const deals: Deal[] = [{ id: "СД-24012", company: "ООО «БалтСтрой»", service: "Обследование здания", stage: "Полевые работы", value: "₽ 3 200 000", dates: "01.10 — 28.11.2024", owner: boblak }, { id: "СД-24008", company: "ГК «Речной порт»", objectName: "Бизнес-центр «Атриум»", service: "Расчёт конструкций", stage: "Подготовка итогового отчёта", value: "₽ 1 840 000", dates: "15.09 — 12.11.2024", owner: tokarev }, { id: "СД-23994", company: "«Каменный берег»", objectName: "Складской комплекс № 4", service: "Техническое обследование", stage: "Камеральные работы", value: "₽ 980 000", dates: "02.09 — 18.10.2024", owner: lapshinov }]
