import { cn } from "cn"
import type { Matchup, Slot } from "@/lib/playoffs"
import type { LiveGame, LiveTeam } from "@/lib/playoffs/live"
import { winLine } from "@/lib/playoffs/live"
import { liveLine, liveTeam } from "./live-lineups"
import { TeamChip } from "./team-chip"
import { fmt } from "./util"

// One side of a game: team (or where it comes from) and its score once played, or while it's being
// played (`live`), with where it's headed
function SideRow({ slot, live }: { slot: Slot; live?: LiveTeam }) {
  const lost = slot.won === false
  return (
    <div className={cn("flex items-center justify-between gap-3 px-3 py-2", slot.won && "font-semibold")}>
      {slot.manager ? (
        <TeamChip manager={slot.manager} seed={slot.seed} muted={lost} className={cn(lost && "line-through")} />
      ) : (
        <span className="text-sm italic text-muted-foreground">{slot.feed ?? "TBD"}</span>
      )}
      {slot.points != null ? (
        <span className={cn("tabular-nums", lost && "text-muted-foreground")}>{fmt(slot.points)}</span>
      ) : (
        live && (
          <span className="text-right">
            <span className="block tabular-nums">{fmt(live.points)}</span>
            <span className="block whitespace-nowrap text-xs text-muted-foreground">{liveLine(live)}</span>
          </span>
        )
      )}
    </div>
  )
}

// A game as two stacked rows. `current` outlines the game being played next; `live` is that game on
// ESPN while it's being played, headed by ESPN's win probability ("In progress" when it has none), or
// "Decided" once its result is settled ahead of ESPN's final.
export function GameLine({
  game,
  current,
  label,
  live,
  className,
}: {
  game: Matchup
  current?: boolean
  label?: string
  live?: LiveGame
  className?: string
}) {
  const heading = [label, live && (live.winner ? "Decided" : (winLine(live) ?? "In progress"))].filter(Boolean).join(" · ")
  return (
    <div className={cn("rounded-lg border bg-card text-sm", current && "border-(--highlight) ring-1 ring-(--highlight)/30", className)}>
      {heading && <div className="border-b px-3 py-1 text-xs text-muted-foreground">{heading}</div>}
      <SideRow slot={game.a} live={liveTeam(live, game.a.manager)} />
      <div className="mx-3 border-t" />
      <SideRow slot={game.b} live={liveTeam(live, game.b.manager)} />
    </div>
  )
}
