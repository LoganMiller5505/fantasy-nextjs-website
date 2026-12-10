import { Toilet, Trophy } from "lucide-react"
import { cn } from "cn"
import type { FinalPlace, PlayoffHome } from "@/lib/playoffs"
import { TeamChip } from "./team-chip"
import { recordOf } from "./util"

const ordinal = (n: number) => `${n}${n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th"}`

// Places 1-12 once the season is over: the playoff teams on one side, the toilet bowl on the other
export function FinalStandings({ home }: { home: PlayoffHome }) {
  if (!home.standings) return null
  const column = (title: string, places: FinalPlace[]) => (
    <div className="space-y-1">
      <h3 className="px-3 text-xs font-semibold text-muted-foreground">{title}</h3>
      <ol className="divide-y rounded-lg border">
        {places.map(({ place, manager, seed }) => (
          <li key={manager} className="flex items-center gap-3 px-3 py-2">
            <span
              className={cn(
                "w-8 shrink-0 text-sm font-semibold tabular-nums text-muted-foreground",
                place === 1 && "text-(--highlight)",
                place === 12 && "text-red-600 dark:text-red-400"
              )}
            >
              {ordinal(place)}
            </span>
            <TeamChip manager={manager} seed={seed} sub={recordOf(home, manager)} />
            {place === 1 && <Trophy className="ml-auto size-4 shrink-0 text-(--highlight)" aria-label="Champion" />}
            {place === 12 && <Toilet className="ml-auto size-4 shrink-0 text-red-600 dark:text-red-400" aria-label="Last place" />}
          </li>
        ))}
      </ol>
    </div>
  )
  return (
    <section className="space-y-3">
      <h2>Final standings</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        {column("Playoffs", home.standings.slice(0, 6))}
        {column("Toilet bowl", home.standings.slice(6))}
      </div>
    </section>
  )
}
