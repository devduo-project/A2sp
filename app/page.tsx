import { connection } from "next/server"
import { getSavedContacts } from "@/app/actions/lead-records"
import { getCompanies } from "@/app/actions/companies"
import { getContactLinks } from "@/app/actions/contact-links"
import { getDeals } from "@/app/actions/deals"
import { getLeads } from "@/app/actions/leads"
import { getOrgData } from "@/app/actions/org-structure"
import { CRMDashboard } from "@/components/crm-dashboard"

export default async function Home({ searchParams }: { searchParams: Promise<{ lead?: string | string[] }> }) {
  await connection()
  const { lead } = await searchParams
  const [leads, deals, contacts, companies, contactLinks, org] = await Promise.all([
    getLeads(),
    getDeals().catch((error) => {
      console.error("Deals load failed:", error)
      return []
    }),
    getSavedContacts(),
    getCompanies(),
    getContactLinks().catch(() => []),
    getOrgData().catch((error) => {
      console.error("Org structure load failed:", error)
      return null
    }),
  ])
  return <CRMDashboard initialLeads={leads} initialDeals={deals} initialContacts={contacts} initialCompanies={companies} initialContactLinks={contactLinks} initialOrg={org} initialLeadId={Array.isArray(lead) ? lead[0] : lead} />
}
