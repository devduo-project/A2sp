import { CURRENT_EMPLOYEE } from "@/lib/lead-details"

// Prototype-only: files are never uploaded, only their names and sizes are kept in local state.
export type AttachedFile = { id: string; name: string; size: number }

export type TaskResult = { id: string; author: string; createdAt: string; text: string; files: AttachedFile[] }
export type TaskComment = { id: string; author: string; createdAt: string; text: string; files: AttachedFile[] }
export type TaskWorkspaceData = { results: TaskResult[]; comments: TaskComment[] }

export const toAttachedFiles = (files: FileList | File[]): AttachedFile[] =>
  Array.from(files).map((file) => ({ id: crypto.randomUUID(), name: file.name, size: file.size }))

export function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} Б`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} КБ`
  return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`
}

export function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toLocaleUpperCase("ru-RU") ?? "").join("")
}

export const newEntry = (text: string, files: AttachedFile[]) => ({
  id: crypto.randomUUID(),
  author: CURRENT_EMPLOYEE,
  createdAt: new Date().toISOString(),
  text,
  files,
})

const hash = (value: number) => Math.abs(Math.imul(value, 2654435761)) >>> 0

// Isolated mock data: the prototype has no comments storage, so some tasks start with a short sample discussion.
export function seedComments(taskId: number, creator: string, executor: string, createdAt: string): TaskComment[] {
  if (hash(taskId) % 3 === 0) return []
  const base = Date.parse(createdAt)
  const start = Number.isNaN(base) ? Date.now() - 3_600_000 * 5 : base
  return [
    { id: `seed-${taskId}-1`, author: creator, createdAt: new Date(start + 3_600_000).toISOString(), text: "Прошу взять задачу в работу и уточнить детали по описанию.", files: [] },
    { id: `seed-${taskId}-2`, author: executor || creator, createdAt: new Date(start + 2 * 3_600_000).toISOString(), text: "Принято, приступаю. Если появятся вопросы, напишу сюда.", files: [] },
  ]
}
