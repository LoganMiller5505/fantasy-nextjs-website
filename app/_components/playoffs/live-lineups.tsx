import { Check } from "lucide-react"
import { cn } from "cn"
import { shortName } from "@/app/statistics/_lib/espn/draft"
import type { Matchup } from "@/lib/playoffs"
import { pairKey, winLine, type LiveGame, type LiveRound, type LiveTeam } from "@/lib/playoffs/live"
import { fmt } from "./util"

// The live game for a bracket or ladder game, when its round is being played
export function liveFor(live: LiveRound | null | undefined, game: Matchup): LiveGame | undefined {
  return live && game.a.manager && game.b.manager ? live[pairKey(game.a.manager, game.b.manager)] : undefined
}

// One side of a live game, by manager (the bracket's order and ESPN's home/away needn't agree)
export const liveTeam = (game: LiveGame | undefined, manager: string | null): LiveTeam | undefined =>
  game && manager ? [game.a, game.b].find((t) => t.manager === manager) : undefined

// Where a live team is headed: "proj 128.10 · 3 left", or "3 left" when ESPN has no projection
export const liveLine = (t: LiveTeam) => [t.projected != null && `proj ${fmt(t.projected)}`, `${t.left} left`].filter(Boolean).join(" · ")

function Lineup({ team }: { team: LiveTeam }) {
  return (
    <div className="min-w-0 space-y-1">
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="truncate font-semibold">{team.manager}</span>
        <span className="whitespace-nowrap tabular-nums">
          {fmt(team.points)}
          <span className="text-muted-foreground"> / {team.projected != null ? fmt(team.projected) : "–"}</span>
        </span>
      </div>
      <ol className="space-y-0.5 text-xs">
        {team.starters.map((s, i) => (
          <li key={i} className="grid grid-cols-[2.75rem_1fr_auto] items-center gap-1 text-xs">
            <span className="text-muted-foreground">{s.slot}</span>
            <span className={cn("flex min-w-0 items-center gap-0.5", s.status === "to play" && "text-muted-foreground")}>
              <span className="truncate">{shortName(s.name)}</span>
              {s.status === "done" && <Check className="size-3 shrink-0 text-green-600 dark:text-green-400" aria-label="Done" />}
            </span>
            <span className="whitespace-nowrap text-right tabular-nums">
              {s.points != null ? fmt(s.points) : "–"}
              <span className="text-muted-foreground"> / {s.projected != null ? fmt(s.projected) : "–"}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  )
}

// Both teams' starters while the game is on: points against projection, with a check once a player's
// NFL game is over. In the same left/right order as the tale of the tape above it; stacked on phones.
export function LiveLineups({ game, order }: { game: LiveGame; order: [string, string] }) {
  const [a, b] = order.map((m) => liveTeam(game, m)!)
  return (
    <div className="space-y-2 border-t pt-3">
      <h3 className="text-xs font-semibold text-muted-foreground">{winLine(game) ?? "In progress"} · points / projected</h3>
      <div className="grid gap-4 sm:grid-cols-2 sm:gap-3">
        <Lineup team={a} />
        <Lineup team={b} />
      </div>
    </div>
  )
}

// The popover's size while a game is live: wide enough for the two lineups side by side, and never
// taller than the screen
export const LIVE_POPOVER = "max-h-(--available-height) w-[min(32rem,calc(100vw-2rem))] overflow-y-auto"
