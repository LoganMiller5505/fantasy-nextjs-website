import { Trophy } from "lucide-react"
import type { PlayoffHome } from "@/lib/playoffs"
import { BracketTree } from "./bracket-tree"
import { FinalStandings } from "./final-standings"
import { AboutSite, Rankings } from "./home-sections"
import { KnockedOut } from "./knocked-out"
import { ToiletBowl } from "./ladder"
import { TaleOfTheTape } from "./tale-of-the-tape"
import { TeamChip } from "./team-chip"

// The home page once the playoffs begin: the bracket, where clicking a game opens its tale of the tape
// (seed, record, points per game, all-time wins against each other, titles), then who's been knocked
// out, the toilet bowl and the past champions. Then the power rankings, each card tagged with where its
// team stands, and the welcome with the section links. Power rankings show for the live season only
// unless `rankings` says otherwise (a replayed season would get this season's).
export function PlayoffHomePage({ home, rankings = home.live }: { home: PlayoffHome; rankings?: boolean }) {
  const champion = home.bracket.champion
  const past = Object.entries({ ...home.champions, ...(champion ? { [home.year]: champion } : {}) }).sort(
    ([a], [b]) => Number(b) - Number(a)
  )

  const bracket = (
    <div className="space-y-2">
      <BracketTree home={home} details={(g) => <TaleOfTheTape game={g} home={home} />} />
      <p className="text-xs text-muted-foreground">Click a matchup for more info.</p>
    </div>
  )

  return (
    <div className="space-y-12">
      <section className="space-y-5">
        <h1 className="text-3xl font-semibold tracking-tight">{home.year} Playoffs</h1>
        {champion && (
          <div className="flex items-center gap-4 rounded-xl border border-(--highlight) p-4">
            <Trophy className="size-8 shrink-0 text-(--highlight)" />
            <TeamChip manager={champion} size="lg" sub={`${home.year} champion`} />
          </div>
        )}
        {!home.standings && bracket}
      </section>

      {/* Once the season is over, the final standings come first and the bracket follows under its own heading */}
      {home.standings && (
        <>
          <FinalStandings home={home} />
          <section className="space-y-3">
            <h2>Bracket</h2>
            {bracket}
          </section>
        </>
      )}

      <KnockedOut home={home} />

      <ToiletBowl ladder={home.ladder} year={home.year} />

      {past.length > 0 && (
        <section className="space-y-3">
          <h2>Past champions</h2>
          <div className="flex flex-wrap gap-4">
            {past.map(([year, m]) => (
              <TeamChip key={year} manager={m} size="md" sub={year} />
            ))}
          </div>
        </section>
      )}

      {rankings && <Rankings status={home.status} />}

      <AboutSite />
    </div>
  )
}
