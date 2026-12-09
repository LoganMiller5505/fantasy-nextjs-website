import { cn } from "cn"
import type { Matchup, Slot } from "@/lib/playoffs"
import { TeamChip } from "./team-chip"
import { fmt } from "./util"

// One side of a game: team (or where it comes from) and its score once played
function SideRow({ slot, sub }: { slot: Slot; sub?: (manager: string) => React.ReactNode }) {
  const lost = slot.won === false
  return (
    <div className={cn("flex items-center justify-between gap-3 px-3 py-2", slot.won && "font-semibold")}>
      {slot.manager ? (
        <TeamChip manager={slot.manager} seed={slot.seed} muted={lost} sub={sub?.(slot.manager)} className={cn(lost && "line-through")} />
      ) : (
        <span className="text-sm italic text-muted-foreground">{slot.feed ?? "TBD"}</span>
      )}
      {slot.points != null && <span className={cn("tabular-nums", lost && "text-muted-foreground")}>{fmt(slot.points)}</span>}
    </div>
  )
}

// A game as two stacked rows. `current` outlines the game being played next.
export function GameLine({
  game,
  current,
  label,
  sub,
  className,
}: {
  game: Matchup
  current?: boolean
  label?: string
  sub?: (manager: string) => React.ReactNode
  className?: string
}) {
  return (
    <div className={cn("rounded-lg border bg-card text-sm", current && "border-(--highlight) ring-1 ring-(--highlight)/30", className)}>
      {label && <div className="border-b px-3 py-1 text-xs text-muted-foreground">{label}</div>}
      <SideRow slot={game.a} sub={sub} />
      <div className="mx-3 border-t" />
      <SideRow slot={game.b} sub={sub} />
    </div>
  )
}
