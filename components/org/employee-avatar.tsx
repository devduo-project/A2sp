import { cn } from "@/lib/utils"
import { initialsOf, photoUrl } from "@/lib/org/profile"

type Props = {
  employeeId: number
  fullName: string
  photoVersion?: number | null
  size?: "xs" | "sm" | "lg" | "xl"
  className?: string
}

// Decorative: the employee's name is always rendered next to it, so the image carries no alt text.
export function EmployeeAvatar({ employeeId, fullName, photoVersion, size = "sm", className }: Props) {
  const src = photoUrl(employeeId, photoVersion)
  return (
    <span className={cn("emp-avatar", `is-${size}`, className)} aria-hidden>
      {src ? <img src={src || "/placeholder.svg"} alt="" /> : <span>{initialsOf(fullName)}</span>}
    </span>
  )
}
