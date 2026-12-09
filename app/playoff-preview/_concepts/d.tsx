import { Toilet } from "lucide-react"
import type { PlayoffHome } from "@/lib/playoffs"
import { currentMatchups } from "@/lib/playoffs"
import { BracketStrip } from "@/app/_components/playoffs/bracket-strip"
import { HomeExtras } from "@/app/_components/playoffs/home-extras"
import { Coronation, FinalFaceoffs, TaleOfTheTape } from "@/app/_components/playoffs/stakes"
import { TeamChip } from "@/app/_components/playoffs/team-chip"
import { phaseTitle } from "@/app/_components/playoffs/util"

// D: "The Stakes". A broadcast-style panel that leads with what's on the line this week: the biggest
// storyline, a tale of the tape, who's been knocked out, and who has won it before. Every line is
// a fixed template filled in from the data (lib/playoffs/context.ts).
export default function ConceptD({ home }: { home: PlayoffHome }) {
  const { title, detail } = phaseTitle(home)
  const projected = home.phase.kind === "clinching"
  const week = home.phase.kind === "round" ? home.bracket.rounds[home.phase.round - 1].week : home.phase.kind === "clinching" ? home.bracket.rounds[0].week - 1 : null
  const headline = headlineFor(home)
  const feature = currentMatchups(home).find((g) => g.a.manager && g.b.manager)
  const eliminated = Object.entries(home.bracket.outIn).filter(([m]) => m !== home.bracket.runnerUp)
  const past = Object.entries({ ...home.champions, ...(home.bracket.champion ? { [home.year]: home.bracket.champion } : {}) }).sort(
    ([a], [b]) => Number(b) - Number(a)
  )

  return (
    <div className="space-y-12">
      <section className="space-y-6 rounded-2xl bg-zinc-950 p-6 text-zinc-50 sm:p-8">
        <div className="text-sm font-semibold uppercase tracking-[0.18em] text-zinc-400">
          {title}
          {week ? `, Week ${week}` : ""}
        </div>
        {home.phase.kind === "champion" ? (
          <Coronation home={home} />
        ) : (
          <>
            <div className="space-y-2">
              <h1 className="max-w-[24ch] text-3xl font-semibold leading-tight tracking-tight text-zinc-50 sm:text-5xl">{headline}</h1>
              <p className="text-zinc-400">{detail}</p>
            </div>
            {home.storylines.length > 1 && (
              <ul className="grid gap-1 text-zinc-300 sm:grid-cols-2">
                {home.storylines.slice(home.phase.kind === "clinching" ? 0 : 1, 7).map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            )}
            {feature && (
              <div className="space-y-4 rounded-xl border border-zinc-800 p-4 sm:p-6">
                {projected && <div className="text-xs text-zinc-400">Projected Round 1 matchup if the season ended today</div>}
                <TaleOfTheTape game={feature} home={home} />
              </div>
            )}
          </>
        )}
      </section>

      {(home.phase.kind === "round" && home.phase.round === 3) || home.phase.kind === "champion" ? (
        <section className="space-y-3">
          <h2>Both ends of the league</h2>
          <FinalFaceoffs home={home} />
          {home.ladder.lastPlace && (
            <p className="flex items-center gap-2 text-sm">
              <Toilet className="size-4" /> {home.ladder.lastPlace} finished last.
            </p>
          )}
        </section>
      ) : null}

      {eliminated.length > 0 && (
        <section className="space-y-3">
          <h2>Knocked out</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {eliminated.map(([m, round]) => (
              <div key={m} className="relative overflow-hidden rounded-lg border p-3">
                <TeamChip manager={m} muted />
                <span className="absolute right-2 top-1/2 -translate-y-1/2 -rotate-6 rounded border-2 border-red-600/70 px-1.5 text-[0.65rem] font-bold uppercase text-red-600/80 dark:border-red-400/70 dark:text-red-400/80">
                  Eliminated, R{round}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="space-y-3">
        <h2>The bracket</h2>
        <BracketStrip home={home} />
      </section>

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

// The one line the panel leads with
function headlineFor(home: PlayoffHome) {
  if (home.phase.kind === "clinching" && home.odds) {
    const clinched = home.odds.filter((r) => r.status === "clinched").length
    const open = 6 - clinched
    return open > 0 ? `${open} playoff spot${open === 1 ? "" : "s"} still open` : "The field is set"
  }
  return home.storylines[0] ?? phaseTitle(home).title
}
