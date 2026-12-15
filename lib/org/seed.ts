import type { UnitType } from "./types"

// Only the approved top-level scheme. Departments, sections, positions, employees and CKP are entered by hand later.
export type SeedUnit = { key: string; parent: string | null; name: string; number?: string; type: UnitType }

export const approvedStructure: SeedUnit[] = [
  { key: "company", parent: null, name: "Компания", type: "company" },

  { key: "owner", parent: "company", name: "Владелец", type: "owner" },
  { key: "d7", parent: "owner", name: "Департамент управления", number: "7", type: "department" },
  { key: "o21", parent: "d7", name: "Офис владельца", number: "21", type: "office" },
  { key: "o20", parent: "d7", name: "Офис официальных вопросов", number: "20", type: "office" },
  { key: "o18", parent: "d7", name: "Офис генерального директора", number: "18", type: "office" },
  { key: "s-adm", parent: "o18", name: "Служба административного директора", type: "service" },
  { key: "s-tech", parent: "o18", name: "Служба технического директора", type: "service" },
  { key: "s-dev", parent: "o18", name: "Служба директора по развитию", type: "service" },
  { key: "c-exec", parent: "o18", name: "Исполнительный совет", type: "council" },
  { key: "c-rec", parent: "o18", name: "Рекомендательный совет", type: "council" },
  { key: "c-price", parent: "o18", name: "Совет по ценообразованию", type: "council" },

  { key: "gd", parent: "company", name: "Генеральный директор", type: "general_director" },
  { key: "dir-adm", parent: "gd", name: "Административный директор", type: "director" },
  { key: "d1", parent: "dir-adm", name: "Департамент построения", number: "1", type: "department" },
  { key: "d2", parent: "dir-adm", name: "Департамент маркетинга и продаж", number: "2", type: "department" },
  { key: "d3", parent: "dir-adm", name: "Финансовый департамент", number: "3", type: "department" },
  { key: "dir-tech", parent: "gd", name: "Технический директор", type: "director" },
  { key: "d4", parent: "dir-tech", name: "Технический департамент", number: "4", type: "department" },
  { key: "d5", parent: "dir-tech", name: "Департамент качества и квалификации", number: "5", type: "department" },
  { key: "dir-dev", parent: "gd", name: "Директор по развитию", type: "director" },
  { key: "d6", parent: "dir-dev", name: "Департамент развития", number: "6", type: "department" },
]
