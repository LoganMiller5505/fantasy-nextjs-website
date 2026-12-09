import { Trophy } from "lucide-react"
import type { PlayoffHome } from "@/lib/playoffs"
import { BracketTree } from "@/app/_components/playoffs/bracket-tree"
import { HomeExtras } from "@/app/_components/playoffs/home-extras"
import { ToiletBowl } from "@/app/_components/playoffs/ladder"
import { TeamChip } from "@/app/_components/playoffs/team-chip"
import { phaseTitle } from "@/app/_components/playoffs/util"

// A: "The Bracket". The championship bracket is the page; the toilet-bowl ladder sits under it.
export default function ConceptA({ home }: { home: PlayoffHome }) {
  const { title, detail } = phaseTitle(home)
  const champion = home.bracket.champion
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
        <BracketTree home={home} />
      </section>

      <ToiletBowl ladder={home.ladder} year={home.year} />

      <HomeExtras rankings={home.live} />
    </div>
  )
}
