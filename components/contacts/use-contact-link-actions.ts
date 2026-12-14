"use client"

import { useCallback, useRef, useState } from "react"
import { toast } from "sonner"
import { connectContactToCompany, disconnectContactFromCompany, setPrimaryContact } from "@/app/actions/contact-links"
import type { ContactLink, ContactLinkResult } from "@/lib/contact-links"

export type ContactLinkActions = ReturnType<typeof useContactLinkActions>

export function useContactLinkActions(onLinksChange: (links: ContactLink[]) => void) {
  const [busy, setBusy] = useState(false)
  const running = useRef(false)

  const run = useCallback(async (action: () => Promise<ContactLinkResult>, success: string) => {
    // A second click while a request is in flight must not create a duplicate relationship change.
    if (running.current) return false
    running.current = true
    setBusy(true)
    try {
      const result = await action()
      if (!result.ok) {
        toast.error(result.error)
        return false
      }
      onLinksChange(result.links)
      toast.success(success)
      return true
    } catch {
      toast.error("Не удалось выполнить действие. Проверьте соединение и попробуйте ещё раз")
      return false
    } finally {
      running.current = false
      setBusy(false)
    }
  }, [onLinksChange])

  return {
    busy,
    disconnect: (contactKey: string, companyName: string) => run(() => disconnectContactFromCompany(contactKey, companyName), "Контакт отвязан от компании"),
    connect: (contactKey: string, companyName: string, replaceActive: boolean) => run(() => connectContactToCompany(contactKey, companyName, replaceActive), "Контакт привязан к компании"),
    makePrimary: (contactKey: string, companyName: string) => run(() => setPrimaryContact(contactKey, companyName), "Основной контакт обновлён"),
  }
}
