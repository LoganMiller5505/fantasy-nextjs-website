import { Trophy } from "lucide-react"
import { cn } from "cn"
import type { Matchup, PlayoffHome } from "@/lib/playoffs"
import type { LiveGame, LiveRound } from "@/lib/playoffs/live"
import { GameLine } from "./game-line"
import { LIVE_POPOVER, liveFor } from "./live-lineups"
import { MatchupDetails } from "./matchup-details"
import { ScrollToCurrent } from "./scroll-to-current"
import { TeamChip } from "./team-chip"

const ROUND_NAMES = ["Round 1", "Semifinals", "Final"]

// The championship bracket as three columns, left to right. The league re-seeds after round 1, so
// the semifinal pairings aren't fixed halves of a tree until round 1 is played. On phones the
// rounds scroll sideways and snap, opening on the round being played. With `details`, a game whose two teams are known opens them on click.
// `live` fills in the round being played with ESPN's scores so far.
export function BracketTree({
  home,
  details,
  live,
  className,
}: {
  home: PlayoffHome
  details?: (game: Matchup, live?: LiveGame) => React.ReactNode
  live?: LiveRound | null
  className?: string
}) {
  const { bracket } = home
  return (
    <div className={className}>
      <ScrollToCurrent className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <div className="grid w-max snap-x snap-mandatory grid-cols-[repeat(3,16rem)] gap-4 sm:w-full sm:grid-cols-3">
          {bracket.rounds.map((r, i) => {
            const current = r.status === "next"
            return (
              <section key={r.round} data-current={current || undefined} className="flex snap-start flex-col gap-3">
                <header className="flex items-baseline justify-between">
                  <h3 className={cn("text-sm font-semibold", current && "text-(--highlight)")}>{ROUND_NAMES[i]}</h3>
                  <span className="text-xs text-muted-foreground">Week {r.week}</span>
                </header>
                <div className="flex flex-1 flex-col justify-around gap-3">
                  {r.byes.map((b) => (
                    <div key={b.manager} className="rounded-lg border border-dashed px-3 py-2 text-sm">
                      <TeamChip manager={b.manager!} seed={b.seed} sub="Bye" />
                    </div>
                  ))}
                  {r.games.map((g, j) => {
                    const lg = current ? liveFor(live, g) : undefined
                    const line = (
                      <GameLine
                        game={g}
                        current={current}
                        live={lg}
                        label={g.kind === "title" ? "Title game" : g.kind === "third" ? "3rd place" : undefined}
                      />
                    )
                    return details && g.a.manager && g.b.manager ? (
                      <MatchupDetails key={j} label={`${g.a.manager} vs ${g.b.manager}: tale of the tape`} details={details(g, lg)}
                        contentClassName={lg ? LIVE_POPOVER : undefined}
                      >
                        {line}
                      </MatchupDetails>
                    ) : (
                      <div key={j}>{line}</div>
                    )
                  })}
                </div>
              </section>
            )
          })}
        </div>
      </ScrollToCurrent>
      {bracket.champion && (
        <p className="mt-4 flex items-center gap-2 text-sm">
          <Trophy className="size-4 text-amber-500 dark:text-amber-400" /> <span className="font-semibold">{bracket.champion}</span>{" "}
          {home.phase.kind === "champion" ? "won" : "clinched"} the {home.year} title
        </p>
      )}
    </div>
  )
}
