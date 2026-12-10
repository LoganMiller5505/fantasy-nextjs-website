import { Trophy } from "lucide-react"
import { cn } from "cn"
import type { Matchup, PlayoffHome } from "@/lib/playoffs"
import { GameLine } from "./game-line"
import { MatchupDetails } from "./matchup-details"
import { TeamChip } from "./team-chip"
import { recordOf } from "./util"

const ROUND_NAMES = ["Round 1", "Semifinals", "Final"]

// The championship bracket as three columns, left to right. The league re-seeds after round 1, so
// the semifinal pairings aren't fixed halves of a tree until round 1 is played. On phones the
// rounds scroll sideways and snap. With `details`, a game whose two teams are known opens them on click.
export function BracketTree({
  home,
  details,
  className,
}: {
  home: PlayoffHome
  details?: (game: Matchup) => React.ReactNode
  className?: string
}) {
  const { bracket } = home
  const sub = (m: string) => {
    const rank = home.ranks?.[m]?.rank
    return [recordOf(home, m), rank ? `Power #${rank}` : null].filter(Boolean).join(", ")
  }
  return (
    <div className={cn("-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0", className)}>
      <div className="grid w-max snap-x snap-mandatory grid-cols-[repeat(3,16rem)] gap-4 sm:w-full sm:grid-cols-3">
        {bracket.rounds.map((r, i) => {
          const current = r.status === "next"
          return (
            <section key={r.round} className="flex snap-start flex-col gap-3">
              <header className="flex items-baseline justify-between">
                <h3 className={cn("text-sm font-semibold", current && "text-(--highlight)")}>{ROUND_NAMES[i]}</h3>
                <span className="text-xs text-muted-foreground">Week {r.week}</span>
              </header>
              <div className="flex flex-1 flex-col justify-around gap-3">
                {r.byes.map((b) => (
                  <div key={b.manager} className="rounded-lg border border-dashed px-3 py-2 text-sm">
                    <TeamChip manager={b.manager!} seed={b.seed} sub={`Bye. ${sub(b.manager!)}`} />
                  </div>
                ))}
                {r.games.map((g, j) => {
                  const line = (
                    <GameLine
                      game={g}
                      current={current}
                      label={g.kind === "title" ? "Title game" : g.kind === "third" ? "3rd place" : undefined}
                      sub={r.status === "played" ? undefined : sub}
                    />
                  )
                  return details && g.a.manager && g.b.manager ? (
                    <MatchupDetails key={j} label={`${g.a.manager} vs ${g.b.manager}: tale of the tape`} details={details(g)}>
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
      {bracket.champion && (
        <p className="mt-4 flex items-center gap-2 text-sm">
          <Trophy className="size-4 text-amber-500 dark:text-amber-400" /> <span className="font-semibold">{bracket.champion}</span> won the {home.year} title
        </p>
      )}
    </div>
  )
}
