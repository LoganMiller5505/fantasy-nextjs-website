import type { PlayoffHome } from "@/lib/playoffs"
import { currentMatchups } from "@/lib/playoffs"
import { BracketStrip } from "@/app/_components/playoffs/bracket-strip"
import { GameLine } from "@/app/_components/playoffs/game-line"
import { HomeExtras } from "@/app/_components/playoffs/home-extras"
import { MatchupCard } from "@/app/_components/playoffs/matchup-card"
import { phaseTitle } from "@/app/_components/playoffs/util"

// B: "This Week's Matchups". The games being played now, as big head-to-head cards, like a game-day
// preview. The bracket shrinks to a strip; the toilet bowl gets one card.
export default function ConceptB({ home }: { home: PlayoffHome }) {
  const { title, detail } = phaseTitle(home)
  const games = currentMatchups(home)
  const byes = home.phase.kind === "clinching" || (home.phase.kind === "round" && home.phase.round === 1) ? home.bracket.rounds[0].byes : []
  const bowlWeek = home.ladder.weeks.find((w) => w.status === "next") ?? home.ladder.weeks.findLast((w) => w.status === "played")
  return (
    <div className="space-y-12">
      <section className="space-y-5">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
          <p className="text-muted-foreground">{detail}</p>
        </div>
        <div className="grid gap-4">
          {games.map((g, i) => (
            <MatchupCard key={i} game={g} home={home} label={g.kind === "title" ? "For the title" : g.kind === "third" ? "For 3rd place" : undefined} />
          ))}
        </div>
        {byes.length > 0 && (
          <p className="text-sm text-muted-foreground">
            {home.phase.kind === "clinching" ? "Would have byes" : "On a bye"}: {byes.map((b) => `${b.manager} (${b.seed})`).join(" and ")}
            {home.phase.kind === "clinching" ? ", if the season ended today." : ", waiting in the semifinals."}
          </p>
        )}
      </section>

      <section className="space-y-3">
        <h2>The bracket</h2>
        <BracketStrip home={home} />
      </section>

      {bowlWeek && (
        <section className="space-y-3">
          <h2>Meanwhile, at the bottom</h2>
          <p className="text-sm text-muted-foreground">
            Toilet bowl, Week {bowlWeek.week}. {home.ladder.lastPlace ? `${home.ladder.lastPlace} finished last.` : "The loser of the bottom game is in the most danger."}
          </p>
          <div className="grid gap-3 sm:grid-cols-3">
            {bowlWeek.games.map((g, i) => (
              <GameLine key={i} game={g} label={["7th v 8th", "9th v 10th", "11th v 12th"][i]} current={i === 2 && bowlWeek.status === "next"} />
            ))}
          </div>
        </section>
      )}

      <HomeExtras rankings={home.live} />
    </div>
  )
}
