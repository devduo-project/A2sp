export const employees = [
  "Андрей Лапшинов",
  "Леонид Случевский",
  "Игорь Токарев",
  "Алексей Тютюнков",
  "Ринат Желетдинов",
  "Игорь Боблак",
  "Муслим Саидгариев",
] as const

export type Employee = (typeof employees)[number]

export function employeeId(name: string) {
  return `employee:${encodeURIComponent(name)}`
}

export const [lapshinov, sluchevsky, tokarev, tyutyunkov, zheletdinov, boblak, muslim] = employees
