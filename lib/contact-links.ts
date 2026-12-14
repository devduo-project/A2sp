export type ContactLink = {
  id: number
  contactKey: string
  companyName: string
  startedAt: string | null
  endedAt: string | null
  isPrimary: boolean
}

export type ContactRelation = {
  companyName: string
  startedAt?: string
  endedAt?: string
  active: boolean
  isPrimary: boolean
}

export type ContactLinkResult = { ok: true; links: ContactLink[] } | { ok: false; error: string }

// A contact is identified by its saved database id when it has one, otherwise by its registry id.
export function contactKeyOf(contact: { id: string; savedContactId?: number }) {
  return contact.savedContactId ? `saved-${contact.savedContactId}` : contact.id
}

function periodStart(relation: { startedAt?: string; endedAt?: string }) {
  const value = relation.startedAt ?? relation.endedAt
  return value ? Date.parse(value) : 0
}

// Contacts without any stored link keep the relationship implied by their lead's company.
export function relationsFor(contactKey: string, baseCompany: string | undefined, links: ContactLink[]): ContactRelation[] {
  const own = links.filter((link) => link.contactKey === contactKey)
  if (!own.length) return baseCompany ? [{ companyName: baseCompany, active: true, isPrimary: false }] : []
  return own
    .map((link) => ({
      companyName: link.companyName,
      startedAt: link.startedAt ?? undefined,
      endedAt: link.endedAt ?? undefined,
      active: !link.endedAt,
      isPrimary: link.isPrimary && !link.endedAt,
    }))
    .sort((a, b) => periodStart(a) - periodStart(b))
}
