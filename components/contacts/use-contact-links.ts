"use client"

import { useCallback } from "react"
import useSWR from "swr"
import { getContactLinks } from "@/app/actions/contact-links"
import type { ContactLink } from "@/lib/contact-links"
import { useContactLinkActions } from "@/components/contacts/use-contact-link-actions"

const noLinks: ContactLink[] = []

// One shared SWR entry keeps the contacts registry and the lead card in sync after any relationship change.
export function useContactLinks(initialLinks: ContactLink[] = noLinks) {
  const { data, mutate } = useSWR("contact-links", () => getContactLinks(), { fallbackData: initialLinks, revalidateOnFocus: false })
  const setLinks = useCallback((links: ContactLink[]) => { void mutate(links, { revalidate: false }) }, [mutate])
  const actions = useContactLinkActions(setLinks)
  return { links: data ?? noLinks, actions }
}
