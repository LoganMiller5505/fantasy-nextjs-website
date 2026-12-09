import { ArrowDown, ArrowUp, Toilet } from "lucide-react"
import { cn } from "cn"
import type { Ladder } from "@/lib/playoffs"
import { TeamChip } from "./team-chip"

// The toilet bowl as one ranked list: where each team stands now and which way it last moved,
// with last place at the bottom. The compact alternative to the full ladder.
export function BowlList({ ladder, projected }: { ladder: Ladder; projected?: boolean }) {
  const next = ladder.weeks.find((w) => w.status === "next")
  const opponent = (m: string) => {
    const g = next?.games.find((x) => x.a.manager === m || x.b.manager === m)
    return g ? (g.a.manager === m ? g.b.manager : g.a.manager) : null
  }
  return (
    <ol className="divide-y rounded-xl border">
      {ladder.standing.map((r) => {
        const last = r.position === 6
        const vs = opponent(r.manager)
        return (
          <li key={r.manager} className={cn("flex items-center gap-3 px-4 py-2.5", last && "bg-muted/40")}>
            <span className="w-10 text-xs tabular-nums text-muted-foreground">{r.position + 6}th</span>
            <span className="w-4">
              {r.move === "up" && <ArrowUp className="size-4 text-green-600 dark:text-green-400" aria-label="Moved up" />}
              {r.move === "down" && <ArrowDown className="size-4 text-red-600 dark:text-red-400" aria-label="Moved down" />}
            </span>
            <TeamChip manager={r.manager} seed={r.seed} sub={`${r.wins}-${r.losses} in the bowl`} className="flex-1" />
            {vs && <span className="text-sm text-muted-foreground">{projected ? "would play" : "plays"} {vs}</span>}
            {last && <Toilet className="size-4 shrink-0" aria-label={ladder.lastPlace ? "Last place" : "Last-place spot"} />}
          </li>
        )
      })}
    </ol>
  )
}
