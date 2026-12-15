import { cn } from "cn"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { initials, teamInfo } from "./util"

// A team's logo (or initials when it has none), seed and name
export function TeamChip({
  manager,
  seed,
  sub,
  size = "sm",
  muted,
  className,
}: {
  manager: string
  seed?: number | null
  sub?: React.ReactNode
  size?: "sm" | "md" | "lg"
  muted?: boolean
  className?: string
}) {
  const { logo, alias } = teamInfo(manager)
  const box = { sm: "size-6", md: "size-9", lg: "size-14" }[size]
  return (
    <span className={cn("flex min-w-0 items-center gap-2", muted && "opacity-50", className)}>
      <Avatar className={cn(box, "shrink-0")}>
        {logo && <AvatarImage src={logo} alt={`${alias ?? manager} logo`} />}
        <AvatarFallback className="text-[0.65rem] font-medium">{initials(manager)}</AvatarFallback>
      </Avatar>
      <span className="min-w-0">
        <span className={cn("flex items-baseline gap-1.5 truncate", size === "lg" && "text-xl font-semibold")}>
          {seed != null && <span className="text-xs tabular-nums text-muted-foreground">{seed}</span>}
          <span className="truncate">{manager}</span>
        </span>
        {sub && <span className="block truncate text-xs text-muted-foreground">{sub}</span>}
      </span>
    </span>
  )
}
