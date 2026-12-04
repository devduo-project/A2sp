"use client"

import { FileText, X } from "lucide-react"
import { AttachButton, openStoredFile } from "@/components/lead-detail/file-list"
import { Button } from "@/components/ui/button"
import { formatFileSize, type StoredFile } from "@/lib/lead-details"

export function QualificationFileField({ file, label, onChange }: { file?: StoredFile; label: string; onChange: (file: StoredFile | undefined) => void }) {
  if (!file) {
    return (
      <div className="qualification-file">
        <AttachButton multiple={false} onFiles={(files) => onChange(files[0])}>{label}</AttachButton>
      </div>
    )
  }

  return (
    <div className="qualification-file">
      <div className="qualification-file-item">
        <FileText aria-hidden="true" />
        <button type="button" className="qualification-file-name" onClick={() => openStoredFile(file)}>{file.name}</button>
        <span className="qualification-file-size">{formatFileSize(file.size)}</span>
        <AttachButton multiple={false} onFiles={(files) => onChange(files[0])}>Заменить</AttachButton>
        <Button type="button" variant="ghost" size="icon" aria-label={`Удалить файл ${file.name}`} onClick={() => onChange(undefined)}><X /></Button>
      </div>
    </div>
  )
}
