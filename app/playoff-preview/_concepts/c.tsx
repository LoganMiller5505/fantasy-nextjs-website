import type { PlayoffHome } from "@/lib/playoffs"
import { BowlList } from "@/app/_components/playoffs/bowl-list"
import { HomeExtras } from "@/app/_components/playoffs/home-extras"
import { Lanes } from "@/app/_components/playoffs/lanes"
import { phaseTitle } from "@/app/_components/playoffs/util"

// C: "Road to the Title". Every playoff team's path as a lane, so everyone's fate is visible at once,
// and the toilet bowl as a ranked list. Vertical by nature, so it reads well on a phone.
export default function ConceptC({ home }: { home: PlayoffHome }) {
  const { title, detail } = phaseTitle(home)
  const alive = home.seeds.slice(0, 6).filter((s) => !home.bracket.outIn[s.manager]).length
  return (
    <div className="space-y-12">
      <section className="space-y-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Road to the Title</h1>
          <p className="text-muted-foreground">
            <span className="font-medium text-foreground">{title}.</span>{" "}
            {home.bracket.champion ? `${home.bracket.champion} won it all.` : home.phase.kind === "clinching" ? detail : `${alive} teams still alive. ${detail}`}
          </p>
        </div>
        <Lanes home={home} />
      </section>

      <section className="space-y-3">
        <div>
          <h2>Toilet Bowl</h2>
          <p className="text-sm text-muted-foreground">Win and move up, lose and slide down. Whoever is on the bottom after the last week finishes last.</p>
        </div>
        <BowlList ladder={home.ladder} projected={home.phase.kind === "clinching"} />
      </section>

      <HomeExtras rankings={home.live} />
    </div>
  )
}
