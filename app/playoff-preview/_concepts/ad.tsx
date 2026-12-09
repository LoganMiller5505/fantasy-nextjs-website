import type { PlayoffHome } from "@/lib/playoffs"
import { currentMatchups } from "@/lib/playoffs"
import { BracketTree } from "@/app/_components/playoffs/bracket-tree"
import { HomeExtras } from "@/app/_components/playoffs/home-extras"
import { ToiletBowl } from "@/app/_components/playoffs/ladder"
import { Coronation, KnockedOut, TaleOfTheTape } from "@/app/_components/playoffs/stakes"
import { TeamChip } from "@/app/_components/playoffs/team-chip"
import { phaseTitle } from "@/app/_components/playoffs/util"

// A + D: "The Bracket" with "The Stakes" on top. A broadcast-style panel leads with what's on the
// line this week (the biggest storyline, the rest of them, a tale of the tape for the feature game,
// or the champion's run once it's over), then A's bracket, who's been knocked out, the toilet bowl
// and the past champions. Every storyline is a fixed template filled in from the data
// (lib/playoffs/context.ts).
export default function ConceptAD({ home }: { home: PlayoffHome }) {
  const { title, detail } = phaseTitle(home)
  const week = home.phase.kind === "round" ? home.bracket.rounds[home.phase.round - 1].week : null
  const feature = currentMatchups(home).find((g) => g.kind !== "third" && g.a.manager && g.b.manager)
  const past = Object.entries({ ...home.champions, ...(home.bracket.champion ? { [home.year]: home.bracket.champion } : {}) }).sort(
    ([a], [b]) => Number(b) - Number(a)
  )

  return (
    <div className="space-y-12">
      <section className="space-y-6 rounded-2xl bg-zinc-950 p-6 text-zinc-50 sm:p-8">
        <div className="text-sm font-semibold uppercase tracking-[0.18em] text-zinc-400">
          {home.year} Playoffs, {title}
          {week ? `, Week ${week}` : ""}
        </div>
        {home.phase.kind === "champion" ? (
          <Coronation home={home} />
        ) : (
          <>
            <div className="space-y-2">
              <h1 className="max-w-[24ch] text-3xl font-semibold leading-tight tracking-tight text-zinc-50 sm:text-5xl">
                {home.storylines[0] ?? title}
              </h1>
              <p className="text-zinc-400">{detail}</p>
            </div>
            {home.storylines.length > 1 && (
              <ul className="grid gap-1 text-zinc-300 sm:grid-cols-2">
                {home.storylines.slice(1, 7).map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            )}
            {feature && (
              <div className="rounded-xl border border-zinc-800 p-4 sm:p-6">
                <TaleOfTheTape game={feature} home={home} />
              </div>
            )}
          </>
        )}
      </section>

      <section className="space-y-3">
        <h2>The bracket</h2>
        <BracketTree home={home} />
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

      <HomeExtras rankings={home.live} />
    </div>
  )
}
