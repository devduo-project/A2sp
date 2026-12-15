import { eq } from "drizzle-orm"
import { db } from "@/lib/db"
import { orgEmployeeProfiles } from "@/lib/db/schema"
import { getOrgActor } from "@/lib/org/permissions"

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const actor = await getOrgActor()
  if (!actor.canView) return new Response("Forbidden", { status: 403 })
  const id = Number((await params).id)
  if (!Number.isInteger(id) || id <= 0) return new Response("Not found", { status: 404 })

  let photoData: string | null = null
  try {
    const [row] = await db.select({ photoData: orgEmployeeProfiles.photoData }).from(orgEmployeeProfiles).where(eq(orgEmployeeProfiles.employeeId, id)).limit(1)
    photoData = row?.photoData ?? null
  } catch {
    return new Response("Not found", { status: 404 })
  }
  const match = photoData ? /^data:image\/jpeg;base64,(.+)$/.exec(photoData) : null
  if (!match) return new Response("Not found", { status: 404 })

  return new Response(Buffer.from(match[1], "base64"), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" },
  })
}
