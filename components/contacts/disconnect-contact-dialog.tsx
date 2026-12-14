"use client"

import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"

export function DisconnectContactDialog({
  contactName,
  companyName,
  open,
  busy,
  onOpenChange,
  onConfirm,
}: {
  contactName: string
  companyName: string
  open: boolean
  busy: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => Promise<boolean>
}) {
  return (
    <AlertDialog open={open} onOpenChange={(next) => { if (!busy) onOpenChange(next) }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Отвязать контакт от компании?</AlertDialogTitle>
          <AlertDialogDescription>
            Контакт «{contactName}» перестанет отображаться в активных контактах компании «{companyName}», но останется в CRM и в истории связей.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>Отмена</AlertDialogCancel>
          <Button type="button" disabled={busy} onClick={async () => { if (await onConfirm()) onOpenChange(false) }}>{busy ? "Отвязываем…" : "Отвязать"}</Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
