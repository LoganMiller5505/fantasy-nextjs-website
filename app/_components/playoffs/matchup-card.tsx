import { cn } from "cn"
import type { Matchup, PlayoffHome, Slot } from "@/lib/playoffs"
import { headToHead } from "@/lib/playoffs/context"
import { TeamChip } from "./team-chip"
import { fmt, oddsOf, seedOf } from "./util"

const ppg = (home: PlayoffHome, m: string) => {
  const s = seedOf(home, m)
  return s && s.wins + s.losses ? (s.pf / (s.wins + s.losses)).toFixed(1) : null
}

function Side({ slot, home, align }: { slot: Slot; home: PlayoffHome; align: "left" | "right" }) {
  if (!slot.manager) return <div className="flex-1 self-center text-sm italic text-muted-foreground">{slot.feed}</div>
  const s = seedOf(home, slot.manager)
  const odds = oddsOf(home, slot.manager)
  const rank = home.ranks?.[slot.manager]
  return (
    <div className={cn("flex flex-1 flex-col gap-2", align === "right" && "sm:items-end sm:text-right", slot.won === false && "opacity-60")}>
      <TeamChip manager={slot.manager} seed={slot.seed} size="lg" className={cn(align === "right" && "sm:flex-row-reverse")} />
      <dl className="grid grid-cols-[auto_auto] gap-x-3 text-sm text-muted-foreground">
        <dt>Record</dt>
        <dd className="tabular-nums text-foreground">{s ? `${s.wins}-${s.losses}` : "-"}</dd>
        <dt>Points per game</dt>
        <dd className="tabular-nums text-foreground">{ppg(home, slot.manager) ?? "-"}</dd>
        {rank && (
          <>
            <dt>Power rank</dt>
            <dd className="tabular-nums text-foreground">#{rank.rank}</dd>
          </>
        )}
        {odds && (
          <>
            <dt>Playoff odds</dt>
            <dd className="tabular-nums text-foreground">{odds.playoffs}%</dd>
          </>
        )}
      </dl>
      {slot.points != null && <div className={cn("text-3xl font-semibold tabular-nums", slot.won && "text-(--highlight)")}>{fmt(slot.points)}</div>}
      {rank?.blurb && <p className="line-clamp-3 max-w-[40ch] text-sm text-muted-foreground">{rank.blurb}</p>}
    </div>
  )
}

// One game as a big head-to-head card: both teams' season, how they've done against each other,
// and the score once it's played
export function MatchupCard({ game, home, label }: { game: Matchup; home: PlayoffHome; label?: string }) {
  const { a, b } = game
  const h = a.manager && b.manager ? headToHead(home.sides, a.manager, b.manager, home.year) : null
  return (
    <article className="rounded-xl border bg-card p-5">
      {label && <div className="mb-3 text-sm font-semibold">{label}</div>}
      <div className="flex flex-col gap-6 sm:flex-row">
        <Side slot={a} home={home} align="left" />
        <div className="self-center text-sm font-semibold text-muted-foreground">vs</div>
        <Side slot={b} home={home} align="right" />
      </div>
      {h && (h.allTime[0] + h.allTime[1] > 0) && (
        <p className="mt-4 border-t pt-3 text-sm text-muted-foreground">
          {a.manager} is {h.season[0]}-{h.season[1]} against {b.manager} this season and {h.allTime[0]}-{h.allTime[1]} all time.
          {h.last && ` Last met in ${h.last.year} Week ${h.last.week}: ${h.last.winner} by ${h.last.margin}.`}
        </p>
      )}
    </article>
  )
}
