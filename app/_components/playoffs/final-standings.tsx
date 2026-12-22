import { Toilet, Trophy } from "lucide-react"
import { cn } from "cn"
import type { FinalPlace, PlayoffHome } from "@/lib/playoffs"
import type { SeasonStory } from "@/lib/playoffs/story"
import { MatchupDetails } from "./matchup-details"
import { SeasonEndDetails } from "./season-end"
import { TeamChip } from "./team-chip"
import { ordinal, recordOf } from "./util"

// Places 1-12 once the season is over: the playoff teams on one side, the loser's bracket on the other.
// Clicking a team opens its season: regular season, playoff or loser's-bracket scoring, and its road there.
export function FinalStandings({ home, story }: { home: PlayoffHome; story?: SeasonStory | null }) {
  if (!home.standings) return null
  const column = (title: string, places: FinalPlace[]) => (
    <div className="space-y-1">
      <h3 className="px-3 text-xs font-semibold text-muted-foreground">{title}</h3>
      <ol className="divide-y overflow-hidden rounded-lg border">
        {places.map(({ place, manager, seed }) => (
          <li key={manager}>
            <MatchupDetails
              label={`${manager}, ${ordinal(place)} place: season details`}
              className="flex items-center gap-3 rounded-none px-3 py-2 hover:bg-muted/60 hover:brightness-100 focus-visible:ring-inset data-popup-open:bg-muted/60 data-popup-open:ring-0 dark:hover:brightness-100"
              contentClassName="max-h-(--available-height) w-[min(28rem,calc(100vw-2rem))] space-y-4 overflow-y-auto"
              details={
                <>
                  <TeamChip manager={manager} size="md" sub={`${ordinal(place)} place, ${home.year}`} />
                  <SeasonEndDetails end={home.ends[manager]} place={place} compact espn={story?.byTeam[manager]} />
                </>
              }
            >
              <span
                className={cn(
                  "w-8 shrink-0 text-sm font-semibold tabular-nums text-muted-foreground",
                  place === 1 && "text-amber-600 dark:text-amber-400",
                  place === 12 && "text-red-600 dark:text-red-400"
                )}
              >
                {ordinal(place)}
              </span>
              <TeamChip manager={manager} seed={seed} sub={recordOf(home, manager)} />
              {place === 1 && <Trophy className="ml-auto size-4 shrink-0 text-amber-500 dark:text-amber-400" aria-label="Champion" />}
              {place === 12 && <Toilet className="ml-auto size-4 shrink-0 text-red-600 dark:text-red-400" aria-label="Last place" />}
            </MatchupDetails>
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
        {column("Loser's bracket", home.standings.slice(6))}
      </div>
      <p className="text-xs text-muted-foreground">Click a team for more info.</p>
    </section>
  )
}
