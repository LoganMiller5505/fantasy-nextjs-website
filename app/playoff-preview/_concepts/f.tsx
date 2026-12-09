import { cn } from "cn"
import type { PlayoffHome } from "@/lib/playoffs"
import { currentMatchups } from "@/lib/playoffs"
import { BracketStrip } from "@/app/_components/playoffs/bracket-strip"
import { BracketTree } from "@/app/_components/playoffs/bracket-tree"
import { HomeExtras } from "@/app/_components/playoffs/home-extras"
import { Ladder } from "@/app/_components/playoffs/ladder"
import { MatchupCard } from "@/app/_components/playoffs/matchup-card"
import { Coronation, FinalFaceoffs } from "@/app/_components/playoffs/stakes"
import { TeamChip } from "@/app/_components/playoffs/team-chip"
import { phaseTitle } from "@/app/_components/playoffs/util"

// F: "Week by Week". One page whose lead changes with the phase: the race in clinching week, the
// matchups in round 1, the bracket for the semifinals, both finals side by side, then the champion.
// Everything under the lead stays put.
export default function ConceptF({ home }: { home: PlayoffHome }) {
  const { title, detail } = phaseTitle(home)
  const { phase } = home
  return (
    <div className="space-y-12">
      <section className="space-y-5">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
          <p className="text-muted-foreground">{detail}</p>
        </div>
        {phase.kind === "clinching" && <Race home={home} />}
        {phase.kind === "round" && phase.round === 1 && (
          <div className="grid gap-4">
            {currentMatchups(home).map((g, i) => (
              <MatchupCard key={i} game={g} home={home} />
            ))}
          </div>
        )}
        {phase.kind === "round" && phase.round === 2 && <BracketTree home={home} />}
        {phase.kind === "round" && phase.round === 3 && <FinalFaceoffs home={home} />}
        {phase.kind === "champion" && (
          <div className="rounded-xl border border-(--highlight) p-5">
            <Coronation home={home} />
          </div>
        )}
        {phase.kind === "regular" && <BracketStrip home={home} />}
      </section>

      {phase.kind !== "round" || phase.round !== 2 ? (
        <section className="space-y-3">
          <h2>The bracket</h2>
          <BracketStrip home={home} />
        </section>
      ) : null}

      <section className="space-y-3">
        <h2>Toilet Bowl</h2>
        <Ladder ladder={home.ladder} projected={phase.kind === "clinching"} />
      </section>

      <HomeExtras rankings={home.live} />
    </div>
  )
}

// Clinching week's lead: every team sorted into in, still fighting, or headed for the toilet bowl
function Race({ home }: { home: PlayoffHome }) {
  const odds = home.odds ?? []
  const groups = [
    { name: "In", rows: odds.filter((r) => r.status === "clinched" || r.playoffs === 100) },
    { name: "Still fighting", rows: odds.filter((r) => r.status !== "clinched" && r.playoffs > 0 && r.playoffs < 100) },
    { name: "Headed for the toilet bowl", rows: odds.filter((r) => r.status === "eliminated" || r.playoffs === 0) },
  ]
  if (!odds.length) return <BracketTree home={home} />
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {groups.map((g) => (
        <div key={g.name} className={cn("space-y-3 rounded-xl border p-4", g.name === "Still fighting" && "border-(--highlight)")}>
          <h3 className="text-sm font-semibold">
            {g.name} <span className="font-normal text-muted-foreground">({g.rows.length})</span>
          </h3>
          <ul className="space-y-2">
            {g.rows.map((r) => (
              <li key={r.manager} className="flex items-center justify-between gap-2">
                <TeamChip manager={r.manager} sub={r.record} />
                {g.name === "Still fighting" && <span className="text-sm tabular-nums">{r.playoffs}%</span>}
              </li>
            ))}
            {g.rows.length === 0 && <li className="text-sm text-muted-foreground">Nobody yet</li>}
          </ul>
        </div>
      ))}
    </div>
  )
}
