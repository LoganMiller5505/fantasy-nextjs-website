import { Trophy } from "lucide-react"
import type { PlayoffHome } from "@/lib/playoffs"
import { BracketTree } from "./bracket-tree"
import { Rankings, SectionCards, Welcome } from "./home-sections"
import { KnockedOut } from "./knocked-out"
import { ToiletBowl } from "./ladder"
import { TaleOfTheTape } from "./tale-of-the-tape"
import { TeamChip } from "./team-chip"
import { phaseTitle } from "./util"

// The home page once the playoffs begin: the bracket, where clicking a game opens its tale of the tape
// (seed, record, points per game, all-time wins against each other, titles), then who's been knocked
// out, the toilet bowl, the past champions and the everyday sections. Power rankings only show for the
// live season (a replayed season would get this season's).
export function PlayoffHomePage({ home }: { home: PlayoffHome }) {
  const { title, detail } = phaseTitle(home)
  const champion = home.bracket.champion
  const past = Object.entries({ ...home.champions, ...(champion ? { [home.year]: champion } : {}) }).sort(
    ([a], [b]) => Number(b) - Number(a)
  )

  return (
    <div className="space-y-12">
      <section className="space-y-5">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">{home.year} Playoffs</h1>
          <p className="text-muted-foreground">
            <span className="font-medium text-foreground">{title}.</span> {detail}
          </p>
        </div>
        {champion && (
          <div className="flex items-center gap-4 rounded-xl border border-(--highlight) p-4">
            <Trophy className="size-8 shrink-0 text-(--highlight)" />
            <TeamChip manager={champion} size="lg" sub={`${home.year} champion`} />
          </div>
        )}
        <div className="space-y-2">
          <BracketTree home={home} details={(g) => <TaleOfTheTape game={g} home={home} />} />
          <p className="text-xs text-muted-foreground">Click a matchup for the tale of the tape.</p>
        </div>
      </section>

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

      <SectionCards />
      {home.live && <Rankings />}
      <Welcome heading="h2" />
    </div>
  )
}
