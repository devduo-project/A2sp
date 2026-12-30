export const employees = [
  "Андрей Лапшинов",
  "Леонид Случевский",
  "Игорь Токарев",
  "Алексей Тютюнков",
  "Ринат Желетдинов",
  "Игорь Боблак",
  "Муслим Саидгариев",
  "Андрей Потапов",
] as const

export type Employee = (typeof employees)[number]

export function employeeId(name: string) {
  return `employee:${encodeURIComponent(name)}`
}

export function employeeNameById(id: string): Employee | undefined {
  return employees.find((name) => employeeId(name) === id)
}

export const [lapshinov, sluchevsky, tokarev, tyutyunkov, zheletdinov, boblak, muslim, potapov] = employees
