import { Toilet, Trophy } from "lucide-react"
import { cn } from "cn"
import type { SeasonEnd } from "@/lib/playoffs"
import type { TeamStory } from "@/lib/playoffs/story"
import { shortName } from "@/app/statistics/_lib/espn/draft"
import { TeamChip } from "./team-chip"
import { fmt, ordinal } from "./util"

const TONE = {
  champion: { Icon: Trophy, border: "border-amber-500 dark:border-amber-400", icon: "text-amber-500 dark:text-amber-400", title: "champion" },
  last: { Icon: Toilet, border: "border-red-600/50 dark:border-red-400/50", icon: "text-red-600 dark:text-red-400", title: "last place" },
}

const record = ([w, l]: [number, number]) => `${w}-${l}`

function Stat({ value, label }: { value: React.ReactNode; label: string }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-lg font-semibold tabular-nums">{value}</dd>
    </div>
  )
}

function StatGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <h3 className="text-xs font-semibold text-muted-foreground">{title}</h3>
      <dl className="grid grid-cols-3 gap-4">{children}</dl>
    </div>
  )
}

// The team's season on ESPN: its best player, best and worst draft picks, best trade and how well it set
// its lineups. Lines ESPN has nothing for are left out, and the whole group when it has nothing at all.
function OnEspn({ story }: { story: TeamStory }) {
  const items: [string, React.ReactNode][] = []
  if (story.mvp) items.push(["MVP", <>{shortName(story.mvp.name)} <span className="font-normal text-muted-foreground">{fmt(story.mvp.points)}</span></>])
  if (story.bestPick) items.push(["Best pick", `R${story.bestPick.round} ${story.bestPick.short}`])
  if (story.worstPick) items.push(["Worst pick", `R${story.worstPick.round} ${story.worstPick.short}`])
  if (story.bestTrade) items.push(["Best trade", `+${story.bestTrade.margin} pts`])
  if (story.efficiency != null) items.push(["Lineups", `${(story.efficiency * 100).toFixed(1)}%`])
  if (story.leftPerWeek != null) items.push(["Left on bench", `${story.leftPerWeek}/wk`])
  if (!items.length) return null
  return (
    <div className="space-y-1.5">
      <h3 className="text-xs font-semibold text-muted-foreground">On ESPN</h3>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3">
        {items.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="truncate text-sm font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

// A team's season in numbers: the regular season that got them there, how they scored in the playoffs
// or the loser's bracket, every game along the way and, with `espn`, its season on ESPN. `place` (1-12)
// names the road; `compact` keeps it to one column, for a popover.
export function SeasonEndDetails({ end, place, compact, espn }: { end: SeasonEnd; place: number; compact?: boolean; espn?: TeamStory }) {
  const road = place === 1 ? "Road to the title" : place === 12 ? "Road to last place" : `Road to ${ordinal(place)} place`
  return (
    <div className={cn("grid gap-6", !compact && "lg:grid-cols-[auto_1fr]")}>
      <div className="space-y-4">
        <StatGroup title="Regular season">
          <Stat value={end.seed} label="Seed" />
          <Stat value={record(end.regularRecord)} label="Record" />
          <Stat value={end.regularPpg.toFixed(1)} label="PPG" />
        </StatGroup>
        <StatGroup title={end.seed <= 6 ? "Playoffs" : "Loser's bracket"}>
          <Stat value={record(end.record)} label="Record" />
          <Stat value={fmt(end.points)} label="Points" />
          <Stat value={end.ppg.toFixed(1)} label="PPG" />
        </StatGroup>
        {espn && <OnEspn story={espn} />}
      </div>

      <div className="space-y-1.5">
        <h3 className="text-xs font-semibold text-muted-foreground">{road}</h3>
        <ol className="divide-y rounded-lg border text-sm">
          {end.run.map((g) => (
            <li key={g.week} className="grid grid-cols-[4.5rem_1fr] items-center gap-x-3 gap-y-0.5 px-3 py-2 sm:grid-cols-[5.5rem_1fr_auto]">
              <span className="row-span-2 text-xs text-muted-foreground sm:row-span-1">{g.label}</span>
              {g.bye ? (
                <span className="text-muted-foreground">Bye</span>
              ) : (
                <span className="flex min-w-0 items-center gap-2">
                  <span className={cn("w-4 shrink-0 text-xs font-semibold", g.won ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400")}>
                    {g.won ? "W" : "L"}
                  </span>
                  <TeamChip manager={g.opponent!} seed={g.opponentSeed} />
                </span>
              )}
              {!g.bye && (
                <span className="pl-6 tabular-nums sm:pl-0 sm:text-right">
                  {fmt(g.points)} <span className="text-muted-foreground">to {fmt(g.against)}</span>
                </span>
              )}
            </li>
          ))}
        </ol>
      </div>
    </div>
  )
}

// The season's two bookends, up top once it's over: the champion's card and last place's
export function SeasonEndCard({ end, kind, year, espn }: { end: SeasonEnd; kind: keyof typeof TONE; year: number; espn?: TeamStory }) {
  const tone = TONE[kind]
  return (
    <div className={cn("space-y-5 rounded-xl border p-4 sm:p-5", tone.border)}>
      <div className="flex items-center gap-4">
        <tone.Icon className={cn("size-8 shrink-0", tone.icon)} aria-hidden />
        <TeamChip manager={end.manager} size="lg" sub={`${year} ${tone.title}`} />
      </div>
      <SeasonEndDetails end={end} place={kind === "champion" ? 1 : 12} espn={espn} />
    </div>
  )
}
