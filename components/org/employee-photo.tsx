"use client"

import { useId, useRef, useState } from "react"
import { Camera, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { removeEmployeePhoto, saveEmployeePhoto } from "@/app/actions/org-profiles"
import { EmployeeAvatar } from "@/components/org/employee-avatar"
import { photoUrl, type ProfileResult } from "@/lib/org/profile"

const ACCEPTED = ["image/jpeg", "image/png", "image/webp"]
const MAX_SOURCE_BYTES = 10 * 1024 * 1024
const TARGET_SIZE = 400

function readSquareJpeg(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file)
    const image = new Image()
    image.crossOrigin = "anonymous"
    image.onload = () => {
      URL.revokeObjectURL(objectUrl)
      const side = Math.min(image.naturalWidth, image.naturalHeight)
      const canvas = document.createElement("canvas")
      canvas.width = TARGET_SIZE
      canvas.height = TARGET_SIZE
      const context = canvas.getContext("2d")
      if (!context) return reject(new Error("canvas"))
      context.fillStyle = "#fff"
      context.fillRect(0, 0, TARGET_SIZE, TARGET_SIZE)
      context.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side, side, 0, 0, TARGET_SIZE, TARGET_SIZE)
      resolve(canvas.toDataURL("image/jpeg", 0.85))
    }
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      reject(new Error("image"))
    }
    image.src = objectUrl
  })
}

type Props = {
  employeeId: number
  fullName: string
  photoVersion: number | null
  canEdit: boolean
  onResult: (result: Promise<ProfileResult>, success: string) => Promise<boolean>
}

export function EmployeePhotoControl({ employeeId, fullName, photoVersion, canEdit, onResult }: Props) {
  const inputId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function pick(file: File | undefined) {
    if (!file) return
    if (!ACCEPTED.includes(file.type)) return void toast.error("Выберите изображение в формате JPG, PNG или WebP")
    if (file.size > MAX_SOURCE_BYTES) return void toast.error("Файл слишком большой. Максимальный размер — 10 МБ")
    try {
      setPreview(await readSquareJpeg(file))
    } catch {
      toast.error("Не удалось прочитать изображение")
    }
  }

  async function save() {
    if (!preview) return
    setBusy(true)
    const ok = await onResult(saveEmployeePhoto({ employeeId, dataUrl: preview }), "Фото сохранено")
    setBusy(false)
    if (ok) setPreview(null)
  }

  async function remove() {
    setBusy(true)
    await onResult(removeEmployeePhoto(employeeId), "Фото удалено")
    setBusy(false)
  }

  return (
    <div className="emp-photo">
      {preview ? (
        <span className="emp-avatar is-xl"><img src={preview || "/placeholder.svg"} alt={`Новое фото: ${fullName}`} /></span>
      ) : (
        <EmployeeAvatar employeeId={employeeId} fullName={fullName} photoVersion={photoVersion} size="xl" />
      )}
      {canEdit ? (
        <div className="emp-photo-actions">
          <input id={inputId} ref={inputRef} type="file" accept={ACCEPTED.join(",")} className="sr-only" onChange={(event) => { void pick(event.target.files?.[0]); event.target.value = "" }} />
          {preview ? (
            <>
              <Button size="sm" onClick={save} disabled={busy}>Сохранить фото</Button>
              <Button size="sm" variant="ghost" onClick={() => setPreview(null)} disabled={busy}>Отмена</Button>
            </>
          ) : (
            <>
              <Button size="sm" variant="outline" onClick={() => inputRef.current?.click()} disabled={busy}>
                <Camera data-icon="inline-start" /> {photoUrl(employeeId, photoVersion) ? "Заменить" : "Загрузить фото"}
              </Button>
              {photoUrl(employeeId, photoVersion) ? (
                <Button size="icon" variant="ghost" aria-label="Удалить фото" title="Удалить фото" onClick={remove} disabled={busy}><Trash2 /></Button>
              ) : null}
            </>
          )}
        </div>
      ) : null}
    </div>
  )
}
