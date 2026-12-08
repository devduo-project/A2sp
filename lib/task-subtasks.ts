export type Subtask = { id: string; title: string; done: boolean; dueDate?: string }

const subtaskTitles = [
  "Согласовать состав работ",
  "Запросить исходные данные",
  "Подготовить расчёт стоимости",
  "Проверить комплектность документов",
  "Отправить материалы заказчику",
  "Получить обратную связь",
]

const hash = (value: string) => {
  let result = 7
  for (let index = 0; index < value.length; index += 1) result = (result * 31 + value.charCodeAt(index)) >>> 0
  return result
}

const build = (key: string, total: number, doneCount: number): Subtask[] =>
  Array.from({ length: total }, (_, index) => ({
    id: `${key}-sub-${index + 1}`,
    title: subtaskTitles[index % subtaskTitles.length],
    done: index < doneCount,
  }))

// Prototype data: every task gets a stable, key-derived set of subtasks (none, partly done, all done).
export function seedSubtasks(key: string): Subtask[] {
  switch (hash(key) % 5) {
    case 1:
      return build(key, 3, 1)
    case 2:
      return build(key, 2, 2)
    case 3:
      return build(key, 5, 3)
    default:
      return []
  }
}

export function subtaskProgress(subtasks: Subtask[]) {
  const total = subtasks.length
  const done = subtasks.filter((item) => item.done).length
  return { done, total, percent: total === 0 ? 0 : Math.round((done / total) * 100) }
}
