import { Trophy } from "lucide-react"
import type { PlayoffHome } from "@/lib/playoffs"
import { BracketTree } from "@/app/_components/playoffs/bracket-tree"
import { HomeExtras } from "@/app/_components/playoffs/home-extras"
import { Ladder } from "@/app/_components/playoffs/ladder"
import { TeamChip } from "@/app/_components/playoffs/team-chip"
import { phaseTitle } from "@/app/_components/playoffs/util"

// A: "The Bracket". The championship bracket is the page; the toilet-bowl ladder sits under it.
export default function ConceptA({ home }: { home: PlayoffHome }) {
  const { title, detail } = phaseTitle(home)
  const champion = home.bracket.champion
  return (
    <div className="space-y-12">
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">{home.year} Playoffs</h1>
            <p className="text-muted-foreground">
              <span className="font-medium text-foreground">{title}.</span> {detail}
            </p>
          </div>
        </div>
        {champion && (
          <div className="flex items-center gap-4 rounded-xl border border-(--highlight) p-4">
            <Trophy className="size-8 shrink-0 text-(--highlight)" />
            <TeamChip manager={champion} size="lg" sub={`${home.year} champion`} />
          </div>
        )}
        <BracketTree home={home} />
      </section>

      <section className="space-y-3">
        <div>
          <h2>Toilet Bowl</h2>
          <p className="text-sm text-muted-foreground">Win and move up, lose and slide down. The bottom rung after Week {home.ladder.weeks.at(-1)?.week} is last place.</p>
        </div>
        <Ladder ladder={home.ladder} projected={home.phase.kind === "clinching"} />
      </section>

      <HomeExtras rankings={home.live} />
    </div>
  )
}
